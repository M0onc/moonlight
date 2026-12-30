export type ServiceKind =
  | "ssh"
  | "ftp"
  | "telnet"
  | "mysql"
  | "redis"
  | "nginx"
  | "es"
  | "tcp"
  | "zabbix"
  | "http-proxy";

export type AttackStage = "attack" | "login" | "high-login" | "compromise";
export type ChainStage = "scan" | AttackStage;

export type ServiceSlot = {
  kind: ServiceKind;
  port: number;
  enabled: boolean;
};

export type NodeRec = {
  id: string;
  name: string;
  builtin: boolean;
  os: "linux" | "windows";
  zone: string;
  ip: string;
  online: boolean;
  joinToken: string;
  services: ServiceSlot[];
};

export type Attack = {
  id: string;
  ts: number;
  srcIp: string;
  geo: string;
  nodeId: string;
  service: ServiceKind;
  port: number;
  stage: AttackStage;
  count: number;
  bytes: number;
  summary: string;
  detail: string;
  intel: string[];
  account?: { user: string; pass: string };
  sample?: { name: string; sha: string; size: number };
  marked?: boolean;
};

export type Scan = {
  id: string;
  ts: number;
  srcIp: string;
  geo: string;
  nodeId: string;
  proto: "TCP" | "UDP" | "ICMP";
  ports: string;
  durationSec: number;
  intel: string[];
};

export type Bait = {
  id: string;
  name: string;
  kind: "xlsx" | "docx" | "pdf";
  host: string;
  token: string;
  opened: boolean;
  openedAt?: number;
  opener?: string;
};

export type AlertTrigger = "high-login" | "compromise" | "watchword" | "scan-burst";
export type AlertChannel = "mail" | "webhook" | "wecom";

export type AlertRule = {
  id: string;
  name: string;
  enabled: boolean;
  channel: AlertChannel;
  trigger: AlertTrigger;
};

export type AlertHit = {
  id: string;
  ts: number;
  ruleId: string;
  text: string;
};

export type WatchWord = { id: string; word: string };

export type Disposition = { ip: string; mode: "watch" | "ignore"; note: string };

export type ViewId =
  | "home"
  | "screen"
  | "attacks"
  | "scans"
  | "fall"
  | "sources"
  | "accounts"
  | "samples"
  | "nodes"
  | "templates"
  | "services"
  | "baits"
  | "alerts"
  | "report"
  | "manual";

export type Persisted = {
  nodes: NodeRec[];
  attacks: Attack[];
  scans: Scan[];
  baits: Bait[];
  rules: AlertRule[];
  hits: AlertHit[];
  words: WatchWord[];
  dispositions: Disposition[];
  live: boolean;
  view: ViewId;
};

export const CATALOG: { kind: ServiceKind; name: string; port: number; group: string }[] = [
  { kind: "ssh", name: "SSH", port: 22, group: "远程管理" },
  { kind: "telnet", name: "Telnet", port: 23, group: "远程管理" },
  { kind: "ftp", name: "FTP", port: 21, group: "文件传输" },
  { kind: "mysql", name: "MySQL", port: 3306, group: "数据库" },
  { kind: "redis", name: "Redis", port: 6379, group: "数据库" },
  { kind: "es", name: "Elasticsearch", port: 9200, group: "数据库" },
  { kind: "nginx", name: "Nginx", port: 80, group: "Web" },
  { kind: "zabbix", name: "Zabbix", port: 10051, group: "运维" },
  { kind: "http-proxy", name: "HTTP 代理", port: 8088, group: "代理" },
  { kind: "tcp", name: "通用 TCP", port: 2323, group: "探测" },
];

export const TEMPLATES: { id: string; name: string; desc: string; kinds: ServiceKind[] }[] = [
  {
    id: "edge",
    name: "边界低交互",
    desc: "SSH、FTP、Telnet 与通用 TCP，放在边界做握手和认证采集。",
    kinds: ["ssh", "ftp", "telnet", "tcp"],
  },
  {
    id: "office",
    name: "办公网感知",
    desc: "Web、运维入口和 SSH，用来看办公网里的横向摸排。",
    kinds: ["nginx", "zabbix", "http-proxy", "ssh"],
  },
  {
    id: "db",
    name: "数据库簇",
    desc: "MySQL、Redis、Elasticsearch，专门接数据库口令。",
    kinds: ["mysql", "redis", "es"],
  },
];

export const STAGES: { id: ChainStage; label: string }[] = [
  { id: "scan", label: "扫描" },
  { id: "attack", label: "攻击" },
  { id: "login", label: "登录尝试" },
  { id: "high-login", label: "高危登录" },
  { id: "compromise", label: "失陷" },
];

export const CHANNEL_LABEL: Record<AlertChannel, string> = {
  mail: "邮件",
  webhook: "Webhook",
  wecom: "企业微信",
};

const BASE = Date.parse("2026-12-30T20:05:00+08:00");
const ago = (min: number) => BASE - min * 60_000;

export function slots(enabled: ServiceKind[]): ServiceSlot[] {
  const on = new Set(enabled);
  return CATALOG.map((c) => ({ kind: c.kind, port: c.port, enabled: on.has(c.kind) }));
}

export function repairNode(n: NodeRec): NodeRec {
  const have = new Map(n.services.map((s) => [s.kind, s]));
  return {
    ...n,
    services: CATALOG.map(
      (c) => have.get(c.kind) ?? { kind: c.kind, port: c.port, enabled: false },
    ),
  };
}

function node(
  partial: Omit<NodeRec, "services" | "joinToken"> & { joinToken?: string },
  enabled: ServiceKind[],
): NodeRec {
  return repairNode({
    ...partial,
    joinToken: partial.joinToken ?? "seed",
    services: slots(enabled),
  });
}

const ALL = CATALOG.map((c) => c.kind);

export function seedPersisted(): Persisted {
  return {
    live: true,
    view: "home",
    dispositions: [],
    words: [
      { id: "w1", word: "zhangwei" },
      { id: "w2", word: "finance" },
      { id: "w3", word: "财务" },
    ],
    rules: [
      { id: "r1", name: "高危登录", enabled: true, channel: "mail", trigger: "high-login" },
      { id: "r2", name: "失陷与蜜饵", enabled: true, channel: "webhook", trigger: "compromise" },
      { id: "r3", name: "监控词命中", enabled: true, channel: "wecom", trigger: "watchword" },
      { id: "r4", name: "扫描突发", enabled: true, channel: "mail", trigger: "scan-burst" },
    ],
    nodes: [
      node(
        {
          id: "n-builtin",
          name: "内置节点",
          builtin: true,
          os: "linux",
          zone: "DMZ",
          ip: "10.0.0.8",
          online: true,
        },
        ALL,
      ),
      node(
        {
          id: "n-office",
          name: "办公网-感知-01",
          builtin: false,
          os: "linux",
          zone: "办公网",
          ip: "10.16.0.21",
          online: true,
          joinToken: "ofc-4f91c2",
        },
        ["nginx", "zabbix", "http-proxy", "ssh"],
      ),
      node(
        {
          id: "n-prod",
          name: "生产网-感知-02",
          builtin: false,
          os: "linux",
          zone: "生产网",
          ip: "172.18.0.21",
          online: true,
          joinToken: "prd-88ab10",
        },
        ["mysql", "redis", "es"],
      ),
    ],
    baits: [
      {
        id: "b1",
        name: "工资明细-2026Q4.xlsx",
        kind: "xlsx",
        host: "财务机-04",
        token: "bait-7c2e",
        opened: true,
        openedAt: ago(3),
        opener: "10.16.8.15",
      },
      {
        id: "b2",
        name: "VPN账号备忘.docx",
        kind: "docx",
        host: "运维跳板",
        token: "bait-91aa",
        opened: false,
      },
    ],
    scans: [
      {
        id: "s5",
        ts: ago(180),
        srcIp: "203.0.113.40",
        geo: "演练源 · 法兰克福",
        nodeId: "n-prod",
        proto: "TCP",
        ports: "3306,6379,9200",
        durationSec: 20,
        intel: ["扫描器"],
      },
      {
        id: "s3",
        ts: ago(100),
        srcIp: "198.51.100.8",
        geo: "演练源 · 新加坡",
        nodeId: "n-office",
        proto: "ICMP",
        ports: "—",
        durationSec: 8,
        intel: ["扫描器"],
      },
      {
        id: "s2",
        ts: ago(48),
        srcIp: "192.0.2.77",
        geo: "演练源 · 东京",
        nodeId: "n-prod",
        proto: "UDP",
        ports: "53,161,500",
        durationSec: 15,
        intel: ["扫描器"],
      },
      {
        id: "s4",
        ts: ago(32),
        srcIp: "10.16.4.23",
        geo: "办公网 · 横向",
        nodeId: "n-office",
        proto: "TCP",
        ports: "22,80,445,3389",
        durationSec: 11,
        intel: ["内网"],
      },
      {
        id: "s1",
        ts: ago(12),
        srcIp: "203.0.113.14",
        geo: "演练源 · 阿姆斯特丹",
        nodeId: "n-builtin",
        proto: "TCP",
        ports: "1-1024",
        durationSec: 42,
        intel: ["扫描器"],
      },
    ],
    attacks: [
      attack({
        id: "a14",
        ts: ago(640),
        srcIp: "203.0.113.40",
        geo: "演练源 · 法兰克福",
        nodeId: "n-builtin",
        service: "tcp",
        stage: "attack",
        count: 1,
        bytes: 120,
        summary: "通用端口握手后立即断开",
        detail: "对 2323 完成 TCP 握手，未发送应用数据。连接已在蜜罐侧关闭。",
        intel: ["扫描器"],
      }),
      attack({
        id: "a10",
        ts: ago(500),
        srcIp: "192.0.2.77",
        geo: "演练源 · 东京",
        nodeId: "n-builtin",
        service: "telnet",
        stage: "login",
        count: 8,
        bytes: 1200,
        summary: "Telnet 重复认证",
        detail: "低交互 Telnet 接受了 8 次认证尝试，全部记录后断开，没有给出真实 shell。",
        intel: ["爆破"],
        account: { user: "root", pass: "root" },
      }),
      attack({
        id: "a8",
        ts: ago(420),
        srcIp: "198.51.100.8",
        geo: "演练源 · 新加坡",
        nodeId: "n-prod",
        service: "es",
        stage: "attack",
        count: 2,
        bytes: 2100,
        summary: "探测索引列表",
        detail: "请求了集群索引枚举接口。蜜罐返回了空索引列表，没有真实数据。",
        intel: ["扫描器"],
      }),
      attack({
        id: "a6",
        ts: ago(300),
        srcIp: "203.0.113.14",
        geo: "演练源 · 阿姆斯特丹",
        nodeId: "n-builtin",
        service: "ftp",
        stage: "login",
        count: 4,
        bytes: 700,
        summary: "匿名 FTP 登录",
        detail: "使用匿名账号登录后列出空目录，没有文件可被取走。",
        intel: ["扫描器"],
        account: { user: "anonymous", pass: "anonymous" },
      }),
      attack({
        id: "a4",
        ts: ago(200),
        srcIp: "203.0.113.40",
        geo: "演练源 · 法兰克福",
        nodeId: "n-prod",
        service: "mysql",
        stage: "login",
        count: 15,
        bytes: 3600,
        summary: "MySQL 口令尝试",
        detail: "认证握手被蜜罐接住。记录到重复使用的数据库账号，未进入真实库。",
        intel: ["爆破"],
        account: { user: "root", pass: "root" },
      }),
      attack({
        id: "a12",
        ts: ago(150),
        srcIp: "203.0.113.14",
        geo: "演练源 · 阿姆斯特丹",
        nodeId: "n-office",
        service: "http-proxy",
        stage: "attack",
        count: 5,
        bytes: 2300,
        summary: "尝试把代理当跳板",
        detail: "收到 CONNECT 请求。代理蜜罐拒绝转发，只保留了目标和来源。",
        intel: ["代理"],
      }),
      attack({
        id: "a5",
        ts: ago(120),
        srcIp: "192.0.2.77",
        geo: "演练源 · 东京",
        nodeId: "n-prod",
        service: "redis",
        stage: "attack",
        count: 3,
        bytes: 900,
        summary: "Redis 未授权探测",
        detail: "发送了 INFO 与 KEYS 探测。蜜罐回复了伪造信息，没有执行写入。",
        intel: ["扫描器"],
      }),
      attack({
        id: "a11",
        ts: ago(80),
        srcIp: "10.16.8.15",
        geo: "办公网 · 财务 VLAN",
        nodeId: "n-office",
        service: "zabbix",
        stage: "attack",
        count: 2,
        bytes: 1600,
        summary: "内网主机访问运维登录页",
        detail: "办公网地址打开了 Zabbix 蜜罐登录页，尚未提交口令。",
        intel: ["内网"],
      }),
      attack({
        id: "a2",
        ts: ago(55),
        srcIp: "203.0.113.40",
        geo: "演练源 · 法兰克福",
        nodeId: "n-builtin",
        service: "ssh",
        stage: "login",
        count: 40,
        bytes: 9200,
        summary: "SSH 字典式认证",
        detail: "短时间内连续认证失败。蜜罐只回 banner 和失败，没有分配会话。",
        intel: ["爆破"],
        account: { user: "root", pass: "123456" },
      }),
      attack({
        id: "a3",
        ts: ago(40),
        srcIp: "198.51.100.8",
        geo: "演练源 · 新加坡",
        nodeId: "n-builtin",
        service: "ssh",
        stage: "high-login",
        count: 12,
        bytes: 4100,
        summary: "SSH 高危账号组合",
        detail: "同一来源反复使用常见管理账号。已按高危登录记入，未给出 shell。",
        intel: ["爆破", "恶意"],
        account: { user: "admin", pass: "admin" },
      }),
      attack({
        id: "a13",
        ts: ago(26),
        srcIp: "172.18.9.40",
        geo: "生产网 · 横向",
        nodeId: "n-prod",
        service: "mysql",
        stage: "high-login",
        count: 9,
        bytes: 2800,
        summary: "生产网地址试探财务账号",
        detail: "内网地址对 MySQL 蜜罐使用了监控词相关账号。口令已留存，连接随即断开。",
        intel: ["内网", "监控词"],
        account: { user: "finance", pass: "Finance@123" },
      }),
      attack({
        id: "a1",
        ts: ago(18),
        srcIp: "203.0.113.14",
        geo: "演练源 · 阿姆斯特丹",
        nodeId: "n-office",
        service: "nginx",
        stage: "attack",
        count: 6,
        bytes: 1800,
        summary: "探测常见敏感路径",
        detail: "依次请求了 /.env、/admin、/wp-login.php。全部由蜜罐页面接住，没有回源。",
        intel: ["扫描器"],
      }),
      attack({
        id: "a7",
        ts: ago(9),
        srcIp: "10.16.4.23",
        geo: "办公网 · 横向",
        nodeId: "n-office",
        service: "ssh",
        stage: "high-login",
        count: 6,
        bytes: 1500,
        summary: "办公终端登录蜜罐 SSH",
        detail: "内网终端对办公网节点发起 SSH 认证，账号命中监控词。会话停在认证阶段。",
        intel: ["内网", "监控词"],
        account: { user: "zhangwei", pass: "Zw@2026" },
      }),
      attack({
        id: "a9",
        ts: ago(6),
        srcIp: "198.51.100.8",
        geo: "演练源 · 新加坡",
        nodeId: "n-office",
        service: "nginx",
        stage: "compromise",
        count: 1,
        bytes: 4096,
        summary: "Web 上传尝试",
        detail: "向伪造上传接口投递了一个脚本文件。蜜罐收下指纹后丢弃内容，没有执行。",
        intel: ["恶意"],
        sample: {
          name: "shell.php",
          sha: "a11ce001c0ffee00b33f00445566778899aabbccddeeff0011223344556677ab",
          size: 4096,
        },
      }),
      attack({
        id: "a15",
        ts: ago(3),
        srcIp: "10.16.8.15",
        geo: "办公网 · 财务 VLAN",
        nodeId: "n-office",
        service: "nginx",
        stage: "compromise",
        count: 1,
        bytes: 28000,
        summary: "蜜饵被打开",
        detail: "工资明细-2026Q4.xlsx 在财务机-04 被打开，令牌 bait-7c2e 回连管理端。",
        intel: ["蜜饵", "内网"],
      }),
    ],
    hits: [
      {
        id: "h1",
        ts: ago(9),
        ruleId: "r1",
        text: "高危登录 10.16.4.23 → 办公网-感知-01 SSH 账号 zhangwei",
      },
      {
        id: "h2",
        ts: ago(26),
        ruleId: "r3",
        text: "监控词 finance 命中 172.18.9.40 → 生产网-感知-02 MySQL",
      },
      {
        id: "h3",
        ts: ago(3),
        ruleId: "r2",
        text: "蜜饵回连 工资明细-2026Q4.xlsx · 来源 10.16.8.15",
      },
    ],
  };
}

function attack(row: Omit<Attack, "port"> & { port?: number }): Attack {
  const spec = CATALOG.find((c) => c.kind === row.service);
  return { ...row, port: row.port ?? spec?.port ?? 0 };
}

export function fmt(ts: number) {
  const d = new Date(ts + 8 * 3600 * 1000);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getUTCMonth() + 1}-${p(d.getUTCDate())} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}:${p(d.getUTCSeconds())}`;
}

export function fmtHour(ts: number) {
  const d = new Date(ts + 8 * 3600 * 1000);
  return `${String(d.getUTCHours()).padStart(2, "0")}:00`;
}

export function serviceName(kind: ServiceKind) {
  return CATALOG.find((c) => c.kind === kind)?.name ?? kind;
}

export function nodeById(nodes: NodeRec[], id: string) {
  return nodes.find((n) => n.id === id);
}

export function subnetOf(ip: string) {
  const p = ip.split(".");
  if (p.length !== 4) return ip;
  return `${p[0]}.${p[1]}.${p[2]}.0/24`;
}

export function uid(prefix: string) {
  const raw = globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(16)}${Math.random().toString(16).slice(2)}`;
  return `${prefix}_${raw.slice(0, 8)}`;
}

export type Agg = Attack & { times: number; ids: string[] };

export function aggregate(attacks: Attack[]): Agg[] {
  const map = new Map<string, Agg>();
  for (const a of attacks) {
    const key = `${a.srcIp}|${a.nodeId}|${a.service}|${a.stage}`;
    const prev = map.get(key);
    if (!prev) {
      map.set(key, { ...a, times: a.count, ids: [a.id] });
      continue;
    }
    const newer = a.ts >= prev.ts;
    map.set(key, {
      ...prev,
      times: prev.times + a.count,
      bytes: prev.bytes + a.bytes,
      ids: [...prev.ids, a.id],
      ts: newer ? a.ts : prev.ts,
      detail: newer ? a.detail : prev.detail,
      summary: newer ? a.summary : prev.summary,
      account: newer && a.account ? a.account : prev.account,
      sample: newer && a.sample ? a.sample : prev.sample,
      marked: Boolean(prev.marked || a.marked),
      intel: Array.from(new Set([...prev.intel, ...a.intel])),
    });
  }
  return [...map.values()].sort((a, b) => b.ts - a.ts);
}

export function trend(attacks: Attack[]) {
  const end = Math.max(BASE, ...attacks.map((a) => a.ts));
  const start = end - 12 * 3600 * 1000;
  return Array.from({ length: 12 }, (_, i) => {
    const t0 = start + i * 3600 * 1000;
    const n = attacks
      .filter((a) => a.ts >= t0 && a.ts < t0 + 3600 * 1000)
      .reduce((s, a) => s + a.count, 0);
    return { label: fmtHour(t0), n };
  });
}

export function decorate(attackRow: Attack, words: WatchWord[]): Attack {
  const blob = `${attackRow.account?.user ?? ""} ${attackRow.account?.pass ?? ""}`.toLowerCase();
  const hit = words.some((w) => w.word && blob.includes(w.word.trim().toLowerCase()));
  if (!hit) return attackRow;
  const intel = attackRow.intel.includes("监控词") ? attackRow.intel : [...attackRow.intel, "监控词"];
  const stage: AttackStage =
    attackRow.stage === "attack" || attackRow.stage === "login" ? "high-login" : attackRow.stage;
  return { ...attackRow, intel, stage };
}

export function alertsFor(
  rules: AlertRule[],
  words: WatchWord[],
  row: Attack,
  now: number,
): AlertHit[] {
  const hits: AlertHit[] = [];
  const push = (trigger: AlertTrigger, text: string) => {
    const rule = rules.find((r) => r.enabled && r.trigger === trigger);
    if (!rule) return;
    hits.push({ id: uid("h"), ts: now, ruleId: rule.id, text });
  };
  if (row.stage === "high-login") {
    push(
      "high-login",
      `高危登录 ${row.srcIp} → ${serviceName(row.service)} 账号 ${row.account?.user ?? "未知"}`,
    );
  }
  if (row.stage === "compromise") {
    push("compromise", `失陷信号 ${row.srcIp} · ${row.summary}`);
  }
  const blob = `${row.account?.user ?? ""} ${row.account?.pass ?? ""}`.toLowerCase();
  const word = words.find((w) => w.word && blob.includes(w.word.trim().toLowerCase()));
  if (word) push("watchword", `监控词 ${word.word} 命中 ${row.srcIp} · ${serviceName(row.service)}`);
  return hits;
}

const POOL: { ip: string; geo: string; intel: string[] }[] = [
  { ip: "203.0.113.14", geo: "演练源 · 阿姆斯特丹", intel: ["扫描器"] },
  { ip: "203.0.113.40", geo: "演练源 · 法兰克福", intel: ["爆破"] },
  { ip: "198.51.100.8", geo: "演练源 · 新加坡", intel: ["恶意"] },
  { ip: "192.0.2.77", geo: "演练源 · 东京", intel: ["扫描器"] },
  { ip: "203.0.113.90", geo: "演练源 · 圣保罗", intel: ["扫描器"] },
];

const WEB_PATHS = ["/.env", "/admin", "/wp-login.php", "/phpmyadmin", "/actuator/health", "/.git/config"];
const SSH_USERS = [
  ["root", "123456"],
  ["admin", "admin"],
  ["ubuntu", "ubuntu"],
  ["test", "test123"],
] as const;

function pick<T>(arr: readonly T[], n: number) {
  return arr[n % arr.length];
}

function findService(nodes: NodeRec[], kind: ServiceKind) {
  return nodes.find((n) => n.online && n.services.some((s) => s.kind === kind && s.enabled));
}

export type DrillKind = "ssh" | "http" | "mysql" | "scan" | "lateral";

export function buildDrill(
  state: Persisted,
  kind: DrillKind,
  now: number,
): { ok: true; attack?: Attack; scan?: Scan } | { ok: false; reason: string } {
  const n = now % 997;
  if (kind === "scan") {
    const nodeHit = state.nodes.find((item) => item.online);
    if (!nodeHit) return { ok: false, reason: "没有在线节点" };
    const src = pick(POOL, n);
    const scan: Scan = {
      id: uid("s"),
      ts: now,
      srcIp: src.ip,
      geo: src.geo,
      nodeId: nodeHit.id,
      proto: n % 5 === 0 ? "ICMP" : n % 2 === 0 ? "UDP" : "TCP",
      ports: n % 5 === 0 ? "—" : n % 2 === 0 ? "53,123,161" : "22,80,443,3306,6379",
      durationSec: 8 + (n % 30),
      intel: src.intel,
    };
    return { ok: true, scan };
  }

  if (kind === "lateral") {
    const nodeHit = state.nodes.find(
      (item) => item.id === "n-office" && item.online && item.services.some((s) => s.kind === "ssh" && s.enabled),
    ) ?? findService(state.nodes, "ssh");
    if (!nodeHit) return { ok: false, reason: "SSH 蜜罐未开启" };
    const row = decorate(
      attack({
        id: uid("a"),
        ts: now,
        srcIp: "10.16.4.23",
        geo: "办公网 · 横向",
        nodeId: nodeHit.id,
        service: "ssh",
        stage: "high-login",
        count: 4,
        bytes: 980,
        summary: "内网终端再次触碰 SSH 蜜罐",
        detail: "办公网地址提交了监控词账号。认证被拒绝，没有进入命令阶段。",
        intel: ["内网"],
        account: { user: "zhangwei", pass: "Zw@2026" },
      }),
      state.words,
    );
    return { ok: true, attack: row };
  }

  const specKind: ServiceKind = kind === "http" ? "nginx" : kind === "mysql" ? "mysql" : "ssh";
  const nodeHit = findService(state.nodes, specKind);
  if (!nodeHit) return { ok: false, reason: `${serviceName(specKind)} 蜜罐未开启` };
  const src = pick(POOL, n + 1);

  if (kind === "http") {
    const path = pick(WEB_PATHS, n);
    return {
      ok: true,
      attack: attack({
        id: uid("a"),
        ts: now,
        srcIp: src.ip,
        geo: src.geo,
        nodeId: nodeHit.id,
        service: "nginx",
        stage: "attack",
        count: 1,
        bytes: 420,
        summary: `请求 ${path}`,
        detail: `蜜罐返回伪造页面，路径 ${path} 未转发到真实业务。`,
        intel: src.intel,
      }),
    };
  }

  if (kind === "mysql") {
    return {
      ok: true,
      attack: decorate(
        attack({
          id: uid("a"),
          ts: now,
          srcIp: src.ip,
          geo: src.geo,
          nodeId: nodeHit.id,
          service: "mysql",
          stage: "login",
          count: 6,
          bytes: 1500,
          summary: "MySQL 认证尝试",
          detail: "握手完成后连续认证失败。没有执行任何语句。",
          intel: ["爆破"],
          account: { user: "root", pass: "root" },
        }),
        state.words,
      ),
    };
  }

  const [user, pass] = pick(SSH_USERS, n);
  return {
    ok: true,
    attack: decorate(
      attack({
        id: uid("a"),
        ts: now,
        srcIp: src.ip,
        geo: src.geo,
        nodeId: nodeHit.id,
        service: "ssh",
        stage: "login",
        count: 10,
        bytes: 2200,
        summary: "SSH 认证尝试",
        detail: "banner 交互后认证失败。没有分配伪 shell 以外的能力，命令未被执行。",
        intel: ["爆破"],
        account: { user, pass },
      }),
      state.words,
    ),
  };
}

export function nextSynthetic(state: Persisted, now: number): { attack?: Attack; scan?: Scan } | null {
  const online = state.nodes.filter((n) => n.online);
  if (online.length === 0) return null;
  const roll = Math.random();
  if (roll < 0.34) {
    const nodeHit = online[Math.floor(Math.random() * online.length)];
    const src = POOL[Math.floor(Math.random() * POOL.length)];
    const protoRoll = Math.random();
    const scan: Scan = {
      id: uid("s"),
      ts: now,
      srcIp: src.ip,
      geo: src.geo,
      nodeId: nodeHit.id,
      proto: protoRoll < 0.15 ? "ICMP" : protoRoll < 0.35 ? "UDP" : "TCP",
      ports: protoRoll < 0.15 ? "—" : protoRoll < 0.35 ? "53,161" : "1-1024",
      durationSec: 5 + Math.floor(Math.random() * 40),
      intel: src.intel,
    };
    return { scan };
  }
  const enabled: { node: NodeRec; kind: ServiceKind }[] = [];
  for (const item of online) {
    for (const s of item.services) if (s.enabled) enabled.push({ node: item, kind: s.kind });
  }
  if (enabled.length === 0) return null;
  const target = enabled[Math.floor(Math.random() * enabled.length)];
  const src = POOL[Math.floor(Math.random() * POOL.length)];
  const loginish = target.kind === "ssh" || target.kind === "ftp" || target.kind === "telnet" || target.kind === "mysql";
  const stage: AttackStage = loginish ? (Math.random() < 0.25 ? "high-login" : "login") : "attack";
  const [user, pass] = SSH_USERS[Math.floor(Math.random() * SSH_USERS.length)];
  const row = decorate(
    attack({
      id: uid("a"),
      ts: now,
      srcIp: src.ip,
      geo: src.geo,
      nodeId: target.node.id,
      service: target.kind,
      stage,
      count: loginish ? 3 + Math.floor(Math.random() * 12) : 1,
      bytes: 200 + Math.floor(Math.random() * 4000),
      summary: loginish ? `${serviceName(target.kind)} 认证尝试` : `${serviceName(target.kind)} 探测`,
      detail: loginish
        ? "低交互服务记录了认证材料并断开，没有把会话交给真实系统。"
        : "探测流量停在蜜罐协议栈，未进入后续利用。",
      intel: stage === "high-login" ? [...src.intel, "爆破"] : src.intel,
      account: loginish ? { user, pass } : undefined,
    }),
    state.words,
  );
  return { attack: row };
}

export function burstReady(scans: Scan[], scan: Scan) {
  const from = scan.ts - 60_000;
  return scans.filter((s) => s.srcIp === scan.srcIp && s.ts >= from).length >= 3;
}

export const VIEW_LABEL: Record<ViewId, string> = {
  home: "首页",
  screen: "感知大屏",
  attacks: "攻击列表",
  scans: "扫描感知",
  fall: "失陷感知",
  sources: "攻击来源",
  accounts: "账号资源",
  samples: "样本检测",
  nodes: "节点管理",
  templates: "模板管理",
  services: "服务管理",
  baits: "蜜饵",
  alerts: "告警",
  report: "运营日报",
  manual: "操作手册",
};

export function validIp(ip: string) {
  if (!/^(\d{1,3}\.){3}\d{1,3}$/.test(ip)) return false;
  return ip.split(".").every((part) => Number(part) <= 255);
}

export function dispositionOf(list: Disposition[], ip: string) {
  return list.find((item) => item.ip === ip);
}

export function buildReport(state: Persisted): string {
  const now = Date.now();
  const sum = state.attacks.reduce((total, row) => total + row.count, 0);
  const ips = new Set(state.attacks.map((row) => row.srcIp));
  const byIp = new Map<string, { n: number; geo: string }>();
  for (const row of state.attacks) {
    const prev = byIp.get(row.srcIp) ?? { n: 0, geo: row.geo };
    prev.n += row.count;
    byIp.set(row.srcIp, prev);
  }
  const top = [...byIp.entries()].sort((a, b) => b[1].n - a[1].n).slice(0, 8);
  const severe = state.attacks
    .filter((row) => row.stage === "high-login" || row.stage === "compromise")
    .slice()
    .sort((a, b) => b.ts - a.ts)
    .slice(0, 8);
  const lines = [
    "# Moonlight 运营日报",
    "",
    `生成时间 ${fmt(now)}（东八区）`,
    "",
    "本日报汇总的是浏览器演练台里的记录，不是现网抓包。",
    "",
    "## 概况",
    "",
    `- 攻击次数 ${sum}`,
    `- 来源 IP ${ips.size}`,
    `- 扫描 ${state.scans.length}`,
    `- 告警 ${state.hits.length}`,
    `- 在线节点 ${state.nodes.filter((node) => node.online).length}/${state.nodes.length}`,
    "",
    "## 节点",
    "",
  ];
  for (const node of state.nodes) {
    const on = node.services.filter((slot) => slot.enabled);
    lines.push(
      `- ${node.name} ${node.online ? "在线" : "离线"} ${node.ip} ${node.zone}：${on.map((slot) => `${serviceName(slot.kind)}:${slot.port}`).join("、") || "无开启服务"}`,
    );
  }
  lines.push("", "## 来源前几名", "");
  if (top.length === 0) lines.push("- 暂无");
  for (const [ip, info] of top) {
    const mark = dispositionOf(state.dispositions, ip);
    lines.push(`- ${ip} ${info.geo} ${info.n} 次${mark ? `（${mark.mode === "watch" ? "关注" : "忽略"}）` : ""}`);
  }
  lines.push("", "## 高危与失陷", "");
  if (severe.length === 0) lines.push("- 暂无");
  for (const row of severe) {
    const who = row.account ? ` 账号 ${row.account.user}` : "";
    lines.push(`- ${fmt(row.ts)} ${row.srcIp} ${serviceName(row.service)} ${row.summary}${who}`);
  }
  lines.push("", "## 蜜饵", "");
  for (const bait of state.baits) {
    lines.push(
      bait.opened
        ? `- ${bait.name} 已打开，来源 ${bait.opener ?? "未知"}，主机 ${bait.host}`
        : `- ${bait.name} 未打开，投放在 ${bait.host}`,
    );
  }
  lines.push("", "## 最近告警", "");
  const hits = state.hits.slice().sort((a, b) => b.ts - a.ts).slice(0, 8);
  if (hits.length === 0) lines.push("- 暂无");
  for (const hit of hits) lines.push(`- ${fmt(hit.ts)} ${hit.text}`);
  lines.push("", "## 处置", "");
  if (state.dispositions.length === 0) lines.push("- 还没有关注或忽略的来源");
  for (const item of state.dispositions) {
    lines.push(`- ${item.ip} ${item.mode === "watch" ? "关注" : "忽略"}${item.note ? ` ${item.note}` : ""}`);
  }
  lines.push("");
  return lines.join("\n");
}
