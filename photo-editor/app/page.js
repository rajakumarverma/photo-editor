'use client';
import { useEffect, useRef, useState } from 'react';
import { checkCutout } from '../lib/image.js';

const SIZE = 2000; // square output; the product fills 85% of it
const INCLUDED = 25;

function render(cutout, box, size, opts) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, size, size);
  const scale = (size * 0.85) / Math.max(box.w, box.h);
  const w = box.w * scale, h = box.h * scale;
  ctx.imageSmoothingQuality = 'high';
  if (opts.enhance) ctx.filter = 'brightness(1.04) contrast(1.08) saturate(1.08)';
  if (opts.shadow) {
    ctx.shadowColor = 'rgba(0,0,0,0.22)';
    ctx.shadowBlur = size * 0.03;
    ctx.shadowOffsetY = size * 0.014;
  }
  ctx.drawImage(cutout, box.x, box.y, box.w, box.h, (size - w) / 2, (size - h) / 2, w, h);
  ctx.filter = 'none';
  ctx.shadowColor = 'transparent';
  return canvas;
}

function previewUrl(cutout, box, opts) {
  const canvas = render(cutout, box, 600, opts);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.font = 'bold 72px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('PREVIEW', 300, 320);
  return canvas.toDataURL('image/jpeg', 0.8);
}

export default function Home() {
  const [me, setMe] = useState(null);
  const [before, setBefore] = useState('');
  const [fileName, setFileName] = useState('');
  const [result, setResult] = useState(null);
  const [preview, setPreview] = useState('');
  const [opts, setOpts] = useState({ enhance: true, shadow: true });
  const [split, setSplit] = useState(50);
  const [floorUsed, setFloorUsed] = useState(0);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const cutoutRef = useRef(null);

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

  async function subscribe() {
    setError('');
    const data = await fetch('/api/checkout', { method: 'POST' }).then((r) => r.json()).catch(() => ({}));
    if (data.url) window.location.href = data.url;
    else setError(data.error || 'Could not start checkout.');
  }

  async function onFile(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    setError(''); setResult(null); setPreview(''); setBusy(true);
    setBefore(URL.createObjectURL(file));
    setFileName(file.name);
    setStatus('Removing background. The first time takes longer while the AI model downloads.');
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
      setStatus('');
    } catch (e) {
      console.error(e);
      setStatus('');
      setError('Could not process this photo. Try a JPG or PNG. You were not charged.');
    }
    setBusy(false);
  }

  const used = Math.max(me?.used ?? 0, floorUsed);

  async function download() {
    setError(''); setBusy(true);
    try {
      // Make the file first, bill second: a failed image is never charged.
      const canvas = render(cutoutRef.current, result.box, SIZE, opts);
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
        ? `Downloaded. ${INCLUDED - used - 1} of ${INCLUDED} included photos left this month.`
        : 'Downloaded. This photo costs $0.10 (beyond the 25 included).');
      setTimeout(refresh, 5000);
    } catch (e) {
      setError(e.message);
    }
    setBusy(false);
  }

  const active = me?.access === 'active';
  const percent = Math.min(100, Math.round((used / INCLUDED) * 100));
  const initials = (me?.email || 'U').slice(0, 2).toUpperCase();

  return (
    <div className="shell">
      <header className="top">
        <div className="brand">
          <span className="logo">&#10022;</span>
          <div><b>Photo Editor</b><small>Product photos, ready to sell</small></div>
        </div>
        <div className="top-right">
          {active && <span className="pill">Subscription active</span>}
          {me?.signedIn && <span className="avatar" title={me.email}>{initials}</span>}
        </div>
      </header>

      <main>
        <h1>AI Product Photo Editor</h1>
        <p className="muted">White-background product photos for online sellers. Preview free. $5/month includes 25 images. Extra images are $0.10 each. No pass, no charge.</p>

        {!me && <div className="card"><span>Loading…</span></div>}
        {me && !me.signedIn && <div className="card cta"><div><b>Start with a $5 subscription</b><p className="muted">25 photos a month are included.</p></div><button onClick={subscribe}>Subscribe for $5/month</button></div>}
        {me?.access === 'waiting' && <div className="card"><span>Payment received. Waiting for Stripe to confirm…</span></div>}
        {me?.access === 'locked' && <div className="card cta"><div><b>Your subscription is not active.</b></div><button onClick={subscribe}>Subscribe again</button></div>}
        {active && me.nextInvoice && <div className="card slim">Next invoice estimate: <b>${me.nextInvoice}</b></div>}

        <label className={`drop ${busy ? 'is-busy' : ''}`}>
          <span className="drop-icon">&#8679;</span>
          <span className="drop-text"><b>{fileName || 'Upload a product photo'}</b><small>{fileName ? 'Click to replace the photo' : 'JPG, PNG or WebP'}</small></span>
          <input type="file" accept="image/jpeg,image/png,image/webp" onChange={onFile} disabled={busy} />
        </label>

        {status && <p className="muted note">{status}</p>}
        {error && <p className="error note">{error}</p>}

        {before && (
          <div className="grid">
            <section className="panel">
              <div className="panel-head"><b>Preview</b><small>Drag to compare</small></div>
              <div className="compare">
                <img className="layer" src={before} alt="Your original photo" />
                {preview ? (
                  <div className="layer after" style={{ clipPath: `inset(0 0 0 ${split}%)` }}>
                    <img src={preview} alt="Edited preview" />
                  </div>
                ) : <div className="layer wait">{busy ? 'Working…' : 'No result'}</div>}
                {preview && <><span className="tag t-before">Before</span><span className="tag t-after">After</span><div className="bar" style={{ left: `${split}%` }}><i>&#8596;</i></div></>}
              </div>
              {preview && <input className="range" type="range" min="0" max="100" value={split} onChange={(e) => setSplit(+e.target.value)} aria-label="Compare before and after" />}
            </section>

            <div className="side">
              {result && (
                <section className="panel">
                  <p className="cap">Quality checks</p>
                  <ul>{result.checks.map((c) => <li key={c.label}><span className={c.ok ? 'ok' : 'bad'}>{c.ok ? '✓' : '✕'}</span> {c.label}</li>)}</ul>
                </section>
              )}
              {result && (
                <section className="panel">
                  <p className="cap">Finishing</p>
                  <button type="button" className="tog" onClick={() => setOpts({ ...opts, enhance: !opts.enhance })}><span>Enhance colours</span><span className={`sw ${opts.enhance ? 'on' : ''}`}><i /></span></button>
                  <button type="button" className="tog" onClick={() => setOpts({ ...opts, shadow: !opts.shadow })}><span>Soft shadow</span><span className={`sw ${opts.shadow ? 'on' : ''}`}><i /></span></button>
                  <div className="tog static"><span>Background</span><span className="chip">Pure white</span></div>
                </section>
              )}
              {result && (
                <section className="panel strong">
                  <div className="meter-head"><b>This month</b><small>{used} of {INCLUDED} photos used</small></div>
                  <div className="meter"><div style={{ width: `${percent}%` }} /></div>
                  <p className="muted small">$5 a month includes 25 photos. After that, $0.10 each.</p>
                  <button className="primary" onClick={download} disabled={busy || !active || !result.passed}>Download full size</button>
                  {!active && <p className="muted small">Subscribe to download.</p>}
                  {!result.passed && <p className="muted small">This photo did not pass, so it cannot be charged. Try a larger, clearer one.</p>}
                </section>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
