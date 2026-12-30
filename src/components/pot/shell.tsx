import { useState } from "react";
import {
  Bell,
  BookOpen,
  Boxes,
  Bug,
  ClipboardList,
  FileWarning,
  Globe,
  KeyRound,
  Layers,
  LayoutDashboard,
  List,
  Menu,
  Monitor,
  Radar,
  Server,
  ShieldAlert,
  X,
} from "lucide-react";
import { AlertsView, BaitsView, NodesView, ServicesView, TemplatesView } from "@/components/pot/env";
import { HomeView, ScreenView } from "@/components/pot/home";
import { ManualView, ReportView } from "@/components/pot/ops";
import { AccountsView, AttacksView, FallView, SamplesView, ScansView, SourcesView } from "@/components/pot/threats";
import { Btn } from "@/components/pot/ui";
import { PotProvider, usePot } from "@/lib/pot/store";
import { buildDrill, VIEW_LABEL, type DrillKind, type ViewId } from "@/lib/pot/model";
import { cn } from "@/lib/utils";

const NAV: { group: string; items: { id: ViewId; label: string; icon: typeof List }[] }[] = [
  {
    group: "总览",
    items: [
      { id: "home", label: "首页", icon: LayoutDashboard },
      { id: "screen", label: "感知大屏", icon: Monitor },
    ],
  },
  {
    group: "威胁感知",
    items: [
      { id: "attacks", label: "攻击列表", icon: List },
      { id: "scans", label: "扫描感知", icon: Radar },
      { id: "fall", label: "失陷感知", icon: ShieldAlert },
    ],
  },
  {
    group: "威胁实体",
    items: [
      { id: "sources", label: "攻击来源", icon: Globe },
      { id: "accounts", label: "账号资源", icon: KeyRound },
      { id: "samples", label: "样本检测", icon: Bug },
    ],
  },
  {
    group: "环境",
    items: [
      { id: "nodes", label: "节点管理", icon: Server },
      { id: "templates", label: "模板管理", icon: Layers },
      { id: "services", label: "服务管理", icon: Boxes },
      { id: "baits", label: "蜜饵", icon: FileWarning },
    ],
  },
  {
    group: "平台",
    items: [
      { id: "alerts", label: "告警", icon: Bell },
      { id: "report", label: "运营日报", icon: ClipboardList },
      { id: "manual", label: "操作手册", icon: BookOpen },
    ],
  },
];

const DRILLS: { id: DrillKind; label: string }[] = [
  { id: "ssh", label: "SSH 认证" },
  { id: "http", label: "Web 探测" },
  { id: "mysql", label: "MySQL 登录" },
  { id: "scan", label: "端口扫描" },
  { id: "lateral", label: "内网横向" },
];

function NavList({ onPick }: { onPick?: () => void }) {
  const { state, dispatch } = usePot();
  return (
    <nav className="flex flex-col gap-4">
      {NAV.map((group) => (
        <div key={group.group}>
          <div className="px-3 text-xs text-sidebar-fg/50">{group.group}</div>
          <div className="mt-1 flex flex-col gap-1">
            {group.items.map((item) => {
              const Icon = item.icon;
              const active = state.view === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  className={cn(
                    "flex h-11 items-center gap-2 rounded-md px-3 text-left text-sm",
                    active ? "bg-sidebar-fg/10 text-sidebar-fg" : "text-sidebar-fg/75 hover:bg-sidebar-fg/5",
                  )}
                  onClick={() => {
                    dispatch({ type: "view", view: item.id });
                    onPick?.();
                  }}
                >
                  <Icon size={16} strokeWidth={1.75} />
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </nav>
  );
}

function Main() {
  const { state } = usePot();
  if (state.view === "screen") return <ScreenView />;
  if (state.view === "attacks") return <AttacksView />;
  if (state.view === "scans") return <ScansView />;
  if (state.view === "fall") return <FallView />;
  if (state.view === "sources") return <SourcesView />;
  if (state.view === "accounts") return <AccountsView />;
  if (state.view === "samples") return <SamplesView />;
  if (state.view === "nodes") return <NodesView />;
  if (state.view === "templates") return <TemplatesView />;
  if (state.view === "services") return <ServicesView />;
  if (state.view === "baits") return <BaitsView />;
  if (state.view === "alerts") return <AlertsView />;
  if (state.view === "report") return <ReportView />;
  if (state.view === "manual") return <ManualView />;
  return <HomeView />;
}

function ShellBody() {
  const { state, dispatch } = usePot();
  const [menu, setMenu] = useState(false);
  const [drill, setDrill] = useState(false);
  const dark = state.view === "screen";

  function runDrill(kind: DrillKind) {
    const result = buildDrill(state, kind, Date.now());
    setDrill(false);
    if (!result.ok) {
      dispatch({ type: "notice", notice: result.reason });
      return;
    }
    dispatch({
      type: "ingest",
      attack: result.attack,
      scan: result.scan,
      notice: result.scan ? "扫描已写入扫描感知" : "攻击已写入攻击列表",
    });
  }

  return (
    <div className={cn("flex h-dvh overflow-hidden", dark ? "bg-ink" : "bg-bg text-ink")}>
      <aside className="hidden w-56 shrink-0 flex-col overflow-y-auto bg-sidebar px-3 py-4 lg:flex">
        <div className="px-3 pb-4">
          <div className="text-lg font-medium tracking-tight text-sidebar-fg">Moonlight</div>
          <div className="text-xs text-sidebar-fg/55">威胁诱捕管理端</div>
        </div>
        <NavList />
      </aside>
      {menu ? (
        <div className="fixed inset-0 z-30 lg:hidden">
          <button type="button" className="absolute inset-0 bg-ink/50" aria-label="关闭菜单" onClick={() => setMenu(false)} />
          <div className="relative flex h-full w-64 flex-col overflow-y-auto bg-sidebar px-3 py-4">
            <div className="mb-4 flex items-center justify-between px-3">
              <span className="text-lg font-medium text-sidebar-fg">Moonlight</span>
              <button type="button" className="grid size-11 place-items-center text-sidebar-fg" onClick={() => setMenu(false)} aria-label="关闭">
                <X size={18} />
              </button>
            </div>
            <NavList onPick={() => setMenu(false)} />
          </div>
        </div>
      ) : null}
      <div className="flex min-w-0 flex-1 flex-col">
        <header
          className={cn(
            "flex h-14 shrink-0 items-center gap-2 border-b px-3",
            dark ? "border-sidebar-fg/15 text-sidebar-fg" : "border-line bg-surface",
          )}
        >
          <button
            type="button"
            className="grid size-11 place-items-center lg:hidden"
            aria-label="打开菜单"
            onClick={() => setMenu(true)}
          >
            <Menu size={18} />
          </button>
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-medium">{VIEW_LABEL[state.view]}</div>
            <div className={cn("truncate text-xs", dark ? "text-sidebar-fg/55" : "text-muted")}>浏览器内演练 · 不监听真实端口</div>
          </div>
          <button
            type="button"
            className={cn(
              "h-11 rounded-md px-3 text-sm",
              dark ? "border border-sidebar-fg/20" : "border border-line",
            )}
            onClick={() => dispatch({ type: "live", live: !state.live })}
          >
            {state.live ? "回放中" : "回放已暂停"}
          </button>
          <div className="relative">
            <Btn variant={dark ? "quiet" : "primary"} className={dark ? "text-sidebar-fg" : undefined} onClick={() => setDrill((v) => !v)}>
              注入
            </Btn>
            {drill ? (
              <div className="absolute right-0 z-20 mt-2 w-44 rounded-lg border border-line bg-surface p-1 text-ink shadow-none">
                {DRILLS.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    className="flex h-11 w-full items-center rounded-md px-3 text-left text-sm hover:bg-bg"
                    onClick={() => runDrill(d.id)}
                  >
                    {d.label}
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        </header>
        <main className={cn("min-h-0 flex-1 overflow-y-auto px-3 py-4 sm:px-5", dark && "bg-ink text-sidebar-fg")}>
          <Main />
        </main>
        {state.notice ? (
          <div className="pointer-events-none fixed bottom-4 left-1/2 z-50 w-[min(92vw,28rem)] -translate-x-1/2 rounded-lg border border-line bg-surface px-4 py-3 text-center text-sm text-ink" role="status">
            {state.notice}
          </div>
        ) : null}
      </div>
    </div>
  );
}

export function Console() {
  return (
    <PotProvider>
      <ShellBody />
    </PotProvider>
  );
}
