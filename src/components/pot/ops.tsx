import { Btn, Panel } from "@/components/pot/ui";
import { usePot } from "@/lib/pot/store";
import { buildReport } from "@/lib/pot/model";

const MANUAL: { title: string; points: string[] }[] = [
  {
    title: "这套台子做什么",
    points: [
      "Moonlight 是管理端演练台，结构对齐常见蜜罐控制台：节点挂低交互服务，管理端只汇聚和展示。",
      "它不监听真实端口。右上角「回放中」会自己写入演练流量，「注入」用来补一条你指定的行为。",
      "记录留在这台浏览器里。换浏览器或清站点数据会丢掉，告警页可以恢复初始数据。",
    ],
  },
  {
    title: "每天先看什么",
    points: [
      "首页先看在线节点、在线蜜罐，再看攻击链。扫描多、登录少，多半是探测；高危登录和失陷要往下翻。",
      "最新高危画像是最近一条高危或失陷的来源，标签是本台规则打的，不是外部情报。",
      "感知大屏只是同一份数据的大字版，右上角可以回到首页。",
    ],
  },
  {
    title: "处理一条攻击",
    points: [
      "攻击列表默认按来源、节点、蜜罐、阶段聚合。要看每一次，点「看明细」。",
      "点一行打开详情：阶段、次数、账号、样本指纹和说明。可以标记。",
      "搜索框认 IP、账号和摘要。阶段和节点可以收窄。导出的是当前筛选结果。",
      "「隐藏忽略」会藏起来源页里标成忽略的地址。",
    ],
  },
  {
    title: "来源怎么处置",
    points: [
      "攻击来源按 IP 汇总触过哪些蜜罐。",
      "关注：人眼还要盯，列表上会标出来。",
      "忽略：日志照记，高危登录、监控词、扫描突发和蜜饵都不再为这个 IP 告警。",
      "取消处置就回到普通来源。",
    ],
  },
  {
    title: "注入演练",
    points: [
      "右上角「注入」有五条：SSH 认证、Web 探测、MySQL 登录、端口扫描、内网横向。",
      "对应蜜罐没开、节点不在线时会提示，不会硬写一条。",
      "内网横向默认走办公网节点的 SSH，账号 zhangwei 会命中监控词。",
      "扫描进扫描感知，其余进攻击列表。",
    ],
  },
  {
    title: "节点、模板、端口",
    points: [
      "内置节点不能删。其余节点可以上线、下线和删除。",
      "展开节点后，点服务名开关。端口格改完后移开焦点即保存，范围是 1 到 65535。",
      "下面那行 moonlight-node join 只是演练命令，不会去连真实主机。",
      "模板管理把一组服务套到选中的节点，会覆盖该节点当前的开关，不改你手填的端口。",
      "服务管理是按类型看有多少节点开着，并能直接开关内置节点上的那一个。",
    ],
  },
  {
    title: "蜜饵和监控词",
    points: [
      "蜜饵页投放文件名和主机。模拟打开要填来源 IP，会记成失陷。",
      "账号资源里的监控词匹配账号或口令。命中后阶段升到高危登录，并走监控词告警。",
      "初始词是 zhangwei、finance、财务。点词本身可以移除。",
    ],
  },
  {
    title: "告警和日报",
    points: [
      "四条策略：高危登录、失陷与蜜饵、监控词命中、扫描突发。可以单独停用。",
      "邮件、Webhook、企业微信只是通道名称，试发和真实命中都只写在本台，不外发。",
      "运营日报按当前记录生成，可下载成文本。仓库里的 docs/操作手册.md 是同一套说明。",
    ],
  },
];

export function ReportView() {
  const { state } = usePot();
  const text = buildReport(state);
  return (
    <Panel
      title="运营日报"
      extra={
        <Btn
          variant="primary"
          onClick={() => {
            const blob = new Blob([text], { type: "text/markdown" });
            const url = URL.createObjectURL(blob);
            const link = document.createElement("a");
            link.href = url;
            link.download = "moonlight-report.md";
            link.click();
            URL.revokeObjectURL(url);
          }}
        >
          下载
        </Btn>
      }
    >
      <pre className="max-h-[70vh] overflow-auto whitespace-pre-wrap font-mono text-xs leading-6 text-ink">{text}</pre>
    </Panel>
  );
}

export function ManualView() {
  return (
    <div className="grid gap-4">
      {MANUAL.map((section) => (
        <Panel key={section.title} title={section.title}>
          <ul className="grid gap-2">
            {section.points.map((point) => (
              <li key={point} className="text-sm leading-6">
                {point}
              </li>
            ))}
          </ul>
        </Panel>
      ))}
    </div>
  );
}
