import type { ButtonHTMLAttributes, ReactNode } from "react";
import { Link } from "react-router";

export function Screen({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div className={`min-h-dvh bg-ink text-cream flex justify-center px-4 ${className}`}>
      <div className="w-full max-w-md flex flex-col">{children}</div>
    </div>
  );
}

export function TargetLogo({ size = 96, className = "" }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" className={className} aria-hidden="true">
      <circle cx="50" cy="50" r="48" fill="var(--color-target)" />
      <circle cx="50" cy="50" r="37" fill="var(--color-cream)" />
      <circle cx="50" cy="50" r="26" fill="var(--color-target)" />
      <circle cx="50" cy="50" r="15" fill="var(--color-cream)" />
      <circle cx="50" cy="50" r="5" fill="var(--color-target)" />
      {/* fléchette plantée au centre */}
      <g stroke="var(--color-ink)" strokeLinecap="round" fill="none">
        <line x1="51" y1="49" x2="84" y2="16" strokeWidth="4" />
        <path d="M80 20 l10 -2 M80 20 l2 -10 M75 25 l10 -2 M75 25 l2 -10" strokeWidth="3" />
      </g>
    </svg>
  );
}

type Variant = "primary" | "secondary" | "ghost" | "go" | "danger";

const VARIANTS: Record<Variant, string> = {
  primary:
    "bg-target text-ink shadow-[0_5px_0_0_#a8232c] active:translate-y-1 active:shadow-none disabled:bg-ink-3 disabled:text-muted disabled:shadow-none",
  secondary: "bg-ink-2 text-cream border border-cream/10 hover:border-cream/25 disabled:opacity-40",
  ghost: "text-muted hover:text-cream disabled:opacity-40",
  go: "bg-go text-ink shadow-[0_6px_0_0_var(--color-go-deep)] active:translate-y-1 active:shadow-none disabled:opacity-50",
  danger: "border-2 border-target text-target bg-target/10 hover:bg-target/15 active:bg-target/25 disabled:opacity-40",
};

export function Button({
  variant = "secondary",
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button
      {...props}
      className={`rounded-2xl px-5 py-3 font-bold transition-[transform,box-shadow,background-color,border-color,color] ${VARIANTS[variant]} ${className}`}
    />
  );
}

export function GameHeader({ roomId, extra }: { roomId: string; extra?: ReactNode }) {
  return (
    <header className="flex items-center justify-between gap-3 py-4">
      <Link to="/" className="flex items-center gap-2" title="Quitter la partie">
        <TargetLogo size={30} />
        <span className="text-xl font-extrabold">Cible</span>
      </Link>
      <div className="flex items-center gap-3">
        {extra}
        <span className="rounded-full bg-ink-2 px-3 py-1 text-xs font-bold uppercase tracking-[0.15em] text-muted">
          {roomId}
        </span>
      </div>
    </header>
  );
}

// Barre d'actions collée en bas de l'écran, à portée de pouce.
export function ActionBar({ children }: { children: ReactNode }) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-10 bg-gradient-to-t from-ink via-ink/95 to-transparent px-4 pt-8 pb-[max(1rem,env(safe-area-inset-bottom))]">
      <div className="mx-auto flex max-w-md flex-col gap-2">{children}</div>
    </div>
  );
}

export function BackLink({ children = "Accueil" }: { children?: ReactNode }) {
  return (
    <Link to="/" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-cream">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M19 12H5" />
        <polyline points="12 19 5 12 12 5" />
      </svg>
      {children}
    </Link>
  );
}
