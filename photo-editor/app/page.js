'use client';
import { useEffect, useRef, useState } from 'react';
import { checkCutout } from '../lib/image.js';

const SIZE = 2000; // square output; the product fills 85% of it

function render(cutout, box, size) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, size, size);
  const scale = (size * 0.85) / Math.max(box.w, box.h);
  const w = box.w * scale, h = box.h * scale;
  ctx.imageSmoothingQuality = 'high';
  ctx.filter = 'brightness(1.04) contrast(1.08) saturate(1.08)'; // enhance
  ctx.drawImage(cutout, box.x, box.y, box.w, box.h, (size - w) / 2, (size - h) / 2, w, h);
  ctx.filter = 'none';
  return canvas;
}

function previewUrl(cutout, box) {
  const canvas = render(cutout, box, 600);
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
  const [result, setResult] = useState(null);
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

  async function subscribe() {
    setError('');
    const data = await fetch('/api/checkout', { method: 'POST' }).then((r) => r.json()).catch(() => ({}));
    if (data.url) window.location.href = data.url;
    else setError(data.error || 'Could not start checkout.');
  }

  async function onFile(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    setError(''); setResult(null); setBusy(true);
    setBefore(URL.createObjectURL(file));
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
      setResult({ ...report, id: crypto.randomUUID(), preview: report.box ? previewUrl(cutout, report.box) : '' });
      setStatus('');
    } catch (e) {
      console.error(e);
      setStatus('');
      setError('Could not process this photo. Try a JPG or PNG. You were not charged.');
    }
    setBusy(false);
  }

  async function download() {
    setError(''); setBusy(true);
    try {
      // Make the file first, bill second: a failed image is never charged.
      const canvas = render(cutoutRef.current, result.box, SIZE);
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
      setStatus('Downloaded. Images beyond 25 each month cost $0.10 (the estimate updates after a short delay).');
      setTimeout(refresh, 5000);
    } catch (e) {
      setError(e.message);
    }
    setBusy(false);
  }

  const active = me?.access === 'active';

  return (
    <main>
      <h1>AI Product Photo Editor</h1>
      <p className="muted">White-background product photos for online sellers. Preview free. $5/month includes 25 images. Extra images are $0.10 each. No pass, no charge.</p>

      <div className="card">
        {!me && <span>Loading…</span>}
        {me && !me.signedIn && <button onClick={subscribe}>Subscribe for $5/month</button>}
        {me?.access === 'waiting' && <span>Payment received. Waiting for Stripe to confirm…</span>}
        {me?.access === 'locked' && <><p>Your subscription is not active.</p><button onClick={subscribe}>Subscribe again</button></>}
        {active && (
          <span>✅ Subscription active ({me.email}){me.nextInvoice && <> · Next invoice estimate: <b>${me.nextInvoice}</b></>}</span>
        )}
      </div>

      <div className="card">
        <p><b>1. Upload a product photo</b></p>
        <input type="file" accept="image/jpeg,image/png,image/webp" onChange={onFile} disabled={busy} />
        {before && (
          <div className="row">
            <div><p>Before</p><img src={before} alt="Your original photo" /></div>
            <div><p>After</p>{result?.preview ? <img src={result.preview} alt="Edited preview" /> : <p className="muted">{busy ? 'Working…' : 'No result'}</p>}</div>
          </div>
        )}
        {result && (
          <>
            <ul>{result.checks.map((c) => <li key={c.label}>{c.ok ? '✅' : '❌'} {c.label}</li>)}</ul>
            <button onClick={download} disabled={busy || !active || !result.passed}>Download full size</button>
            {!active && <p className="muted">Subscribe to download.</p>}
            {!result.passed && <p className="muted">This photo did not pass, so it cannot be charged. Try a larger, clearer one.</p>}
          </>
        )}
        {status && <p className="muted">{status}</p>}
        {error && <p className="error">{error}</p>}
      </div>
    </main>
  );
}
