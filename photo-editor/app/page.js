'use client';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { checkCutout } from '../lib/image.js';
import { BACKDROPS, renderStudio } from '../lib/studio.js';
import { drawExamples } from '../lib/sample.js';

const SIZE = 2000; // square output
const INCLUDED = 25;

function previewUrl(cutout, box, opts) {
  const canvas = renderStudio(cutout, box, 700, opts);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = 'rgba(0,0,0,0.16)';
  ctx.font = 'bold 84px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('PREVIEW', 350, 380);
  return canvas.toDataURL('image/jpeg', 0.85);
}

const Tick = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="12" r="9" /><path d="m8.5 12.5 2.5 2.5 4.5-5" /></svg>
);
const Upload = () => (
  <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M7 18a4 4 0 0 1-.5-7.97A6 6 0 0 1 18 9a4.5 4.5 0 0 1-.5 9H7z" /><path d="M12 12v6M9.5 14.5 12 12l2.5 2.5" /></svg>
);

function DropZone({ onFile, busy }) {
  const [over, setOver] = useState(false);
  return (
    <label
      className={`drop ${over ? 'over' : ''}`}
      onDragOver={(e) => { e.preventDefault(); setOver(true); }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => { e.preventDefault(); setOver(false); onFile(e.dataTransfer.files?.[0]); }}
    >
      <span className="ic"><Upload /></span>
      <b>Drop your product photo here</b>
      <small>or <u>browse your files</u> &middot; JPG, PNG or WebP</small>
      <input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ''; }} />
    </label>
  );
}

export default function Home() {
  const [me, setMe] = useState(null);
  const [before, setBefore] = useState('');
  const [result, setResult] = useState(null);
  const [preview, setPreview] = useState('');
  const [opts, setOpts] = useState({ enhance: true, shadow: true, bg: 'white' });
  const [floorUsed, setFloorUsed] = useState(0);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [aiStyle, setAiStyle] = useState('marble');
  const [aiBusy, setAiBusy] = useState(false);
  const cutoutRef = useRef(null);
  const frameRef = useRef(null);
  const cardRef = useRef(null);
  const ex1 = useRef(null);
  const ex2 = useRef(null);

  async function refresh() {
    const data = await fetch('/api/me').then((r) => r.json()).catch(() => ({ signedIn: false }));
    setMe(data);
    return data;
  }

  useEffect(() => { refresh(); }, []);

  // After payment, check again until the webhook switches access on.
  useEffect(() => {
    if (me?.access !== 'waiting') return;
    const timer = setTimeout(refresh, 3000);
    return () => clearTimeout(timer);
  }, [me]);

  // Redraw the preview when the photo or a finishing option changes.
  useEffect(() => {
    if (result?.box && cutoutRef.current) setPreview(previewUrl(cutoutRef.current, result.box, opts));
  }, [result, opts]);

  // The Finishing panel is as tall as the pictures.
  useLayoutEffect(() => {
    const frame = frameRef.current, card = cardRef.current;
    if (!frame || !card) return;
    const sync = () => { if (frame.offsetHeight) card.style.height = frame.offsetHeight + 'px'; };
    sync();
    window.addEventListener('resize', sync);
    return () => window.removeEventListener('resize', sync);
  });

  const active = me?.access === 'active';
  const waiting = me?.access === 'waiting';
  const view = !me ? 'loading' : before ? 'edit' : active ? 'empty' : 'land';

  // Small example on the first screen.
  useEffect(() => {
    if (view === 'land' && ex1.current && ex2.current) drawExamples(ex1.current, ex2.current);
  }, [view]);

  async function subscribe() {
    setError('');
    const data = await fetch('/api/checkout', { method: 'POST' }).then((r) => r.json()).catch(() => ({}));
    if (data.url) window.location.href = data.url;
    else setError(data.error || 'Could not start checkout.');
  }

  async function onFile(file) {
    if (!file) return;
    setError(''); setStatus(''); setResult(null); setPreview(''); setBusy(true);
    setBefore(URL.createObjectURL(file));
    try {
      const { removeBackground } = await import('@imgly/background-removal');
      const cutout = await createImageBitmap(await removeBackground(file));
      const canvas = document.createElement('canvas');
      canvas.width = cutout.width; canvas.height = cutout.height;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(cutout, 0, 0);
      const report = checkCutout(ctx.getImageData(0, 0, cutout.width, cutout.height).data, cutout.width, cutout.height);
      cutoutRef.current = cutout;
      setResult({ ...report, id: crypto.randomUUID() });
    } catch (e) {
      console.error(e);
      setError('Could not process this photo. Try a JPG or PNG. You were not charged.');
    }
    setBusy(false);
  }

  async function aiBackdrop() {
    setError(''); setAiBusy(true);
    try {
      const res = await fetch('/api/ai-backdrop', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ style: aiStyle }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'The AI could not make a backdrop.');
      const img = new Image();
      await new Promise((resolve, reject) => { img.onload = resolve; img.onerror = () => reject(new Error('Could not load the AI picture.')); img.src = data.image; });
      setOpts((o) => ({ ...o, bg: 'ai', ai: img }));
    } catch (e) {
      setError(e.message);
    }
    setAiBusy(false);
  }

  const used = Math.max(me?.used ?? 0, floorUsed);

  async function download() {
    setError(''); setBusy(true);
    try {
      // Make the file first, bill second: a failed image is never charged.
      const canvas = renderStudio(cutoutRef.current, result.box, SIZE, opts);
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.95));
      if (!blob) throw new Error('Could not create the file.');
      const res = await fetch('/api/bill', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ imageId: result.id }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = 'product-photo.jpg';
      link.click();
      setFloorUsed(used + 1);
      setStatus(used + 1 <= INCLUDED
        ? `Downloaded. ${INCLUDED - used - 1} included photos left this month.`
        : 'Downloaded. This extra photo costs $0.10.');
      setTimeout(refresh, 5000);
    } catch (e) {
      setError(e.message);
    }
    setBusy(false);
  }

  const percent = Math.min(100, Math.round((used / INCLUDED) * 100));
  const initials = (me?.email || 'U').slice(0, 2).toUpperCase();
  const passedCount = result ? result.checks.filter((c) => c.ok).length : 0;

  return (
    <>
      <header className="nav">
        <div className="brand"><span className="dot" />Photo Editor</div>
        {active && (
          <div className="status">
            <span>Subscription active &middot; <b>{Math.max(0, INCLUDED - used)}</b> of {INCLUDED} photos left</span>
            <span className="avatar" title={me.email}>{initials}</span>
          </div>
        )}
      </header>

      {view === 'land' && (
        <section className="view v-land">
          <div className="col">
            <p className="eyebrow">FOR ONLINE SELLERS</p>
            <h1 className="serif">Studio-quality product photos, in seconds.</h1>
            <p className="lead">Upload a photo and get it back as a studio shot: soft lighting, a clean backdrop and a natural shadow. Ready for your shop.</p>
            <DropZone onFile={onFile} busy={busy} />
            <p className="hint">See your result before you subscribe. Pay only to download.</p>
            {error && <p className="error">{error}</p>}
          </div>
          <div className="card">
            <div className="ex">
              <div><canvas ref={ex1} width="300" height="300" /><span>Original</span></div>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#A29C8E" strokeWidth="2" strokeLinecap="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
              <div><canvas ref={ex2} width="300" height="300" /><span className="g">Studio result</span></div>
            </div>
            <p className="cap">MONTHLY PLAN</p>
            <p className="price"><b className="serif">$5</b><span> per month</span></p>
            <div className="ft"><Tick />25 full-size photos every month</div>
            <div className="ft"><Tick />Extra photos at $0.10 each</div>
            <div className="ft"><Tick />Studio backdrop and enhanced colours</div>
            <div style={{ marginTop: 'auto' }}>
              <button className="btn-green" onClick={subscribe} disabled={waiting}>
                {waiting ? 'Payment received. Confirming…' : me?.access === 'locked' ? 'Subscribe again for $5/month' : 'Subscribe for $5/month'}
              </button>
              <p className="secure">Secure card payment by Stripe</p>
            </div>
          </div>
        </section>
      )}

      {view === 'empty' && (
        <section className="view v-empty">
          <div className="col">
            <h1 className="serif">Studio-quality product photos, in seconds.</h1>
            <DropZone onFile={onFile} busy={busy} />
            {error && <p className="error">{error}</p>}
          </div>
          <div className="card steps">
            <p className="cap" style={{ marginBottom: 12 }}>HOW IT WORKS</p>
            <div className="s"><span className="n">1</span><div><b>Upload</b><small>Any product photo</small></div></div>
            <div className="s"><span className="n">2</span><div><b>Review</b><small>Studio backdrop and shadow</small></div></div>
            <div className="s"><span className="n">3</span><div><b>Download</b><small>Full size, ready to sell</small></div></div>
          </div>
        </section>
      )}

      {view === 'edit' && (
        <section className="view v-edit">
          <div className="col">
            <div className="pair">
              <div className="pane">
                <div className="pcap"><i>01</i><b>Original</b><em /><label>Replace<input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ''; }} /></label></div>
                <div className="frame" ref={frameRef}><img className="o" src={before} alt="Your original photo" /></div>
              </div>
              <div className="pane">
                <div className="pcap"><i>02</i><b>Studio result</b><em /></div>
                <div className="frame">
                  {preview && <img className="r" src={preview} alt="Studio result preview" />}
                  {!preview && <div className="wait">{busy ? 'Removing the background. The first time takes longer while the AI model downloads.' : error || 'No result'}</div>}
                </div>
              </div>
            </div>
          </div>

          <div className="card" ref={cardRef}>
            <p className="cap" style={{ marginBottom: 14 }}>FINISHING</p>
            <button type="button" className={`opt ${opts.enhance ? 'on' : ''}`} onClick={() => setOpts({ ...opts, enhance: !opts.enhance })}><span>Enhance colours</span><span className="sw" /></button>
            <button type="button" className={`opt ${opts.shadow ? 'on' : ''}`} onClick={() => setOpts({ ...opts, shadow: !opts.shadow })}><span>Soft shadow</span><span className="sw" /></button>
            <p className="cap sec" style={{ marginBottom: 10 }}>STUDIO BACKDROP</p>
            <div className="sws">
              {Object.entries(BACKDROPS).map(([key, b]) => (
                <button key={key} type="button" title={b.name} aria-label={b.name} className={`swb ${opts.bg === key ? 'on' : ''}`} style={{ background: `linear-gradient(${b.top}, ${b.bottom})` }} onClick={() => setOpts({ ...opts, bg: key })} />
              ))}
            </div>
            {active && (
              <div className="ai">
                <select value={aiStyle} onChange={(e) => setAiStyle(e.target.value)} disabled={aiBusy} aria-label="AI backdrop style">
                  <option value="marble">Marble counter</option>
                  <option value="wood">Wood table</option>
                  <option value="studio">Soft studio</option>
                  <option value="garden">Sunny garden</option>
                </select>
                <button type="button" className={opts.bg === 'ai' ? 'on' : ''} onClick={aiBackdrop} disabled={aiBusy || !result}>{aiBusy ? 'Making…' : '✨ AI backdrop'}</button>
              </div>
            )}
            {result && (
              <>
                <p className={`okline sec ${result.passed ? '' : 'bad'}`}>{result.passed && <Tick />}<span>{passedCount} of {result.checks.length} quality checks passed</span></p>
                {!result.passed && <p className="note">Try a larger, clearer photo. A photo that does not pass cannot be charged.</p>}
              </>
            )}
            <div style={{ marginTop: 'auto' }}>
              <div className="hr" />
              {active && (
                <>
                  <div className="meter"><div style={{ width: `${percent}%` }} /></div>
                  <p className="small" style={{ marginBottom: 14 }}>{Math.min(used, INCLUDED)} of {INCLUDED} included photos used</p>
                </>
              )}
              <button className="btn-green" onClick={active ? download : subscribe} disabled={busy || waiting || (active && !result?.passed)}>
                {active ? 'Download full size' : waiting ? 'Confirming payment…' : 'Subscribe to download'}
              </button>
              {error && result && <p className="error">{error}</p>}
              {status && <p className="note">{status}</p>}
            </div>
          </div>
        </section>
      )}
    </>
  );
}
