// A drawn sweater, used only for the small Original / Studio example on the first screen.
import { renderStudio } from './studio.js';

function sweater() {
  const c = document.createElement('canvas');
  c.width = 720; c.height = 600;
  const g = c.getContext('2d');
  const base = '#2c3a58';
  const mir = (pts) => pts.map((p) => [720 - p[0], p[1]]);
  const poly = (pts, col) => { g.fillStyle = col; g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); g.fill(); };
  g.lineJoin = 'round';
  const sl = [[262, 146], [150, 262], [112, 352], [168, 386], [216, 300], [262, 262]];
  poly(sl, base); poly(mir(sl), base);
  g.fillStyle = base; g.beginPath(); g.moveTo(262, 146); g.quadraticCurveTo(360, 120, 458, 146); g.lineTo(470, 452); g.quadraticCurveTo(470, 470, 452, 470); g.lineTo(268, 470); g.quadraticCurveTo(250, 470, 250, 452); g.closePath(); g.fill();
  const cf = [[112, 352], [168, 386], [154, 414], [96, 380]];
  poly(cf, '#222e48'); poly(mir(cf), '#222e48');
  g.fillStyle = '#222e48'; g.beginPath(); g.moveTo(250, 438); g.lineTo(470, 438); g.lineTo(470, 452); g.quadraticCurveTo(470, 474, 448, 474); g.lineTo(272, 474); g.quadraticCurveTo(250, 474, 250, 452); g.closePath(); g.fill();
  g.beginPath(); g.ellipse(360, 146, 62, 26, 0, 0, 7); g.fill();
  g.fillStyle = '#161f33'; g.beginPath(); g.ellipse(360, 152, 44, 16, 0, 0, 7); g.fill();
  g.globalCompositeOperation = 'source-atop';
  const lg = g.createLinearGradient(100, 0, 620, 0);
  lg.addColorStop(0, 'rgba(255,255,255,.10)'); lg.addColorStop(0.45, 'rgba(255,255,255,.04)'); lg.addColorStop(1, 'rgba(0,0,0,.22)');
  g.fillStyle = lg; g.fillRect(0, 0, 720, 600);
  g.strokeStyle = 'rgba(255,255,255,.045)'; g.lineWidth = 1.2;
  for (let x = 90; x < 640; x += 4) { g.beginPath(); g.moveTo(x, 100); g.lineTo(x, 490); g.stroke(); }
  g.filter = 'blur(7px)'; g.strokeStyle = 'rgba(0,0,0,.20)'; g.lineWidth = 12; g.lineCap = 'round';
  [[[300, 200], [290, 300], [300, 420]], [[430, 190], [440, 300], [428, 410]], [[200, 300], [170, 330], [150, 350]]].forEach((l) => { g.beginPath(); g.moveTo(l[0][0], l[0][1]); g.quadraticCurveTo(l[1][0], l[1][1], l[2][0], l[2][1]); g.stroke(); });
  g.filter = 'none';
  return c;
}

export function drawExamples(before, after) {
  const garment = sweater();
  const size = before.width;
  const g = before.getContext('2d');
  const bg = g.createLinearGradient(0, 0, 0, size);
  bg.addColorStop(0, '#d9d2c4'); bg.addColorStop(1, '#c4bba9');
  g.fillStyle = bg; g.fillRect(0, 0, size, size);
  g.fillStyle = '#6f4d33'; g.fillRect(0, size * 0.84, size, size * 0.16);
  const gw = size * 0.86, gh = (gw * 600) / 720;
  g.save(); g.translate(size / 2, size * 0.46); g.rotate(-0.07);
  g.shadowColor = 'rgba(0,0,0,.35)'; g.shadowBlur = size * 0.04; g.shadowOffsetY = size * 0.02;
  g.drawImage(garment, -gw / 2, -gh / 2, gw, gh); g.restore();
  const out = renderStudio(garment, { x: 96, y: 120, w: 530, h: 360 }, size, { enhance: true, shadow: true, bg: 'white' });
  after.getContext('2d').drawImage(out, 0, 0);
}
