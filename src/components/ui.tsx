import type { ButtonHTMLAttributes, MouseEvent, ReactNode } from "react";
import { navigate } from "../lib/router.ts";

export const inputClass =
  "w-full rounded-xl border border-rule bg-white px-4 py-3 text-base text-ink placeholder:text-ink-soft/70 focus:border-wire-blue";

export const cardClass = "ui-card rounded-2xl border border-rule bg-white p-5 sm:p-6";

export function Spinner({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={`animate-spin ${className}`} aria-hidden="true">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="3" opacity="0.25" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

type Variant = "primary" | "secondary" | "ghost";

const variants: Record<Variant, string> = {
  primary: "bg-ink text-white shadow-sm hover:-translate-y-0.5 hover:bg-ink/90 hover:shadow-md",
  secondary: "border border-rule bg-white text-ink hover:-translate-y-0.5 hover:border-ink-soft hover:bg-mist",
  ghost: "text-ink-soft hover:text-ink underline-offset-4 hover:underline px-2",
};

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  busy?: boolean;
}

export function Button({ variant = "primary", busy = false, disabled, className = "", children, ...rest }: ButtonProps) {
  return (
    <button
      type="button"
      {...rest}
      disabled={disabled || busy}
      className={`inline-flex items-center justify-center gap-2 rounded-xl px-5 py-3 font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${variants[variant]} ${className}`}
    >
      {busy && <Spinner className="h-4 w-4" />}
      {children}
    </button>
  );
}

export function ErrorNote({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" className="rounded-xl border border-wire-red/40 bg-wire-red/5 px-4 py-3 text-wire-red">
      {message}
    </p>
  );
}

export function Link({ to, children, className }: { to: string; children: ReactNode; className?: string }) {
  const onClick = (e: MouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    navigate(to);
  };
  return (
    <a href={to} onClick={onClick} className={className}>
      {children}
    </a>
  );
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const first = parts[0]?.[0] ?? "?";
  const last = parts.length > 1 ? (parts[parts.length - 1][0] ?? "") : "";
  return (first + last).toUpperCase();
}

export function Avatar({
  name,
  simulated = false,
  className = "h-8 w-8 text-xs",
}: {
  name: string;
  simulated?: boolean;
  className?: string;
}) {
  const look = simulated
    ? "border-2 border-dashed border-wire-blue bg-white text-wire-blue"
    : "bg-ink text-white";
  return (
    <span
      title={simulated ? `${name} (simulated)` : name}
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-semibold ${look} ${className}`}
    >
      {initials(name)}
    </span>
  );
}

export function Badge({ children, tone = "neutral" }: { children: ReactNode; tone?: "neutral" | "blue" | "red" | "ink" }) {
  const tones = {
    neutral: "border-rule text-ink-soft",
    blue: "border-wire-blue/40 text-wire-blue",
    red: "border-wire-red/40 text-wire-red",
    ink: "border-ink bg-ink text-white",
  };
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${tones[tone]}`}>
      {children}
    </span>
  );
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const area = document.createElement("textarea");
      area.value = text;
      area.setAttribute("readonly", "");
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(area);
      return ok;
    } catch {
      return false;
    }
  }
}
