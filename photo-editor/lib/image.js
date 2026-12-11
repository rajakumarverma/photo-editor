// Finds the product in a cut-out (RGBA pixels) and decides if it is good enough to sell.
export function checkCutout(pixels, width, height) {
  let minX = width, minY = height, maxX = -1, maxY = -1, solid = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (pixels[(y * width + x) * 4 + 3] > 128) {
        solid++;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  const coverage = solid / (width * height);
  const box = maxX < 0 ? null : { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 };
  const checks = [
    { label: 'Product found and background removed', ok: coverage > 0.02 && coverage < 0.95 },
    { label: 'Product is at least 500 px (stays sharp)', ok: !!box && Math.max(box.w, box.h) >= 500 },
  ];
  return { box, checks, passed: checks.every((c) => c.ok) };
}
