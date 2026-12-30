import { useEffect, useState } from "react";
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Donut, Panel, Tag, toneFor } from "@/components/pot/ui";
import { usePot } from "@/lib/pot/store";
import {
  fmt,
  serviceName,
  STAGES,
  subnetOf,
  trend,
  type Attack,
} from "@/lib/pot/model";

function useMounted() {
  const [on, setOn] = useState(false);
  useEffect(() => setOn(true), []);
  return on;
}

export function Trend({ attacks, dark }: { attacks: Attack[]; dark?: boolean }) {
  const mounted = useMounted();
  const data = trend(attacks);
  if (!mounted) return <div className="h-48" />;
  return (
    <div className="h-48 w-full min-w-0">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <XAxis dataKey="label" tick={{ fill: "var(--color-muted)", fontSize: 12 }} axisLine={false} tickLine={false} />
          <YAxis allowDecimals={false} width={32} tick={{ fill: "var(--color-muted)", fontSize: 12 }} axisLine={false} tickLine={false} />
          <Tooltip
            cursor={{ stroke: "transparent" }}
            contentStyle={{
              background: "var(--color-surface)",
              border: "1px solid var(--color-line)",
              borderRadius: 8,
              fontSize: 12,
              color: "var(--color-ink)",
            }}
          />
          <Area
            type="monotone"
            dataKey="n"
            name="次数"
            stroke={dark ? "var(--color-sidebar-fg)" : "var(--color-accent)"}
            fill={dark ? "var(--color-sidebar-fg)" : "var(--color-accent)"}
            fillOpacity={0.12}
            strokeWidth={1.5}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function HomeView() {
  const { state, dispatch } = usePot();
  const { nodes, attacks, scans } = state;
  const onlineNodes = nodes.filter((n) => n.online).length;
  const slots = nodes.reduce((s, n) => s + n.services.length, 0);
  const enabled = nodes.reduce((s, n) => s + n.services.filter((x) => x.enabled).length, 0);
  const onlineSlots = nodes
    .filter((n) => n.online)
    .reduce((s, n) => s + n.services.filter((x) => x.enabled).length, 0);
  const hitSum = attacks.reduce((s, a) => s + a.count, 0);
  const ips = new Set(attacks.map((a) => a.srcIp)).size;
  const chain = STAGES.map((stage) => ({
    ...stage,
    n:
      stage.id === "scan"
        ? scans.length
        : attacks.filter((a) => a.stage === stage.id).reduce((s, a) => s + a.count, 0),
  }));
  const recent = attacks.slice().sort((a, b) => b.ts - a.ts).slice(0, 6);
  const portrait = attacks
    .slice()
    .sort((a, b) => b.ts - a.ts)
    .find((a) => a.stage === "compromise" || a.stage === "high-login");
  const portraitHits = portrait ? attacks.filter((a) => a.srcIp === portrait.srcIp) : [];
  const subnets = new Map<string, { ip: number; n: number; last: number }>();
  for (const a of attacks) {
    const key = subnetOf(a.srcIp);
    const prev = subnets.get(key) ?? { ip: 0, n: 0, last: 0 };
    prev.n += a.count;
    prev.last = Math.max(prev.last, a.ts);
    subnets.set(key, prev);
  }
  const seen = new Map<string, Set<string>>();
  for (const a of attacks) {
    const key = subnetOf(a.srcIp);
    const set = seen.get(key) ?? new Set<string>();
    set.add(a.srcIp);
    seen.set(key, set);
  }
  const rows = [...subnets.entries()]
    .map(([net, v]) => ({ net, ...v, ip: seen.get(net)?.size ?? 0 }))
    .sort((a, b) => b.n - a.n)
    .slice(0, 5);

  return (
    <div className="grid gap-4">
      <div className="grid gap-3 sm:grid-cols-4">
        <Metric label="攻击次数" value={hitSum} />
        <Metric label="来源 IP" value={ips} />
        <Metric label="在线节点" value={`${onlineNodes}/${nodes.length}`} />
        <Metric label="在线蜜罐" value={onlineSlots} />
      </div>
      <div className="grid gap-4 xl:grid-cols-12">
        <Panel title="运行状态" className="xl:col-span-5">
          <div className="grid gap-5 sm:grid-cols-2">
            <Donut value={onlineNodes} total={nodes.length} label="节点状态" hint={`离线 ${nodes.length - onlineNodes}`} />
            <Donut value={enabled} total={slots} label="蜜罐状态" hint={`已部署 ${enabled} 个服务`} />
          </div>
        </Panel>
        <Panel title="攻击链" extra={<span className="text-xs text-muted">按行为阶段计数</span>} className="xl:col-span-7">
          <div className="mb-4 flex items-end justify-between">
            <div>
              <div className="text-xs text-muted">攻击 IP</div>
              <div className="font-mono text-2xl tabular-nums">{ips}</div>
            </div>
          </div>
          <ol className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            {chain.map((step, i) => (
              <li key={step.id} className="rounded-lg border border-line bg-bg px-3 py-3">
                <div className="text-xs text-muted">
                  {i + 1} {step.label}
                </div>
                <div className="mt-1 font-mono text-xl tabular-nums">{step.n}</div>
              </li>
            ))}
          </ol>
        </Panel>
        <Panel title="攻击趋势" extra={<span className="text-xs text-muted">近 12 小时</span>} className="xl:col-span-7">
          <Trend attacks={attacks} />
        </Panel>
        <Panel title="最新高危画像" className="xl:col-span-5">
          {portrait ? (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-sm">{portrait.srcIp}</span>
                {portrait.intel.map((tag) => (
                  <Tag key={tag} tone={toneFor(tag)}>
                    {tag}
                  </Tag>
                ))}
              </div>
              <p className="text-sm text-muted">{portrait.geo}</p>
              <dl className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <dt className="text-xs text-muted">最近行为</dt>
                  <dd>{portrait.summary}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted">触碰次数</dt>
                  <dd className="font-mono tabular-nums">{portraitHits.reduce((s, a) => s + a.count, 0)}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted">涉及蜜罐</dt>
                  <dd>{Array.from(new Set(portraitHits.map((a) => serviceName(a.service)))).join("、")}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted">账号</dt>
                  <dd className="font-mono">{portrait.account ? portrait.account.user : "—"}</dd>
                </div>
              </dl>
              <p className="text-xs text-muted">行为标签来自本台规则，不是外部情报。</p>
            </div>
          ) : (
            <p className="py-8 text-sm text-muted">暂无高危记录</p>
          )}
        </Panel>
        <Panel title="最近攻击" className="xl:col-span-7">
          <ul className="divide-y divide-line">
            {recent.map((a) => (
              <li key={a.id}>
                <button
                  type="button"
                  className="flex w-full flex-col gap-1 py-3 text-left sm:flex-row sm:items-center sm:justify-between"
                  onClick={() => dispatch({ type: "open-attack", id: a.id })}
                >
                  <span className="min-w-0">
                    <span className="font-mono text-sm">{a.srcIp}</span>
                    <span className="mx-2 text-muted">→</span>
                    <span className="text-sm">{serviceName(a.service)}</span>
                    <span className="mt-1 block truncate text-sm text-muted sm:mt-0 sm:ml-3 sm:inline">
                      {a.summary}
                    </span>
                  </span>
                  <span className="shrink-0 font-mono text-xs text-muted tabular-nums">{fmt(a.ts)}</span>
                </button>
              </li>
            ))}
          </ul>
        </Panel>
        <Panel title="来源网段" className="xl:col-span-5">
          <div className="space-y-3">
            {rows.map((row) => (
              <div key={row.net}>
                <div className="mb-1 flex justify-between gap-3 text-sm">
                  <span className="font-mono">{row.net}</span>
                  <span className="text-muted tabular-nums">
                    {row.ip} IP · {row.n} 次
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-bg">
                  <div
                    className="h-1.5 rounded-full bg-accent"
                    style={{ width: `${Math.max(8, Math.round((row.n / rows[0].n) * 100))}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </Panel>
      </div>
      <p className="text-xs text-muted">
        管理端只做汇聚和展示。节点上的服务是演练对象，流量由内置回放写入，不监听真实端口。
      </p>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="rounded-xl border border-line bg-surface px-4 py-3">
      <div className="text-xs text-muted">{label}</div>
      <div className="mt-1 font-mono text-2xl tabular-nums">{value}</div>
    </div>
  );
}

export function ScreenView() {
  const { state, dispatch } = usePot();
  const sum = state.attacks.reduce((s, a) => s + a.count, 0);
  const ips = new Set([...state.attacks.map((a) => a.srcIp), ...state.scans.map((s) => s.srcIp)]).size;
  const recent = state.attacks.slice().sort((a, b) => b.ts - a.ts).slice(0, 8);
  return (
    <div className="grid gap-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-medium text-sidebar-fg">感知大屏</h2>
          <p className="text-sm text-sidebar-fg/70">Moonlight 管理端 · 演练态势</p>
        </div>
        <button
          type="button"
          className="h-11 rounded-md border border-sidebar-fg/20 px-3 text-sm text-sidebar-fg"
          onClick={() => dispatch({ type: "view", view: "home" })}
        >
          返回首页
        </button>
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          ["攻击次数", sum],
          ["来源", ips],
          ["扫描", state.scans.length],
          ["告警", state.hits.length],
        ].map(([label, value]) => (
          <div key={String(label)} className="rounded-xl border border-sidebar-fg/15 px-4 py-4">
            <div className="text-xs text-sidebar-fg/60">{label}</div>
            <div className="mt-1 font-mono text-3xl text-sidebar-fg tabular-nums">{value}</div>
          </div>
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-5">
        <div className="rounded-xl border border-sidebar-fg/15 p-4 lg:col-span-3">
          <div className="mb-2 text-sm text-sidebar-fg">攻击趋势</div>
          <Trend attacks={state.attacks} dark />
        </div>
        <div className="rounded-xl border border-sidebar-fg/15 p-4 lg:col-span-2">
          <div className="mb-2 text-sm text-sidebar-fg">最新记录</div>
          <ul className="divide-y divide-sidebar-fg/10">
            {recent.map((a) => (
              <li key={a.id} className="py-2">
                <div className="flex justify-between gap-2 text-sm text-sidebar-fg">
                  <span className="truncate font-mono">{a.srcIp}</span>
                  <span className="shrink-0 text-sidebar-fg/60">{serviceName(a.service)}</span>
                </div>
                <div className="truncate text-xs text-sidebar-fg/60">{a.summary}</div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
