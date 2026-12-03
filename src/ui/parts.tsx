import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import type { WitnessState } from '../data/types'
import { haptic } from '../lib/haptics'
import { useStore } from '../data/store'

/* ── Glyphs: 1.5px strokes, square ends, drawn on a 20-unit grid ── */
const paths = {
  back: 'M17 10H4M9 4.5 3.5 10 9 15.5',
  close: 'M4.5 4.5l11 11M15.5 4.5l-11 11',
  plus: 'M10 4v12M4 10h12',
  minus: 'M4 10h12',
  go: 'M3 10h13M11 4.5 16.5 10 11 15.5',
  flip: 'M4 8V5h12v3M16 12v3H4v-3M7 8 4 8M13 12h3',
  image: 'M3.5 4.5h13v11h-13zM3.5 13l4-4 3.5 3.5 2.5-2.5 3 3',
  up: 'M10 16V4M4.5 9.5 10 4l5.5 5.5',
  down: 'M10 4v12M4.5 10.5 10 16l5.5-5.5',
} as const
export function Glyph({ name, size = 20 }: { name: keyof typeof paths; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="square" aria-hidden="true">
      <path d={paths[name]} />
    </svg>
  )
}

/* ── Insignia ── */
export type Mark = 'open' | 'locked' | WitnessState
const markText: Record<Mark, string> = {
  open: 'Open', locked: 'Locked', none: 'Locked', pending: 'Locked, awaiting witness', witnessed: 'Locked and witnessed', returned: 'Returned by witness',
}
export function Insignia({ state, large }: { state: Mark; large?: boolean }) {
  const you = state !== 'open'
  return (
    <span className={`ins ${state}${large ? ' lg' : ''}`} role="img" aria-label={markText[state]}>
      <i className={you ? 'f' : ''} />
      <i className={state === 'witnessed' ? 'f' : ''} />
    </span>
  )
}

export function Tally({ n, of = 0, style }: { n: number; of?: number; style?: CSSProperties }) {
  const bars = Math.min(n, 4)
  return (
    <span className="tally" style={style} role="img" aria-label={`Standing ${n}`}>
      {Array.from({ length: Math.max(of > 4 ? 4 : of, bars) }, (_, i) => <i key={i} className={i < bars ? '' : 'o'} />)}
      {n >= 5 && <span className="strike" />}
    </span>
  )
}

/* ── Hold ── */
export function Hold({ label, onDone, ms = 900, danger, disabled }: { label: string; onDone: () => void; ms?: number; danger?: boolean; disabled?: boolean }) {
  const el = useRef<HTMLButtonElement>(null)
  const raf = useRef(0)
  const done = useRef(false)
  const set = (p: number) => el.current?.style.setProperty('--p', String(p))
  const stop = () => {
    cancelAnimationFrame(raf.current)
    if (done.current) return
    el.current?.classList.add('rel'); set(0)
  }
  const start = () => {
    if (disabled || done.current) return
    el.current?.classList.remove('rel')
    const t0 = performance.now()
    let last = 0
    const step = (t: number) => {
      const p = Math.min(1, (t - t0) / ms)
      set(p)
      const q = Math.floor(p * 4)
      if (q > last && p < 1) { last = q; haptic.tick() }
      if (p < 1) raf.current = requestAnimationFrame(step)
      else { done.current = true; haptic.lock(); onDone() }
    }
    raf.current = requestAnimationFrame(step)
  }
  useEffect(() => () => cancelAnimationFrame(raf.current), [])
  return (
    <button
      ref={el} type="button" className={`hold${danger ? ' danger' : ''}`} aria-disabled={disabled || undefined}
      aria-label={`${label}. Press and hold.`}
      onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); start() }}
      onPointerUp={stop} onPointerCancel={stop}
      onKeyDown={e => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); start() } }}
      onKeyUp={e => { if (e.key === ' ' || e.key === 'Enter') stop() }}
      // Assistive technology activates without a pointer; it does not have to hold.
      onClick={e => { if (e.detail === 0 && !done.current && !disabled) { done.current = true; set(1); onDone() } }}
      onContextMenu={e => e.preventDefault()}
    >
      <span className="fill" />
      <span className="lab x">{label}</span>
      <span className="lab over x" aria-hidden="true">{label}</span>
    </button>
  )
}

/* ── Frame pieces ── */
export function Top({ back, label, right }: { back?: string | true; label?: ReactNode; right?: ReactNode }) {
  const nav = useNavigate()
  return (
    <header className="top">
      {back
        ? <button className="tap back x" onClick={() => (back === true ? nav(-1) : nav(back))} aria-label="Back"><Glyph name="back" />{label}</button>
        : <span className="x">{label}</span>}
      <span className="right">{right}</span>
    </header>
  )
}

export function Dock({ action }: { action?: ReactNode }) {
  const { snap } = useStore()
  const waiting = snap.inbox.length > 0
  return (
    <div className="dock">
      <div className="dock-in">
        {action}
        <nav className="nav" aria-label="Sections">
          <NavLink to="/" end className="x">Today</NavLink>
          <NavLink to="/record" className="x">Record</NavLink>
          <NavLink to="/witness" className="x">Witness{waiting && <span className="dot" aria-label="entries waiting" />}</NavLink>
          <NavLink to="/standing" className="x">Standing</NavLink>
        </nav>
      </div>
    </div>
  )
}

export function Seg<T extends string>({ value, options, onChange, label }: { value: T; options: readonly (readonly [T, string])[]; onChange: (v: T) => void; label: string }) {
  return (
    <div className="seg" role="radiogroup" aria-label={label}>
      {options.map(([v, text]) => (
        <button key={v} type="button" role="radio" aria-checked={v === value} className="x" onClick={() => { haptic.tick(); onChange(v) }}>{text}</button>
      ))}
    </div>
  )
}

export function Step({ value, onChange, step = 1, min = 0, max = 999, label, wide }: { value: number; onChange: (n: number) => void; step?: number; min?: number; max?: number; label: string; wide?: boolean }) {
  const clamp = (n: number) => Math.min(max, Math.max(min, Math.round(n * 100) / 100))
  return (
    <span className="step">
      <button type="button" aria-label={`Less ${label}`} onClick={() => { haptic.tick(); onChange(clamp(value - step)) }}><Glyph name="minus" size={16} /></button>
      <input className={wide ? 'wide' : ''} type="number" inputMode="decimal" aria-label={label} value={Number.isFinite(value) ? value : ''} onFocus={e => e.currentTarget.select()}
        onChange={e => onChange(e.target.value === '' ? 0 : clamp(Number(e.target.value)))} />
      <button type="button" aria-label={`More ${label}`} onClick={() => { haptic.tick(); onChange(clamp(value + step)) }}><Glyph name="plus" size={16} /></button>
    </span>
  )
}

/** Flip the whole document to the ceremony surface while mounted. */
export function useInvert(on = true) {
  useEffect(() => {
    document.documentElement.classList.toggle('invert', on)
    return () => document.documentElement.classList.remove('invert')
  }, [on])
}

export const initials = (name: string) => name.trim().split(/\s+/).slice(0, 2).map(w => w[0]?.toUpperCase() ?? '').join('')
export const message = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong.')
