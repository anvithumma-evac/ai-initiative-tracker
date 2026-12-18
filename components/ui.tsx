"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";

/** Switch whose knob stretches while pressed, then springs across (toggle squash). */
export function Switch({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children: React.ReactNode }) {
  return (
    <button type="button" role="switch" aria-checked={checked} className="switch" onClick={() => onChange(!checked)}>
      <span className="track" aria-hidden="true"><span className="knob" /></span>{children}
    </button>
  );
}

/** Fires only after the button is held down for `ms` (hold to confirm). Works with mouse, touch and keyboard. */
export function HoldButton({ onConfirm, disabled, children, ms = 900 }: { onConfirm: () => void; disabled?: boolean; children: React.ReactNode; ms?: number }) {
  const [holding, setHolding] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const start = () => { if (disabled || timer.current) return; setHolding(true); timer.current = setTimeout(() => { timer.current = undefined; setHolding(false); onConfirm(); }, ms); };
  const stop = () => { clearTimeout(timer.current); timer.current = undefined; setHolding(false); };
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <button type="button" className={`btn hold${holding ? " holding" : ""}`} disabled={disabled} style={{ "--hold": `${ms}ms` } as React.CSSProperties}
      onPointerDown={start} onPointerUp={stop} onPointerLeave={stop} onPointerCancel={stop} onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => { if ((e.key === " " || e.key === "Enter") && !e.repeat) { e.preventDefault(); start(); } }}
      onKeyUp={(e) => { if (e.key === " " || e.key === "Enter") stop(); }}>
      <span>{children}</span>
    </button>
  );
}

/** Account menu that grows out of the button that opened it (origin aware menu). */
export function UserMenu({ email, links, signOut }: { email?: string; links: { href: string; label: string }[]; signOut: boolean }) {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null), trigger = useRef<HTMLButtonElement>(null), menu = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (!open || !trigger.current || !menu.current) return;
    const t = trigger.current.getBoundingClientRect(), m = menu.current.getBoundingClientRect();
    menu.current.style.transformOrigin = `${t.left + t.width / 2 - m.left}px ${t.top + t.height / 2 - m.top}px`;
    menu.current.querySelector<HTMLElement>("a, button")?.focus();
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const click = (e: MouseEvent) => { if (!wrap.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); trigger.current?.focus(); } };
    document.addEventListener("mousedown", click); document.addEventListener("keydown", key);
    return () => { document.removeEventListener("mousedown", click); document.removeEventListener("keydown", key); };
  }, [open]);
  if (!links.length && !signOut) return null;
  return (
    <div className="menu-wrap" ref={wrap}>
      <button ref={trigger} type="button" className="close" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}>
        {email ? email.split("@")[0] : "Menu"} <span aria-hidden="true">▾</span>
      </button>
      {open && (
        <div className="menu" role="menu" ref={menu}>
          {email && <p className="menu-email">{email}</p>}
          {links.map((l) => <a key={l.href} role="menuitem" href={l.href}>{l.label}</a>)}
          {signOut && <form method="post" action="/api/auth/logout"><button role="menuitem" type="submit">Sign out</button></form>}
        </div>
      )}
    </div>
  );
}

/** Password field with a Show/Hide button, so people can check what they typed. */
export function PasswordInput({ name, autoComplete = "current-password" }: { name: string; autoComplete?: string }) {
  const [shown, setShown] = useState(false);
  const id = useId();
  return (
    <span className="pw">
      <input id={id} className="input" name={name} type={shown ? "text" : "password"} required autoComplete={autoComplete} autoCapitalize="off" spellCheck={false} />
      <button type="button" className="pw-toggle" aria-controls={id} aria-pressed={shown} onClick={() => setShown(!shown)}>{shown ? "Hide" : "Show"}</button>
    </span>
  );
}

const HEART ="M12 21s-7.5-4.6-9.6-9.1C.9 8.6 3 5 6.6 5c2.1 0 3.6 1.2 5.4 3.1C13.8 6.2 15.3 5 17.4 5 21 5 23.1 8.6 21.6 11.9 19.5 16.4 12 21 12 21z";

/** Heart that fills with liquid when switched on and drains when switched off (liquid heart). */
export function LiquidHeart({ on, onChange, label }: { on: boolean; onChange: () => void; label: string }) {
  const clip = `heart${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  return (
    <button type="button" className={`heart${on ? " on" : ""}`} aria-pressed={on} aria-label={label} title={label} onClick={onChange}>
      <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true">
        <defs><clipPath id={clip}><path d={HEART} /></clipPath></defs>
        <g clipPath={`url(#${clip})`}>
          <g className="level"><path className="wave" d="M0 6 Q3 4 6 6 T12 6 T18 6 T24 6 T30 6 T36 6 T42 6 T48 6 V30 H0 Z" /></g>
        </g>
        <path d={HEART} fill="none" stroke="currentColor" strokeWidth="1.6" />
      </svg>
    </button>
  );
}

/** Favorite initiatives, kept in this browser only. */
export function useFavorites() {
  const [favs, setFavs] = useState<Set<string>>(new Set());
  useEffect(() => { try { setFavs(new Set(JSON.parse(localStorage.getItem("tracker:favorites") ?? "[]"))); } catch {} }, []);
  const toggle = (id: string) => setFavs((prev) => {
    const next = new Set(prev); if (!next.delete(id)) next.add(id);
    try { localStorage.setItem("tracker:favorites", JSON.stringify([...next])); } catch {}
    return next;
  });
  return { favs, toggle };
}
