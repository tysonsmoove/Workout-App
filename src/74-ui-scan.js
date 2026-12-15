/* ---------- Photos: the machine photo and the chat photo ---------- */
// Version 43: the barcode reader, label reading and meal estimates went with food. What is left turns a photo into something
// a canvas can draw or Claude can read, and the file button that picks one. Photos are used in memory only.

/* --- photos --- */
function loadImage(file) { // a photo as something a canvas can draw
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); res(img); };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('image')); };
    img.src = url;
  });
}
// The photo on a canvas, no longer than `longSide`, optionally turned 90°. `part` (0 to 1) keeps only that share of
// the photo around its middle, for a closer look at a small barcode in a big photo.
function drawTo(img, longSide, quarterTurn, part) {
  const W = img.naturalWidth || img.width, H = img.naturalHeight || img.height, f = part || 1, w0 = W * f, h0 = H * f, k = Math.min(1, longSide / Math.max(w0, h0));
  const w = Math.max(1, Math.round(w0 * k)), h = Math.max(1, Math.round(h0 * k)), c = document.createElement('canvas');
  c.width = quarterTurn ? h : w; c.height = quarterTurn ? w : h;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
  if (quarterTurn) { g.translate(c.width / 2, c.height / 2); g.rotate(Math.PI / 2); g.translate(-w / 2, -h / 2); }
  g.drawImage(img, (W - w0) / 2, (H - h0) / 2, w0, h0, 0, 0, w, h);
  return c;
}
const toJpeg = (canvas, q) => new Promise(res => canvas.toBlob(b => res(b), 'image/jpeg', q));
// A photo for Claude: about 1600 px on the long side, and smaller still if this view asks for smaller files.
async function shrinkPhoto(file) {
  const img = await loadImage(file), max = caps.images && caps.images.maxInputBytes > 0 ? caps.images.maxInputBytes : Infinity; let blob = null;
  for (const t of [[1600, 0.85], [1600, 0.7], [1200, 0.7], [900, 0.6]]) { blob = await toJpeg(drawTo(img, t[0], false, 1), t[1]); if (blob && blob.size <= max) return blob; }
  return blob;
}
// A button that opens the camera or the photo library. The file input covers the button, so the tap lands on the
// input itself, which is the one way that opens the picker on every iPhone.
const fileButton = (kind, label, camera, cls, id) => '<label class="filebtn ' + (cls || 'small') + '">' + label + '<input type="file" id="' + (id || kind + 'File') + '" data-file="' + kind + '" accept="image/*"' + (camera ? ' capture="environment"' : '') + ' aria-label="' + esc(label.replace(/<[^>]*>/g, '').trim()) + '"></label>'; // the label may carry an icon: the name read aloud is its text only
const FILES = {}; // data-file="kind" on a file input routes the chosen photo here
document.addEventListener('change', e => {
  const el = e.target; if (!el || el.type !== 'file' || !el.dataset || !FILES[el.dataset.file]) return;
  const f = el.files && el.files[0]; el.value = ''; // the same photo can be picked again
  if (f) FILES[el.dataset.file](f);
});
