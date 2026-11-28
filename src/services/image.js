// Shrinks a photo before it leaves the phone: ~1,000 px for the AI (larger for menus and recipes, which are
// mostly small text), 96 px for the food list thumbnail.
export async function prepImage(file, max = 1024) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
    await img.decode();
    const big = draw(img, max, 0.82);
    const thumb = draw(img, 96, 0.7, true);
    return { dataUrl: big, base64: big.split(',')[1], mediaType: 'image/jpeg', thumb };
  } finally { URL.revokeObjectURL(url); }
}
function draw(img, max, q, square = false) {
  const w = img.naturalWidth, h = img.naturalHeight;
  const c = document.createElement('canvas'), x = c.getContext('2d');
  if (square) {
    const s = Math.min(w, h); c.width = c.height = max;
    x.drawImage(img, (w - s) / 2, (h - s) / 2, s, s, 0, 0, max, max);
  } else {
    const k = Math.min(1, max / Math.max(w, h));
    c.width = Math.round(w * k); c.height = Math.round(h * k);
    x.drawImage(img, 0, 0, c.width, c.height);
  }
  return c.toDataURL('image/jpeg', q);
}
