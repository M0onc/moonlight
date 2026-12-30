import { useMemo, useState } from "react";
import { Btn, Empty, Field, Panel, Tag, toneFor } from "@/components/pot/ui";
import { usePot } from "@/lib/pot/store";
import {
  aggregate,
  dispositionOf,
  fmt,
  nodeById,
  serviceName,
  subnetOf,
  type Agg,
  type Attack,
  type AttackStage,
} from "@/lib/pot/model";

const STAGE_LABEL: Record<AttackStage, string> = {
  attack: "攻击",
  login: "登录尝试",
  "high-login": "高危登录",
  compromise: "失陷",
};

export function AttackDetail({ row, onClose }: { row: Agg; onClose: () => void }) {
  const { state, dispatch } = usePot();
  const node = nodeById(state.nodes, row.nodeId);
  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-ink/40" onClick={onClose} role="presentation">
      <aside
        className="h-full w-full max-w-md overflow-y-auto bg-surface p-5 shadow-none"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label="攻击详情"
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-medium">{row.summary}</h2>
            <p className="mt-1 font-mono text-sm text-muted">{row.srcIp}</p>
          </div>
          <Btn variant="quiet" onClick={onClose}>
            关闭
          </Btn>
        </div>
        <dl className="grid grid-cols-2 gap-3 text-sm">
          <Item k="阶段" v={STAGE_LABEL[row.stage]} />
          <Item k="次数" v={String(row.times)} />
          <Item k="节点" v={node?.name ?? "未知节点"} />
          <Item k="位置" v={row.geo} />
          <Item k="蜜罐" v={`${serviceName(row.service)} · ${row.port}`} />
          <Item k="数据量" v={`${row.bytes} B`} />
          <Item k="最近时间" v={fmt(row.ts)} />
          <Item k="账号" v={row.account ? `${row.account.user} / ${row.account.pass}` : "—"} />
        </dl>
        <div className="mt-4 flex flex-wrap gap-2">
          {row.intel.map((tag) => (
            <Tag key={tag} tone={toneFor(tag)}>
              {tag}
            </Tag>
          ))}
        </div>
        <p className="mt-4 rounded-lg bg-bg p-3 text-sm leading-6">{row.detail}</p>
        {row.sample ? (
          <div className="mt-3 rounded-lg border border-line p-3 text-sm">
            <div className="font-medium">样本指纹</div>
            <div className="mt-1">{row.sample.name}</div>
            <div className="mt-1 break-all font-mono text-xs text-muted">{row.sample.sha}</div>
            <div className="mt-1 text-xs text-muted">未执行，只留存演练指纹 · {row.sample.size} B</div>
          </div>
        ) : null}
        <div className="mt-4">
          <Btn onClick={() => dispatch({ type: "mark", id: row.id })}>{row.marked ? "取消标记" : "标记"}</Btn>
        </div>
      </aside>
    </div>
  );
}

function Item({ k, v }: { k: string; v: string }) {
  return (
    <div>
      <dt className="text-xs text-muted">{k}</dt>
      <dd className="mt-0.5 break-all">{v}</dd>
    </div>
  );
}

export function AttacksView() {
  const { state, dispatch } = usePot();
  const [q, setQ] = useState("");
  const [stage, setStage] = useState<AttackStage | "all">("all");
  const [nodeId, setNodeId] = useState("all");
  const [aggOn, setAggOn] = useState(true);
  const [hideIgnored, setHideIgnored] = useState(false);
  const groups = useMemo(() => aggregate(state.attacks), [state.attacks]);
  const source = aggOn
    ? groups
    : state.attacks
        .slice()
        .sort((a, b) => b.ts - a.ts)
        .map((a) => ({ ...a, times: a.count, ids: [a.id] }));
  const filtered = source.filter((g) => {
    if (stage !== "all" && g.stage !== stage) return false;
    if (nodeId !== "all" && g.nodeId !== nodeId) return false;
    if (hideIgnored && dispositionOf(state.dispositions, g.srcIp)?.mode === "ignore") return false;
    if (!q.trim()) return true;
    const blob = `${g.srcIp} ${g.geo} ${g.summary} ${g.account?.user ?? ""} ${g.detail}`.toLowerCase();
    return blob.includes(q.trim().toLowerCase());
  });
  const selected = state.selectedId ? groups.find((g) => g.ids.includes(state.selectedId as string)) : undefined;

  function exportJson() {
    const blob = new Blob([JSON.stringify(filtered, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "moonlight-attacks.json";
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="grid gap-4">
      <Panel>
        <div className="grid gap-3 lg:grid-cols-[1fr_auto_auto_auto]">
          <Field placeholder="搜索 IP、账号、摘要" value={q} onChange={(e) => setQ(e.target.value)} aria-label="搜索攻击" />
          <select className="h-11 rounded-md border border-line bg-surface px-3 text-sm" value={stage} onChange={(e) => setStage(e.target.value as AttackStage | "all")} aria-label="阶段">
            <option value="all">全部阶段</option>
            <option value="attack">攻击</option>
            <option value="login">登录尝试</option>
            <option value="high-login">高危登录</option>
            <option value="compromise">失陷</option>
          </select>
          <select className="h-11 rounded-md border border-line bg-surface px-3 text-sm" value={nodeId} onChange={(e) => setNodeId(e.target.value)} aria-label="节点">
            <option value="all">全部节点</option>
            {state.nodes.map((n) => (
              <option key={n.id} value={n.id}>
                {n.name}
              </option>
            ))}
          </select>
          <div className="flex flex-wrap gap-2">
            <Btn onClick={() => setHideIgnored((v) => !v)}>{hideIgnored ? "显示忽略" : "隐藏忽略"}</Btn>
            <Btn onClick={() => setAggOn((v) => !v)}>{aggOn ? "看明细" : "看聚合"}</Btn>
            <Btn onClick={exportJson}>导出</Btn>
          </div>
        </div>
      </Panel>
      {filtered.length === 0 ? (
        <Panel>
          <Empty text="暂无匹配的攻击记录" />
        </Panel>
      ) : (
        <Panel>
          <div className="hidden grid-cols-[1.3fr_0.8fr_0.9fr_0.7fr_0.8fr_0.9fr] gap-3 border-b border-line pb-2 text-xs text-muted md:grid">
            <span>来源</span>
            <span>蜜罐</span>
            <span>节点</span>
            <span>阶段</span>
            <span>次数 / 体量</span>
            <span>最近</span>
          </div>
          <ul>
            {filtered.map((g) => (
              <li key={g.ids.join("-")} className="border-b border-line last:border-0">
                <button
                  type="button"
                  className="grid w-full gap-1 py-3 text-left md:grid-cols-[1.3fr_0.8fr_0.9fr_0.7fr_0.8fr_0.9fr] md:items-center md:gap-3"
                  onClick={() => dispatch({ type: "select", id: g.id })}
                >
                  <span>
                    <span className="font-mono text-sm">{g.srcIp}</span>
                    {dispositionOf(state.dispositions, g.srcIp)?.mode === "watch" ? (
                      <span className="ml-2 text-xs text-warn">关注</span>
                    ) : null}
                    {dispositionOf(state.dispositions, g.srcIp)?.mode === "ignore" ? (
                      <span className="ml-2 text-xs text-muted">忽略</span>
                    ) : null}
                    {g.marked ? <span className="ml-2 text-xs text-warn">已标记</span> : null}
                    <span className="mt-0.5 block text-xs text-muted">{g.geo}</span>
                    <span className="mt-0.5 block truncate text-xs">{g.summary}</span>
                  </span>
                  <span className="text-sm">{serviceName(g.service)}</span>
                  <span className="text-sm">{nodeById(state.nodes, g.nodeId)?.name}</span>
                  <span className="text-sm">{STAGE_LABEL[g.stage]}</span>
                  <span className="font-mono text-sm tabular-nums">
                    {aggOn ? g.times : g.count} · {g.bytes} B
                  </span>
                  <span className="font-mono text-xs text-muted tabular-nums">{fmt(g.ts)}</span>
                </button>
              </li>
            ))}
          </ul>
        </Panel>
      )}
      {selected ? <AttackDetail row={selected} onClose={() => dispatch({ type: "select", id: null })} /> : null}
    </div>
  );
}

export function ScansView() {
  const { state } = usePot();
  const rows = state.scans.slice().sort((a, b) => b.ts - a.ts);
  return (
    <Panel title="扫描感知" extra={<span className="text-xs text-muted">TCP / UDP / ICMP，按节点网卡记录</span>}>
      {rows.length === 0 ? (
        <Empty text="暂无扫描" />
      ) : (
        <ul className="divide-y divide-line">
          {rows.map((s) => (
            <li key={s.id} className="grid gap-1 py-3 text-sm md:grid-cols-[1.2fr_0.5fr_1fr_0.9fr_0.6fr_0.8fr] md:items-center">
              <span>
                <span className="font-mono">{s.srcIp}</span>
                <span className="mt-0.5 block text-xs text-muted">{s.geo}</span>
              </span>
              <span>{s.proto}</span>
              <span className="font-mono text-xs">{s.ports}</span>
              <span>{nodeById(state.nodes, s.nodeId)?.name}</span>
              <span className="tabular-nums">{s.durationSec}s</span>
              <span className="font-mono text-xs text-muted">{fmt(s.ts)}</span>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

export function FallView() {
  const { state, dispatch } = usePot();
  const rows = aggregate(state.attacks).filter((a) => a.stage === "compromise");
  return (
    <div className="grid gap-4">
      <Panel title="失陷感知" extra={<span className="text-xs text-muted">蜜饵回连与被蜜罐吞下的投递</span>}>
        {rows.length === 0 ? (
          <Empty text="暂无失陷信号" />
        ) : (
          <ul className="divide-y divide-line">
            {rows.map((row) => (
              <li key={row.id}>
                <button type="button" className="w-full py-3 text-left" onClick={() => dispatch({ type: "open-attack", id: row.id })}>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-sm">{row.srcIp}</span>
                    {row.intel.map((tag) => (
                      <Tag key={tag} tone={toneFor(tag)}>
                        {tag}
                      </Tag>
                    ))}
                  </div>
                  <p className="mt-1 text-sm">{row.summary}</p>
                  <p className="mt-1 text-xs text-muted">
                    {nodeById(state.nodes, row.nodeId)?.name} · {fmt(row.ts)}
                  </p>
                </button>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}

export function SourcesView() {
  const { state, dispatch } = usePot();
  const map = new Map<string, Attack[]>();
  for (const a of state.attacks) {
    map.set(a.srcIp, [...(map.get(a.srcIp) ?? []), a]);
  }
  const rows = [...map.entries()]
    .map(([ip, list]) => {
      const last = list.reduce((m, a) => Math.max(m, a.ts), 0);
      const first = list.reduce((m, a) => Math.min(m, a.ts), last);
      const tags = Array.from(new Set(list.flatMap((a) => a.intel)));
      const services = Array.from(new Set(list.map((a) => serviceName(a.service))));
      return {
        ip,
        geo: list[0]?.geo ?? "",
        n: list.reduce((s, a) => s + a.count, 0),
        first,
        last,
        tags,
        services,
        net: subnetOf(ip),
        mode: dispositionOf(state.dispositions, ip)?.mode,
      };
    })
    .sort((a, b) => b.last - a.last);
  return (
    <Panel title="攻击来源" extra={<span className="text-xs text-muted">忽略后仍记日志，只是不再告警</span>}>
      <ul className="divide-y divide-line">
        {rows.map((row) => (
          <li key={row.ip} className="py-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-sm">
                {row.ip}
                {row.mode === "watch" ? <span className="ml-2 text-xs text-warn">关注</span> : null}
                {row.mode === "ignore" ? <span className="ml-2 text-xs text-muted">忽略</span> : null}
              </span>
              <span className="text-sm tabular-nums">{row.n} 次</span>
            </div>
            <p className="mt-1 text-sm text-muted">
              {row.geo} · {row.net}
            </p>
            <p className="mt-1 text-sm">{row.services.join("、")}</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {row.tags.map((tag) => (
                <Tag key={tag} tone={toneFor(tag)}>
                  {tag}
                </Tag>
              ))}
            </div>
            <p className="mt-2 font-mono text-xs text-muted">
              {fmt(row.first)} → {fmt(row.last)}
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              <Btn onClick={() => dispatch({ type: "set-disposition", ip: row.ip, mode: "watch" })}>关注</Btn>
              <Btn onClick={() => dispatch({ type: "set-disposition", ip: row.ip, mode: "ignore" })}>忽略</Btn>
              {row.mode ? (
                <Btn onClick={() => dispatch({ type: "set-disposition", ip: row.ip, mode: "clear" })}>取消处置</Btn>
              ) : null}
            </div>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

export function AccountsView() {
  const { state, dispatch } = usePot();
  const [word, setWord] = useState("");
  const rows = state.attacks
    .filter((a) => a.account)
    .slice()
    .sort((a, b) => b.ts - a.ts);
  return (
    <div className="grid gap-4">
      <Panel title="监控词" extra={<span className="text-xs text-muted">命中账号或口令时高亮，并走告警</span>}>
        <form
          className="mb-3 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            const next = word.trim();
            if (!next) return;
            dispatch({ type: "add-word", word: { id: `w_${Date.now()}`, word: next } });
            setWord("");
          }}
        >
          <Field value={word} onChange={(e) => setWord(e.target.value)} placeholder="员工姓名、公司缩写" aria-label="监控词" />
          <Btn variant="primary" type="submit">
            添加
          </Btn>
        </form>
        <div className="flex flex-wrap gap-2">
          {state.words.map((w) => (
            <button key={w.id} type="button" className="h-9 rounded-md border border-line px-2 text-sm" onClick={() => dispatch({ type: "remove-word", id: w.id })}>
              {w.word}
              <span className="ml-2 text-muted">移除</span>
            </button>
          ))}
        </div>
      </Panel>
      <Panel title="采集到的账号">
        {rows.length === 0 ? (
          <Empty text="暂无账号" />
        ) : (
          <ul className="divide-y divide-line">
            {rows.map((a) => {
              const blob = `${a.account?.user ?? ""} ${a.account?.pass ?? ""}`.toLowerCase();
              const hit = state.words.some((w) => w.word && blob.includes(w.word.toLowerCase()));
              return (
                <li key={a.id} className="grid gap-1 py-3 text-sm md:grid-cols-[1fr_1fr_0.7fr_1fr_0.8fr] md:items-center">
                  <span className="font-mono">
                    {a.account?.user}
                    {hit ? <span className="ml-2 text-xs text-danger">监控词</span> : null}
                  </span>
                  <span className="font-mono text-muted">{a.account?.pass}</span>
                  <span>{serviceName(a.service)}</span>
                  <span className="font-mono text-xs">{a.srcIp}</span>
                  <span className="font-mono text-xs text-muted">{fmt(a.ts)}</span>
                </li>
              );
            })}
          </ul>
        )}
      </Panel>
    </div>
  );
}

export function SamplesView() {
  const { state } = usePot();
  const rows = state.attacks.filter((a) => a.sample).sort((a, b) => b.ts - a.ts);
  return (
    <Panel title="样本检测" extra={<span className="text-xs text-muted">只保留指纹，内容已丢弃</span>}>
      {rows.length === 0 ? (
        <Empty text="暂无样本" />
      ) : (
        <ul className="divide-y divide-line">
          {rows.map((a) => (
            <li key={a.id} className="py-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="font-medium">{a.sample?.name}</span>
                <span className="font-mono text-xs text-muted">{fmt(a.ts)}</span>
              </div>
              <p className="mt-1 break-all font-mono text-xs text-muted">{a.sample?.sha}</p>
              <p className="mt-2 text-sm text-muted">
                {a.srcIp} · {nodeById(state.nodes, a.nodeId)?.name} · {a.sample?.size} B · 未执行
              </p>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
