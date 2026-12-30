import { useState, type FormEvent } from "react";
import { Btn, Empty, Field, Panel, Tag } from "@/components/pot/ui";
import { usePot } from "@/lib/pot/store";
import {
  CATALOG,
  CHANNEL_LABEL,
  fmt,
  serviceName,
  slots,
  TEMPLATES,
  uid,
  validIp,
  type Attack,
} from "@/lib/pot/model";

export function NodesView() {
  const { state, dispatch } = usePot();
  const [openId, setOpenId] = useState<string | null>("n-builtin");
  const [name, setName] = useState("");
  const [ip, setIp] = useState("");
  const [zone, setZone] = useState("办公网");
  const [os, setOs] = useState<"linux" | "windows">("linux");
  const [error, setError] = useState("");
  const [confirmId, setConfirmId] = useState<string | null>(null);

  function addNode(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      setError("填写节点名称");
      return;
    }
    if (!validIp(ip)) {
      setError("IP 格式不正确");
      return;
    }
    const id = uid("n");
    dispatch({
      type: "add-node",
      node: {
        id,
        name: name.trim(),
        builtin: false,
        os,
        zone,
        ip,
        online: true,
        joinToken: uid("tk").slice(3),
        services: slots(["ssh", "nginx"]),
      },
    });
    setName("");
    setIp("");
    setError("");
    setOpenId(id);
    dispatch({ type: "notice", notice: "节点已加入演练。安装命令不会连接真实主机。" });
  }

  return (
    <div className="grid gap-4">
      <Panel title="增加节点" extra={<span className="text-xs text-muted">只存在于这个管理端里</span>}>
        <form className="grid gap-3 md:grid-cols-4" onSubmit={addNode}>
          <Field placeholder="节点名称" value={name} onChange={(e) => setName(e.target.value)} aria-label="节点名称" />
          <Field placeholder="10.16.1.20" value={ip} onChange={(e) => setIp(e.target.value)} aria-label="节点 IP" />
          <select className="h-11 rounded-md border border-line bg-surface px-3 text-sm" value={zone} onChange={(e) => setZone(e.target.value)} aria-label="区域">
            {["办公网", "生产网", "DMZ", "云内网"].map((z) => (
              <option key={z}>{z}</option>
            ))}
          </select>
          <select className="h-11 rounded-md border border-line bg-surface px-3 text-sm" value={os} onChange={(e) => setOs(e.target.value as "linux" | "windows")} aria-label="系统">
            <option value="linux">Linux</option>
            <option value="windows">Windows</option>
          </select>
          <div className="md:col-span-4 flex items-center gap-3">
            <Btn variant="primary" type="submit">
              增加节点
            </Btn>
            {error ? <span className="text-sm text-danger">{error}</span> : null}
          </div>
        </form>
      </Panel>
      {state.nodes.map((n) => {
        const on = n.services.filter((s) => s.enabled).length;
        const expanded = openId === n.id;
        return (
          <Panel key={n.id}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <button type="button" className="min-w-0 text-left" onClick={() => setOpenId(expanded ? null : n.id)}>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium">{n.name}</span>
                  {n.builtin ? <Tag>内置</Tag> : null}
                  <Tag tone={n.online ? "ok" : "neutral"}>{n.online ? "在线" : "离线"}</Tag>
                </div>
                <p className="mt-1 text-sm text-muted">
                  {n.zone} · {n.os === "linux" ? "Linux" : "Windows"} · <span className="font-mono">{n.ip}</span> · {on} 个蜜罐
                </p>
              </button>
              <div className="flex flex-wrap gap-2">
                <Btn onClick={() => dispatch({ type: "toggle-node", nodeId: n.id })}>{n.online ? "下线" : "上线"}</Btn>
                {n.builtin ? null : confirmId === n.id ? (
                  <Btn
                    onClick={() => {
                      dispatch({ type: "remove-node", nodeId: n.id });
                      setConfirmId(null);
                    }}
                  >
                    确认删除
                  </Btn>
                ) : (
                  <Btn onClick={() => setConfirmId(n.id)}>删除</Btn>
                )}
              </div>
            </div>
            {expanded ? (
              <div className="mt-4 border-t border-line pt-4">
                <p className="mb-3 font-mono text-xs text-muted">
                  moonlight-node join --mgmt 10.0.0.8:8443 --token {n.joinToken} --zone {n.zone}
                </p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {n.services.map((s) => (
                    <div key={s.kind} className="flex items-center gap-2 rounded-md border border-line px-3">
                      <button
                        type="button"
                        aria-pressed={s.enabled}
                        className="flex h-11 min-w-0 flex-1 items-center justify-between text-left text-sm"
                        onClick={() => dispatch({ type: "toggle-service", nodeId: n.id, kind: s.kind })}
                      >
                        <span>{serviceName(s.kind)}</span>
                        <span className={s.enabled ? "text-ok" : "text-muted"}>{s.enabled ? "开启" : "关闭"}</span>
                      </button>
                      <label className="flex items-center gap-1 text-xs text-muted">
                        端口
                        <input
                          key={`${s.kind}-${s.port}`}
                          defaultValue={s.port}
                          inputMode="numeric"
                          aria-label={`${serviceName(s.kind)} 端口`}
                          className="h-9 w-16 rounded-md border border-line bg-surface px-2 font-mono text-sm text-ink"
                          onBlur={(e) => {
                            const port = Number(e.target.value);
                            if (!Number.isInteger(port) || port < 1 || port > 65535) {
                              e.target.value = String(s.port);
                              dispatch({ type: "notice", notice: "端口需在 1 到 65535" });
                              return;
                            }
                            if (port !== s.port) dispatch({ type: "set-port", nodeId: n.id, kind: s.kind, port });
                          }}
                        />
                      </label>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </Panel>
        );
      })}
    </div>
  );
}

export function TemplatesView() {
  const { state, dispatch } = usePot();
  const [pick, setPick] = useState<Record<string, string>>({});
  return (
    <div className="grid gap-4">
      {TEMPLATES.map((tpl) => (
        <Panel key={tpl.id} title={tpl.name}>
          <p className="text-sm text-muted">{tpl.desc}</p>
          <p className="mt-2 text-sm">{tpl.kinds.map((k) => serviceName(k)).join("、")}</p>
          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
            <select
              className="h-11 rounded-md border border-line bg-surface px-3 text-sm"
              value={pick[tpl.id] ?? state.nodes[0]?.id ?? ""}
              onChange={(e) => setPick((p) => ({ ...p, [tpl.id]: e.target.value }))}
              aria-label={`${tpl.name} 应用到`}
            >
              {state.nodes.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.name}
                </option>
              ))}
            </select>
            <Btn
              variant="primary"
              onClick={() => {
                const nodeId = pick[tpl.id] ?? state.nodes[0]?.id;
                if (!nodeId) return;
                dispatch({ type: "apply-template", nodeId, kinds: tpl.kinds });
                dispatch({ type: "notice", notice: `已把「${tpl.name}」应用到节点` });
              }}
            >
              应用到节点
            </Btn>
          </div>
        </Panel>
      ))}
    </div>
  );
}

export function ServicesView() {
  const { state, dispatch } = usePot();
  const builtin = state.nodes.find((n) => n.builtin);
  const groups = [...new Set(CATALOG.map((c) => c.group))];
  return (
    <div className="grid gap-4">
      {groups.map((group) => (
        <Panel key={group} title={group}>
          <ul className="divide-y divide-line">
            {CATALOG.filter((c) => c.group === group).map((c) => {
              const used = state.nodes.filter((n) => n.services.some((s) => s.kind === c.kind && s.enabled)).length;
              const on = builtin?.services.find((s) => s.kind === c.kind)?.enabled ?? false;
              return (
                <li key={c.kind} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div>
                    <div className="text-sm font-medium">{c.name}</div>
                    <div className="text-xs text-muted">
                      端口 {c.port} · {used} 个节点开启
                    </div>
                  </div>
                  <Btn
                    onClick={() => builtin && dispatch({ type: "toggle-service", nodeId: builtin.id, kind: c.kind })}
                  >
                    内置节点{on ? "关闭" : "开启"}
                  </Btn>
                </li>
              );
            })}
          </ul>
        </Panel>
      ))}
    </div>
  );
}

export function BaitsView() {
  const { state, dispatch } = usePot();
  const [name, setName] = useState("");
  const [host, setHost] = useState("");
  const [kind, setKind] = useState<"xlsx" | "docx" | "pdf">("xlsx");
  const [opener, setOpener] = useState<Record<string, string>>({});

  function add(e: FormEvent) {
    e.preventDefault();
    if (!name.trim() || !host.trim()) return;
    dispatch({
      type: "add-bait",
      bait: {
        id: uid("b"),
        name: name.trim(),
        kind,
        host: host.trim(),
        token: uid("bait"),
        opened: false,
      },
    });
    setName("");
    setHost("");
  }

  function openBait(id: string) {
    const bait = state.baits.find((b) => b.id === id);
    if (!bait || bait.opened) return;
    const src = (opener[id] || "10.16.4.23").trim();
    if (!validIp(src)) {
      dispatch({ type: "notice", notice: "打开来源需要一个 IP" });
      return;
    }
    const office = state.nodes.find((n) => n.online) ?? state.nodes[0];
    const attack: Attack = {
      id: uid("a"),
      ts: Date.now(),
      srcIp: src,
      geo: src.startsWith("10.") || src.startsWith("172.") || src.startsWith("192.168.") ? "内网 · 蜜饵回连" : "演练源 · 蜜饵回连",
      nodeId: office.id,
      service: "nginx",
      port: 80,
      stage: "compromise",
      count: 1,
      bytes: 12000,
      summary: "蜜饵被打开",
      detail: `${bait.name} 在 ${bait.host} 被打开，令牌 ${bait.token} 回连管理端。`,
      intel: ["蜜饵", "内网"],
    };
    dispatch({ type: "open-bait", id, opener: src, attack });
  }

  return (
    <div className="grid gap-4">
      <Panel title="投放蜜饵">
        <form className="grid gap-3 md:grid-cols-4" onSubmit={add}>
          <Field placeholder="文件名" value={name} onChange={(e) => setName(e.target.value)} aria-label="蜜饵名称" />
          <Field placeholder="投放主机" value={host} onChange={(e) => setHost(e.target.value)} aria-label="投放主机" />
          <select className="h-11 rounded-md border border-line bg-surface px-3 text-sm" value={kind} onChange={(e) => setKind(e.target.value as "xlsx" | "docx" | "pdf")} aria-label="类型">
            <option value="xlsx">表格</option>
            <option value="docx">文档</option>
            <option value="pdf">PDF</option>
          </select>
          <Btn variant="primary" type="submit">
            投放
          </Btn>
        </form>
      </Panel>
      {state.baits.length === 0 ? (
        <Panel>
          <Empty text="还没有蜜饵" />
        </Panel>
      ) : (
        state.baits.map((b) => (
          <Panel key={b.id}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="font-medium">{b.name}</div>
                <p className="mt-1 text-sm text-muted">
                  {b.host} · 令牌 <span className="font-mono">{b.token}</span>
                </p>
                {b.opened ? (
                  <p className="mt-2 text-sm text-danger">
                    已打开 · {b.opener} · {b.openedAt ? fmt(b.openedAt) : ""}
                  </p>
                ) : (
                  <p className="mt-2 text-sm text-ok">未打开</p>
                )}
              </div>
              {b.opened ? null : (
                <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
                  <Field
                    className="sm:w-40"
                    value={opener[b.id] ?? ""}
                    placeholder="10.16.4.23"
                    aria-label="模拟打开来源"
                    onChange={(e) => setOpener((p) => ({ ...p, [b.id]: e.target.value }))}
                  />
                  <Btn onClick={() => openBait(b.id)}>模拟打开</Btn>
                </div>
              )}
            </div>
          </Panel>
        ))
      )}
    </div>
  );
}

export function AlertsView() {
  const { state, dispatch } = usePot();
  const hits = state.hits.slice().sort((a, b) => b.ts - a.ts);
  return (
    <div className="grid gap-4">
      <Panel title="告警策略">
        <ul className="divide-y divide-line">
          {state.rules.map((r) => (
            <li key={r.id} className="flex items-center justify-between gap-3 py-3">
              <div>
                <div className="text-sm font-medium">{r.name}</div>
                <div className="text-xs text-muted">通知到{CHANNEL_LABEL[r.channel]} · 只写入本台告警，不外发</div>
              </div>
              <Btn onClick={() => dispatch({ type: "toggle-rule", id: r.id })}>{r.enabled ? "启用" : "停用"}</Btn>
            </li>
          ))}
        </ul>
      </Panel>
      <Panel
        title="告警记录"
        extra={
          <div className="flex flex-wrap gap-2">
            <Btn onClick={() => dispatch({ type: "test-alert" })}>试发一条</Btn>
            <Btn onClick={() => dispatch({ type: "reset" })}>恢复初始数据</Btn>
          </div>
        }
      >
        {hits.length === 0 ? (
          <Empty text="暂无告警" />
        ) : (
          <ul className="divide-y divide-line">
            {hits.map((h) => {
              const rule = state.rules.find((r) => r.id === h.ruleId);
              return (
                <li key={h.id} className="py-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm">{h.text}</span>
                    <span className="font-mono text-xs text-muted">{fmt(h.ts)}</span>
                  </div>
                  <p className="mt-1 text-xs text-muted">
                    {rule ? `${rule.name} · ${CHANNEL_LABEL[rule.channel]}` : "规则已删除"}
                  </p>
                </li>
              );
            })}
          </ul>
        )}
      </Panel>
    </div>
  );
}
