import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import type { FlowProps } from './Lock'
import { fileToJpeg, toJpeg } from '../lib/media'
import { clock, dmy, dayKey } from '../lib/time'
import { haptic } from '../lib/haptics'
import { Glyph, Hold, message } from '../ui/parts'

type Cam = 'starting' | 'live' | 'denied' | 'none'

export function ProofFlow({ standard, slug, saving, error, finish }: FlowProps) {
  const nav = useNavigate()
  const video = useRef<HTMLVideoElement>(null)
  const stream = useRef<MediaStream | null>(null)
  const file = useRef<HTMLInputElement>(null)
  const [cam, setCam] = useState<Cam>('starting')
  const [facing, setFacing] = useState<'environment' | 'user'>('environment')
  const [shot, setShot] = useState<{ blob: Blob; url: string; at: Date } | null>(null)
  const [problem, setProblem] = useState<string | null>(null)
  const [now, setNow] = useState(new Date())

  const stop = () => { stream.current?.getTracks().forEach(t => t.stop()); stream.current = null }
  const start = useCallback(async (mode: 'environment' | 'user') => {
    stop()
    if (!navigator.mediaDevices?.getUserMedia) return setCam('none')
    setCam('starting')
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: mode, width: { ideal: 1920 } }, audio: false })
      stream.current = s
      if (video.current) { video.current.srcObject = s; await video.current.play().catch(() => {}) }
      setCam('live')
    } catch (e) {
      setCam(e instanceof DOMException && (e.name === 'NotFoundError' || e.name === 'OverconstrainedError') ? 'none' : 'denied')
    }
  }, [])

  useEffect(() => { void start(facing); return stop }, [start, facing])
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 1000); return () => clearInterval(t) }, [])
  useEffect(() => () => { if (shot) URL.revokeObjectURL(shot.url) }, [shot])

  const take = async () => {
    if (!video.current) return
    try {
      const blob = await toJpeg(video.current)
      haptic.tick()
      setShot({ blob, url: URL.createObjectURL(blob), at: new Date() }); stop()
    } catch (e) { setProblem(message(e)) }
  }
  const pick = async (f?: File) => {
    if (!f) return
    setProblem(null)
    try { const blob = await fileToJpeg(f); setShot({ blob, url: URL.createObjectURL(blob), at: new Date() }); stop() }
    catch (e) { setProblem(message(e)) }
  }
  const retake = () => { setShot(null); void start(facing) }
  const stamp = shot?.at ?? now
  const off = cam === 'denied' || cam === 'none'

  return (
    <main className="cam">
      <div className="cam-view">
        <video ref={video} playsInline muted className={cam === 'live' && !shot ? 'on' : ''} style={facing === 'user' ? { transform: 'scaleX(-1)' } : undefined} />
        {shot && <img src={shot.url} alt="Captured proof" />}
        {!shot && off && (
          <div className="cam-off">
            <span className="x">{cam === 'denied' ? 'Camera access is off' : 'No camera found'}</span>
            <p className="p">{cam === 'denied'
              ? 'Allow the camera for this site in your browser settings, or attach a photo taken now.'
              : 'This device offers no camera to the browser. Attach a photo instead.'}</p>
          </div>
        )}
        <i className="crop tl" /><i className="crop tr" /><i className="crop bl" /><i className="crop br" />
        <div className="cam-slug">
          <button className="tap x" onClick={() => nav('/')} aria-label="Cancel"><Glyph name="close" /></button>
          <span className="x">Proof — {standard.title}</span>
          <span className="m" aria-live="off">{dmy(dayKey(stamp))}<br />{clock(stamp, true)}</span>
        </div>
      </div>

      <div className="cam-sheet">
        <span className="x mute">{slug}</span>
        <h1 className="h">{shot ? 'Lock this as proof?' : standard.title}</h1>
        {(problem || error) && <p className="note err" role="alert">{problem ?? error}</p>}
        <input ref={file} type="file" accept="image/*" capture="environment" hidden onChange={e => { void pick(e.target.files?.[0]); e.target.value = '' }} />
        {shot ? (
          <div className="stack g8">
            <Hold key={String(error)} label={saving ? 'Locking' : 'Hold to lock'} disabled={saving} onDone={() => finish({}, shot.blob)} />
            <button className="link x" onClick={retake} disabled={saving} style={{ justifySelf: 'center' }}><u>Retake</u></button>
          </div>
        ) : (
          <div className="cam-ctl">
            <button className="sq" onClick={() => file.current?.click()} aria-label="Attach a photo"><Glyph name="image" /></button>
            {off
              ? <button className="bar center" onClick={() => file.current?.click()}>Attach a photo</button>
              : <button className="bar center" onClick={take} disabled={cam !== 'live'}>{cam === 'live' ? 'Capture' : 'Starting camera'}</button>}
            <button className="sq" onClick={() => setFacing(f => (f === 'user' ? 'environment' : 'user'))} disabled={off} aria-label="Switch camera"><Glyph name="flip" /></button>
          </div>
        )}
      </div>
    </main>
  )
}
