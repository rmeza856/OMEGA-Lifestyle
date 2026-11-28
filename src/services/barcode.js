// Finds a product barcode (EAN-13, EAN-8, UPC-A, UPC-E) in a photo, on the phone. Free and instant: no AI and
// no scan used. The reader library (@zxing/library) downloads only the first time someone scans a label.
let reader = null;
async function getReader() {
  if (reader) return reader;
  const Z = await import('@zxing/library');
  const r = new Z.MultiFormatReader(), hints = new Map();
  hints.set(Z.DecodeHintType.POSSIBLE_FORMATS, [Z.BarcodeFormat.EAN_13, Z.BarcodeFormat.EAN_8, Z.BarcodeFormat.UPC_A, Z.BarcodeFormat.UPC_E]);
  hints.set(Z.DecodeHintType.TRY_HARDER, true);
  r.setHints(hints);
  reader = { r, Z };
  return reader;
}
function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = e => { URL.revokeObjectURL(url); reject(e); };
    img.src = url;
  });
}
// Tries a couple of sizes and both orientations (barcodes are often photographed sideways).
export async function findBarcode(file) {
  try {
    const { r, Z } = await getReader(), img = await loadImage(file);
    for (const max of [1400, 900]) {
      for (const turn of [false, true]) {
        const s = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
        const w = Math.round(img.naturalWidth * s), h = Math.round(img.naturalHeight * s);
        const c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true });
        if (turn) { c.width = h; c.height = w; x.translate(h, 0); x.rotate(Math.PI / 2); } else { c.width = w; c.height = h; }
        x.drawImage(img, 0, 0, w, h);
        try {
          const res = r.decodeWithState(new Z.BinaryBitmap(new Z.HybridBinarizer(new Z.HTMLCanvasElementLuminanceSource(c))));
          const code = res && res.getText();
          if (code && /^\d{8,14}$/.test(code)) return code;
        } catch { /* nothing found at this size or angle */ }
      }
    }
  } catch (e) { console.warn('barcode', e); }
  return null;
}
