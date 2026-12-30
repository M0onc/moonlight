import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/utils";

export function Panel({
  title,
  extra,
  children,
  className,
  dark,
}: {
  title?: string;
  extra?: ReactNode;
  children: ReactNode;
  className?: string;
  dark?: boolean;
}) {
  return (
    <section
      className={cn(
        "rounded-xl border p-4",
        dark ? "border-sidebar-fg/15 bg-sidebar text-sidebar-fg" : "border-line bg-surface text-ink",
        className,
      )}
    >
      {title ? (
        <header className="mb-3 flex items-center justify-between gap-3">
          <h2 className="text-sm font-medium">{title}</h2>
          {extra}
        </header>
      ) : null}
      {children}
    </section>
  );
}

export function Btn({
  variant = "ghost",
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "ghost" | "quiet" }) {
  return (
    <button
      className={cn(
        "inline-flex h-11 items-center justify-center gap-2 rounded-md px-3 text-sm font-medium transition-opacity duration-150 disabled:opacity-40",
        variant === "primary" && "bg-accent text-accent-fg hover:opacity-90",
        variant === "ghost" && "border border-line bg-surface text-ink hover:bg-bg",
        variant === "quiet" && "text-muted hover:bg-bg",
        className,
      )}
      {...props}
    />
  );
}

export function Field(props: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      {...props}
      className={cn(
        "h-11 w-full rounded-md border border-line bg-surface px-3 text-sm text-ink outline-none placeholder:text-muted",
        props.className,
      )}
    />
  );
}

export function Tag({
  children,
  tone = "neutral",
}: {
  children: ReactNode;
  tone?: "neutral" | "danger" | "warn" | "ok";
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md border px-1.5 py-0.5 text-xs",
        tone === "neutral" && "border-line text-muted",
        tone === "danger" && "border-line text-danger",
        tone === "warn" && "border-line text-warn",
        tone === "ok" && "border-line text-ok",
      )}
    >
      {children}
    </span>
  );
}

export function toneFor(tag: string): "neutral" | "danger" | "warn" | "ok" {
  if (tag === "内网" || tag === "蜜饵" || tag === "监控词" || tag === "恶意") return "danger";
  if (tag === "爆破") return "warn";
  return "neutral";
}

export function Empty({ text }: { text: string }) {
  return <p className="py-8 text-center text-sm text-muted">{text}</p>;
}

export function Donut({ value, total, label, hint }: { value: number; total: number; label: string; hint: string }) {
  const pct = total === 0 ? 0 : Math.min(1, value / total);
  const deg = Math.round(pct * 360);
  return (
    <div className="flex items-center gap-4">
      <div
        className="grid size-24 shrink-0 place-items-center rounded-full"
        style={{ background: `conic-gradient(var(--color-accent) ${deg}deg, var(--color-line) 0deg)` }}
        aria-hidden
      >
        <div className="grid size-16 place-items-center rounded-full bg-surface">
          <span className="font-mono text-sm tabular-nums">
            {value}/{total}
          </span>
        </div>
      </div>
      <div>
        <div className="text-sm font-medium">{label}</div>
        <p className="mt-1 text-sm text-muted">{hint}</p>
      </div>
    </div>
  );
}
