// Draws the studio look: soft backdrop, floor shadow and the product on top.
export const BACKDROPS = {
  white: { name: 'Studio white', top: '#ffffff', bottom: '#ecebe8' },
  warm: { name: 'Warm sand', top: '#f8f1e6', bottom: '#e6d6bd' },
  grey: { name: 'Soft grey', top: '#eef0f2', bottom: '#c9ced5' },
  sage: { name: 'Sage', top: '#eef3ee', bottom: '#c5d5c8' },
};

export function drawBackdrop(ctx, size, key, ai) {
  if (key === 'ai' && ai) {
    const side = Math.min(ai.width, ai.height);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(ai, (ai.width - side) / 2, (ai.height - side) / 2, side, side, 0, 0, size, size);
    return;
  }
  const c = BACKDROPS[key] || BACKDROPS.white;
  const grad = ctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, c.top);
  grad.addColorStop(0.62, c.top);
  grad.addColorStop(1, c.bottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const glow = ctx.createRadialGradient(size * 0.5, size * 0.4, size * 0.05, size * 0.5, size * 0.4, size * 0.75);
  glow.addColorStop(0, 'rgba(255,255,255,0.55)');
  glow.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, size, size);
}

export function renderStudio(cutout, box, size, opts) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  drawBackdrop(ctx, size, opts.bg, opts.ai);
  const scale = (size * 0.74) / Math.max(box.w, box.h);
  const w = box.w * scale, h = box.h * scale;
  const x = (size - w) / 2, y = (size - h) / 2 - size * 0.02;
  ctx.imageSmoothingQuality = 'high';
  if (opts.shadow) {
    ctx.save();
    ctx.translate(size / 2, y + h);
    ctx.scale(1, 0.12);
    const floor = ctx.createRadialGradient(0, 0, 0, 0, 0, w * 0.55);
    floor.addColorStop(0, 'rgba(0,0,0,0.32)');
    floor.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = floor;
    ctx.beginPath();
    ctx.arc(0, 0, w * 0.55, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.shadowColor = 'rgba(0,0,0,0.18)';
    ctx.shadowBlur = size * 0.03;
    ctx.shadowOffsetY = size * 0.012;
  }
  if (opts.enhance) ctx.filter = 'brightness(1.04) contrast(1.08) saturate(1.08)';
  ctx.drawImage(cutout, box.x, box.y, box.w, box.h, x, y, w, h);
  ctx.filter = 'none';
  ctx.shadowColor = 'transparent';
  return canvas;
}
