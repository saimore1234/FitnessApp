"use client";

import { Check, X } from "lucide-react";
import {
  useEffect,
  useRef,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
} from "react";
import { WEEKDAYS, WEEKDAYS_LONG } from "@/lib/time";

export const cx = (...parts: (string | false | null | undefined)[]) =>
  parts.filter(Boolean).join(" ");

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <section className={cx("bg-card border-line rounded-2xl border p-4", className)}>{children}</section>;
}

export function PageHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return (
    <header className="flex items-start justify-between gap-3 pt-1">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
        {subtitle && <p className="text-muted text-sm">{subtitle}</p>}
      </div>
      {action}
    </header>
  );
}

export function SectionTitle({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-2">
      <h2 className="font-semibold">{children}</h2>
      {aside && <div className="text-muted text-sm">{aside}</div>}
    </div>
  );
}

const VARIANTS = {
  primary: "bg-accent text-accent-ink",
  soft: "bg-accent-soft text-accent",
  ghost: "bg-card-2 text-ink",
  danger: "bg-card-2 text-danger",
};

export function Button({
  variant = "primary",
  small,
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof VARIANTS; small?: boolean }) {
  return (
    <button
      type="button"
      {...props}
      className={cx(
        "inline-flex items-center justify-center gap-1.5 rounded-xl font-medium transition active:scale-[0.97] disabled:opacity-50",
        small ? "min-h-9 px-3 text-sm" : "min-h-11 px-4",
        VARIANTS[variant],
        className,
      )}
    />
  );
}

export function IconButton({ label, className, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      {...props}
      className={cx("text-muted hover:bg-card-2 grid size-10 shrink-0 place-items-center rounded-xl disabled:opacity-30", className)}
    />
  );
}

export function Checkbox({ checked, onChange, label }: { checked: boolean; onChange: (next: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cx(
        "grid size-8 shrink-0 place-items-center rounded-full border-2 transition",
        checked ? "bg-accent border-accent text-accent-ink" : "border-line",
      )}
    >
      {checked && <Check className="size-5" strokeWidth={3} />}
    </button>
  );
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (next: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cx("relative h-7 w-12 shrink-0 rounded-full transition", checked ? "bg-accent" : "bg-line")}
    >
      <span className={cx("absolute top-1 size-5 rounded-full bg-white shadow transition-all", checked ? "left-6" : "left-1")} />
    </button>
  );
}

export const inputClass = "bg-card-2 border-line w-full min-w-0 rounded-xl border px-3 min-h-11";

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block min-w-0">
      <span className="text-muted mb-1 block text-xs font-medium">{label}</span>
      {children}
    </label>
  );
}

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={cx(inputClass, props.className)} />;
}

/** Saves when the field loses focus, so partial typing is never stored. */
export function CommitInput({
  value,
  onCommit,
  ...props
}: Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "defaultValue"> & {
  value: string;
  onCommit: (value: string) => void;
}) {
  return (
    <Input
      {...props}
      key={value}
      defaultValue={value}
      onBlur={(e) => {
        if (e.target.value === value) return;
        if (!e.target.checkValidity()) {
          e.target.reportValidity();
          e.target.value = value;
          return;
        }
        onCommit(e.target.value);
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.currentTarget.blur();
      }}
    />
  );
}

export const numberOrNull = (value: string): number | null => {
  const n = Number(value);
  return value.trim() === "" || !Number.isFinite(n) ? null : n;
};

export function ProgressBar({ value, label }: { value: number; label: string }) {
  const percent = Math.round(Math.max(0, Math.min(1, value)) * 100);
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={percent}
      aria-valuemin={0}
      aria-valuemax={100}
      className="bg-card-2 h-2.5 overflow-hidden rounded-full"
    >
      <div className="bg-accent h-full rounded-full transition-all duration-500" style={{ width: `${percent}%` }} />
    </div>
  );
}

export function Ring({ percent, size = 88, children }: { percent: number; size?: number; children?: ReactNode }) {
  const radius = 42;
  const length = 2 * Math.PI * radius;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg viewBox="0 0 100 100" className="size-full -rotate-90" aria-hidden>
        <circle cx="50" cy="50" r={radius} fill="none" stroke="var(--card-2)" strokeWidth="10" />
        <circle
          cx="50"
          cy="50"
          r={radius}
          fill="none"
          stroke="var(--accent)"
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={length}
          strokeDashoffset={length * (1 - Math.min(100, percent) / 100)}
          className="transition-all duration-700"
          opacity={percent > 0 ? 1 : 0}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center font-bold">{children ?? `${percent}%`}</div>
    </div>
  );
}

export function Tabs<T extends string>({ tabs, value, onChange }: { tabs: [T, string][]; value: T; onChange: (tab: T) => void }) {
  return (
    <div className="bg-card-2 flex gap-1 rounded-xl p1 p-1" role="tablist">
      {tabs.map(([id, label]) => (
        <button
          key={id}
          type="button"
          role="tab"
          aria-selected={value === id}
          onClick={() => onChange(id)}
          className={cx("min-h-9 flex-1 rounded-lg text-sm font-medium", value === id ? "bg-card shadow-sm" : "text-muted")}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

export function DayPicker({ value, onChange }: { value: number[]; onChange: (days: number[]) => void }) {
  return (
    <div className="flex gap-1">
      {WEEKDAYS.map((name, i) => {
        const day = i + 1;
        const on = value.includes(day);
        return (
          <button
            key={name}
            type="button"
            aria-pressed={on}
            aria-label={WEEKDAYS_LONG[i]}
            onClick={() => onChange(on ? value.filter((d) => d !== day) : [...value, day].sort())}
            className={cx("min-h-10 flex-1 rounded-lg text-xs font-semibold", on ? "bg-accent text-accent-ink" : "bg-card-2 text-muted")}
          >
            {name.slice(0, 2)}
          </button>
        );
      })}
    </div>
  );
}

/** Bottom sheet on phones, centred dialog on larger screens. */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      aria-label={title}
      className="bg-card text-ink border-line m-auto mb-0 max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl border p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:mb-auto sm:rounded-3xl"
    >
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-lg font-semibold">{title}</h2>
        <IconButton label="Close" onClick={onClose}>
          <X className="size-5" />
        </IconButton>
      </div>
      <div className="space-y-4">{children}</div>
    </dialog>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="text-muted py-4 text-center text-sm">{children}</p>;
}
