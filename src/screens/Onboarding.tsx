import { useState } from 'react'
import { useStore } from '../data/store'
import type { Kind, Standard } from '../data/types'
import { kindLabel } from '../data/derive'
import { dayKey, uid } from '../lib/time'
import { haptic } from '../lib/haptics'
import { Glyph, Hold, message } from '../ui/parts'

interface Pick { title: string; kind: Kind; minutes?: number; due?: string }
const PRESETS: Pick[] = [
  { title: 'Train', kind: 'workout' },
  { title: 'Deep work', kind: 'focus', minutes: 90 },
  { title: 'Read', kind: 'check' },
  { title: 'Cold exposure', kind: 'proof' },
  { title: 'Meal as planned', kind: 'proof' },
  { title: 'No alcohol', kind: 'check' },
  { title: 'Lights out', kind: 'check', due: '22:30' },
]

export function Onboarding() {
  const { saveProfile, saveStandards } = useStore()
  const [step, setStep] = useState(0)
  const [name, setName] = useState('')
  const [options, setOptions] = useState(PRESETS)
  const [chosen, setChosen] = useState<Set<string>>(new Set())
  const [own, setOwn] = useState('')
  const [error, setError] = useState<string | null>(null)
  const picked = options.filter(o => chosen.has(o.title))
  const toggle = (t: string) => { haptic.tick(); setChosen(c => { const n = new Set(c); if (n.has(t)) n.delete(t); else n.add(t); return n }) }
  const addOwn = () => {
    const t = own.trim()
    if (!t) return
    if (!options.some(o => o.title.toLowerCase() === t.toLowerCase())) setOptions(o => [...o, { title: t, kind: 'check' }])
    setChosen(c => new Set(c).add(options.find(o => o.title.toLowerCase() === t.toLowerCase())?.title ?? t)); setOwn('')
  }
  const begin = async () => {
    const today = dayKey()
    try {
      await saveStandards(picked.map((p, order): Standard => ({ id: uid(), order, createdOn: today, ...p })))
      await saveProfile({ name: name.trim(), startedOn: today, appearance: 'system', haptics: true, unit: 'kg' })
    } catch (e) { setError(message(e)) }
  }

  return (
    <main className="screen onb" key={step}>
      <header className="top">
        {step > 0 ? <button className="tap back x" onClick={() => setStep(step - 1)} aria-label="Back"><Glyph name="back" /></button> : <span />}
        <span className="steps" aria-label={`Step ${step + 1} of 4`}>{[0, 1, 2, 3].map(i => <i key={i} className={i <= step ? 'f' : ''} />)}</span>
      </header>

      {step === 0 && (<div className="enter fill">
        <div className="num onb-n">000</div>
        <h1 className="h mt40">The record starts at zero.</h1>
        <p className="p mute mt16">Locked keeps one count: the consecutive days on which you did everything you said you would.</p>
        <div className="sp" />
        <button className="bar" onClick={() => setStep(1)}>Open a record<Glyph name="go" /></button>
      </div>)}

      {step === 1 && (<form className="enter fill" onSubmit={e => { e.preventDefault(); if (name.trim()) setStep(2) }}>
        <h1 className="h mt56">Whose record is this?</h1>
        <label className="field mt40"><span className="x mute">Name</span>
          <input autoFocus value={name} maxLength={40} autoComplete="name" autoCapitalize="words" enterKeyHint="next" onChange={e => setName(e.target.value)} /></label>
        <div className="sp" />
        <button className="bar" disabled={!name.trim()}>Continue<Glyph name="go" /></button>
      </form>)}

      {step === 2 && (<div className="enter fill">
        <h1 className="h mt40">Set the standards.</h1>
        <p className="p mute mt8">Every one is due every day. Choose what you will actually hold.</p>
        <div className="reg mt24" role="group" aria-label="Standards">
          {options.map(o => (
            <button key={o.title} className={`r plain${chosen.has(o.title) ? '' : ' open'}`} role="checkbox" aria-checked={chosen.has(o.title)} onClick={() => toggle(o.title)}>
              <span><span className="t" style={{ display: 'block' }}>{o.title}</span>
                <span className="s" style={{ display: 'block' }}>{kindLabel[o.kind]}{o.minutes ? ` · ${o.minutes} min` : ''}{o.due ? ` · due ${o.due}` : ''}</span></span>
              <span className="ins"><i className={chosen.has(o.title) ? 'f' : ''} /></span>
            </button>
          ))}
        </div>
        <form className="own" onSubmit={e => { e.preventDefault(); addOwn() }}>
          <label className="field sm"><span className="sr">Your own standard</span>
            <input value={own} maxLength={32} placeholder="Write your own" enterKeyHint="done" onChange={e => setOwn(e.target.value)} /></label>
          <button className="tap end" aria-label="Add it" disabled={!own.trim()}><Glyph name="plus" /></button>
        </form>
        <div className="sp" style={{ minHeight: 32 }} />
        <button className="bar sticky" disabled={picked.length === 0} onClick={() => setStep(3)}>{picked.length === 0 ? 'Choose at least one' : `Continue with ${picked.length}`}<Glyph name="go" /></button>
      </div>)}

      {step === 3 && (<div className="enter fill">
        <span className="x mute mt56">{name.trim()}, from today, every day</span>
        <ol className="vow mt16">{picked.map(p => <li key={p.title} className="word">{p.title}</li>)}</ol>
        <p className="p mute mt24">Standards can be changed later. Days already closed cannot.</p>
        <div className="sp" style={{ minHeight: 32 }} />
        {error && <p className="note err" role="alert" style={{ marginBottom: 16 }}>{error}</p>}
        <Hold key={String(error)} label="Hold to begin" ms={1400} onDone={() => void begin()} />
      </div>)}
    </main>
  )
}
