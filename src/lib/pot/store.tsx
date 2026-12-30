import { createContext, useContext, useEffect, useReducer, useRef, useState, type Dispatch, type ReactNode } from "react";
import {
  alertsFor,
  burstReady,
  nextSynthetic,
  repairNode,
  seedPersisted,
  uid,
  type AlertHit,
  type Attack,
  type Bait,
  type Disposition,
  type NodeRec,
  type Persisted,
  type Scan,
  type ServiceKind,
  type ViewId,
  type WatchWord,
} from "@/lib/pot/model";

const KEY = "moonlight.console.v1";

export type State = Persisted & { notice: string | null; selectedId: string | null };

type Action =
  | { type: "replace"; state: Persisted }
  | { type: "view"; view: ViewId }
  | { type: "live"; live: boolean }
  | { type: "notice"; notice: string | null }
  | { type: "select"; id: string | null }
  | { type: "open-attack"; id: string }
  | { type: "toggle-service"; nodeId: string; kind: ServiceKind }
  | { type: "toggle-node"; nodeId: string }
  | { type: "add-node"; node: NodeRec }
  | { type: "remove-node"; nodeId: string }
  | { type: "apply-template"; nodeId: string; kinds: ServiceKind[] }
  | { type: "ingest"; attack?: Attack; scan?: Scan; notice?: string }
  | { type: "mark"; id: string }
  | { type: "add-bait"; bait: Bait }
  | { type: "open-bait"; id: string; opener: string; attack: Attack }
  | { type: "toggle-rule"; id: string }
  | { type: "add-word"; word: WatchWord }
  | { type: "remove-word"; id: string }
  | { type: "set-disposition"; ip: string; mode: Disposition["mode"] | "clear"; note?: string }
  | { type: "set-port"; nodeId: string; kind: ServiceKind; port: number }
  | { type: "test-alert" }
  | { type: "reset" };

function cap<T>(list: T[], max: number) {
  return list.length > max ? list.slice(list.length - max) : list;
}

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case "replace":
      return {
        ...action.state,
        nodes: action.state.nodes.map(repairNode),
        notice: null,
        selectedId: null,
      };
    case "view":
      return { ...state, view: action.view };
    case "live":
      return { ...state, live: action.live };
    case "notice":
      return { ...state, notice: action.notice };
    case "select":
      return { ...state, selectedId: action.id };
    case "open-attack":
      return { ...state, view: "attacks", selectedId: action.id };
    case "toggle-service":
      return {
        ...state,
        nodes: state.nodes.map((n) =>
          n.id !== action.nodeId
            ? n
            : {
                ...n,
                services: n.services.map((s) =>
                  s.kind === action.kind ? { ...s, enabled: !s.enabled } : s,
                ),
              },
        ),
      };
    case "toggle-node":
      return {
        ...state,
        nodes: state.nodes.map((n) => (n.id === action.nodeId ? { ...n, online: !n.online } : n)),
      };
    case "add-node":
      return { ...state, nodes: [...state.nodes, action.node] };
    case "remove-node":
      return { ...state, nodes: state.nodes.filter((n) => n.builtin || n.id !== action.nodeId) };
    case "apply-template": {
      const on = new Set(action.kinds);
      return {
        ...state,
        nodes: state.nodes.map((n) =>
          n.id !== action.nodeId
            ? n
            : { ...n, services: n.services.map((s) => ({ ...s, enabled: on.has(s.kind) })) },
        ),
      };
    }
    case "ingest": {
      let attacks = state.attacks;
      let scans = state.scans;
      let hits = state.hits;
      const ignored = new Set(state.dispositions.filter((item) => item.mode === "ignore").map((item) => item.ip));
      if (action.attack) {
        attacks = cap([...attacks, action.attack], 220);
        if (!ignored.has(action.attack.srcIp)) {
          hits = cap([...hits, ...alertsFor(state.rules, state.words, action.attack, action.attack.ts)], 60);
        }
      }
      if (action.scan) {
        const scan = action.scan;
        scans = cap([...scans, scan], 120);
        if (!ignored.has(scan.srcIp) && burstReady(scans, scan)) {
          const rule = state.rules.find((r) => r.enabled && r.trigger === "scan-burst");
          if (rule) {
            const hit: AlertHit = {
              id: `h_${scan.id}`,
              ts: scan.ts,
              ruleId: rule.id,
              text: `扫描突发 ${scan.srcIp} · ${scan.proto} ${scan.ports}`,
            };
            hits = cap([...hits, hit], 60);
          }
        }
      }
      return { ...state, attacks, scans, hits, notice: action.notice ?? state.notice };
    }
    case "mark":
      return {
        ...state,
        attacks: state.attacks.map((a) => (a.id === action.id ? { ...a, marked: !a.marked } : a)),
      };
    case "add-bait":
      return { ...state, baits: [action.bait, ...state.baits] };
    case "open-bait": {
      const ignored = state.dispositions.some((item) => item.mode === "ignore" && item.ip === action.opener);
      const hits = ignored
        ? state.hits
        : cap([...state.hits, ...alertsFor(state.rules, state.words, action.attack, action.attack.ts)], 60);
      return {
        ...state,
        baits: state.baits.map((b) =>
          b.id === action.id ? { ...b, opened: true, openedAt: action.attack.ts, opener: action.opener } : b,
        ),
        attacks: cap([...state.attacks, action.attack], 220),
        hits,
        notice: ignored ? "蜜饵已打开。来源在忽略名单，未发告警" : "蜜饵回连已记入失陷感知",
      };
    }
    case "toggle-rule":
      return {
        ...state,
        rules: state.rules.map((r) => (r.id === action.id ? { ...r, enabled: !r.enabled } : r)),
      };
    case "add-word":
      return { ...state, words: [...state.words, action.word] };
    case "remove-word":
      return { ...state, words: state.words.filter((w) => w.id !== action.id) };
    case "set-disposition": {
      const rest = state.dispositions.filter((item) => item.ip !== action.ip);
      if (action.mode === "clear") return { ...state, dispositions: rest, notice: `已取消 ${action.ip} 的处置` };
      const label = action.mode === "watch" ? "关注" : "忽略";
      return {
        ...state,
        dispositions: [...rest, { ip: action.ip, mode: action.mode, note: action.note ?? "" }],
        notice: action.mode === "ignore" ? `${action.ip} 已忽略，仍记日志但不告警` : `${action.ip} 已${label}`,
      };
    }
    case "set-port":
      return {
        ...state,
        nodes: state.nodes.map((n) =>
          n.id !== action.nodeId
            ? n
            : {
                ...n,
                services: n.services.map((slot) =>
                  slot.kind === action.kind ? { ...slot, port: action.port } : slot,
                ),
              },
        ),
        notice: "端口已更新",
      };
    case "test-alert": {
      const rule = state.rules.find((item) => item.enabled) ?? state.rules[0];
      if (!rule) return { ...state, notice: "没有可试发的策略" };
      const hit: AlertHit = {
        id: uid("h"),
        ts: Date.now(),
        ruleId: rule.id,
        text: "试发：告警只写入本台记录，没有外发。",
      };
      return { ...state, hits: cap([...state.hits, hit], 60), notice: "试发已写入告警记录" };
    }
    case "reset":
      return { ...seedPersisted(), notice: "已恢复初始演练数据", selectedId: null };
    default:
      return state;
  }
}

const Ctx = createContext<{ state: State; dispatch: Dispatch<Action> } | null>(null);

function loadPersisted(): Persisted | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as { v?: number; state?: Persisted };
    if (data.v !== 1 || !data.state || !Array.isArray(data.state.nodes)) return null;
    const base = seedPersisted();
    return {
      ...base,
      ...data.state,
      nodes: data.state.nodes.map(repairNode),
      attacks: Array.isArray(data.state.attacks) ? data.state.attacks : base.attacks,
      scans: Array.isArray(data.state.scans) ? data.state.scans : base.scans,
      baits: Array.isArray(data.state.baits) ? data.state.baits : base.baits,
      rules: Array.isArray(data.state.rules) ? data.state.rules : base.rules,
      hits: Array.isArray(data.state.hits) ? data.state.hits : base.hits,
      words: Array.isArray(data.state.words) ? data.state.words : base.words,
      dispositions: Array.isArray(data.state.dispositions) ? data.state.dispositions : [],
    };
  } catch {
    return null;
  }
}

export function PotProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, undefined, () => ({
    ...seedPersisted(),
    notice: null,
    selectedId: null,
  }));
  const [ready, setReady] = useState(false);
  const stateRef = useRef(state);
  stateRef.current = state;

  useEffect(() => {
    const saved = loadPersisted();
    if (saved) dispatch({ type: "replace", state: saved });
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    const persisted: Persisted = {
      nodes: state.nodes,
      attacks: state.attacks,
      scans: state.scans,
      baits: state.baits,
      rules: state.rules,
      hits: state.hits,
      words: state.words,
      dispositions: state.dispositions,
      live: state.live,
      view: state.view,
    };
    localStorage.setItem(KEY, JSON.stringify({ v: 1, state: persisted }));
  }, [state, ready]);

  useEffect(() => {
    if (!ready) return;
    const id = window.setInterval(() => {
      const snap = stateRef.current;
      if (!snap.live) return;
      const ev = nextSynthetic(snap, Date.now());
      if (!ev) return;
      dispatch({ type: "ingest", attack: ev.attack, scan: ev.scan });
    }, 3600);
    return () => window.clearInterval(id);
  }, [ready]);

  useEffect(() => {
    if (!state.notice) return;
    const id = window.setTimeout(() => dispatch({ type: "notice", notice: null }), 3200);
    return () => window.clearTimeout(id);
  }, [state.notice]);

  return <Ctx.Provider value={{ state, dispatch }}>{children}</Ctx.Provider>;
}

export function usePot() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("usePot outside provider");
  return ctx;
}
