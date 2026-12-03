import { useState } from 'react'
import { useStore } from '../data/store'
import { Glyph, Top, message } from '../ui/parts'

/** Sign-in by one-time code. With no server connected the screen says so and offers nothing it cannot do. */
export function Account({ gate }: { gate?: boolean }) {
  const { repo, email, reload } = useStore()
  const [addr, setAddr] = useState('')
  const [sent, setSent] = useState(false)
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const run = (f: () => Promise<void>) => { setBusy(true); setError(null); f().catch(e => setError(message(e))).finally(() => setBusy(false)) }

  return (
    <main className="screen enter">
      {gate ? <header className="top"><span className="x">Sign-in</span></header> : <Top back="/settings" label="Sign-in" />}

      {!repo.capabilities.account && (<>
        <h1 className="h mt56">This record lives on this device.</h1>
        <p className="p mute mt16">No server is connected to this installation, so there is no account to sign in to. Nothing leaves the device.</p>
        <p className="p mute mt16">Clearing the browser's storage erases the record. Export it from Account to keep a copy.</p>
      </>)}

      {repo.capabilities.account && email && (<>
        <h1 className="h mt56" style={{ overflowWrap: 'anywhere' }}>{email}</h1>
        <p className="p mute mt16">The record is kept on the server and follows this address.</p>
        <div className="sp" />
        <button className="bar line center" disabled={busy} onClick={() => run(async () => { await repo.signOut(); await reload() })}>Sign out</button>
      </>)}

      {repo.capabilities.account && !email && !sent && (
        <form className="fill" onSubmit={e => { e.preventDefault(); run(async () => { await repo.requestCode(addr.trim()); setSent(true) }) }}>
          <h1 className="h mt56">Sign in with a code.</h1>
          <p className="p mute mt16">No password. A six-digit code is sent to your address.</p>
          <label className="field mt40"><span className="x mute">Email</span>
            <input type="email" required autoFocus autoComplete="email" inputMode="email" value={addr} onChange={e => setAddr(e.target.value)} /></label>
          {error && <p className="note err mt16" role="alert">{error}</p>}
          <div className="sp" />
          <button className="bar" disabled={busy || !addr.includes('@')}>{busy ? 'Sending' : 'Send the code'}<Glyph name="go" /></button>
        </form>
      )}

      {repo.capabilities.account && !email && sent && (
        <form className="fill" onSubmit={e => { e.preventDefault(); run(async () => { await repo.verifyCode(addr.trim(), code); await reload() }) }}>
          <h1 className="h mt56">Enter the code.</h1>
          <p className="p mute mt16" style={{ overflowWrap: 'anywhere' }}>Sent to {addr.trim()}.</p>
          <label className="field mt40 otp"><span className="x mute">Six digits</span>
            <input className="num" autoFocus inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} value={code} onChange={e => setCode(e.target.value.replace(/\D/g, ''))} /></label>
          {error && <p className="note err mt16" role="alert">{error}</p>}
          <div className="sp" />
          <div className="stack g8">
            <button className="bar" disabled={busy || code.length !== 6}>{busy ? 'Checking' : 'Sign in'}<Glyph name="go" /></button>
            <button type="button" className="link x" style={{ justifySelf: 'center' }} onClick={() => { setSent(false); setCode(''); setError(null) }}><u>Use another address</u></button>
          </div>
        </form>
      )}
    </main>
  )
}
