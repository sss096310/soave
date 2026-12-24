// The lookbook: one photo per screen, paged downwards by the browser's own scrolling.
// [file, focal point across the frame in %, wide]
const LOOK = [['6254', 55], ['4182', 58], ['2775', 45], ['2066', 70, 1], ['8372', 55], ['6251', 50], ['5577', 50], ['6232', 62, 1], ['3801', 55], ['6274', 52], ['0724', 50], ['5589', 68, 1], ['8356', 50], ['6252', 52], ['6246', 62, 1], ['6283', 62], ['6259', 51], ['5562', 68], ['0722', 45], ['6253', 53]];
const ORDER = LOOK.map(l => l[0]), N = ORDER.length, $ = id => document.getElementById(id), full = id => `full/Alicia_${id}.jpg`;
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, wall = $('wall'), root = document.body.classList;
const pages = LOOK.map(([id, x, wide], n) => {
  const f = document.createElement('figure'), img = new Image(); if (wide) f.className = 'wide';
  img.alt = `Photo ${n + 1} of ${N}`; img.decoding = 'async'; img.draggable = false; if (n > 1) img.loading = 'lazy'; img.style.objectPosition = x + '% 50%';
  img.src = `img/${id}.jpg`; f.append(img); wall.append(f); return f;
});
let cur = -1, tick = 0;
function mark() {
  tick = 0; const b = Math.min(N - 1, Math.max(0, Math.round(wall.scrollTop / wall.clientHeight)));
  root.toggle('light', !!LOOK[b][2] === innerWidth > innerHeight); // white type over a full-bleed photo, black on the page
  if (b === cur) return; cur = b; const id = ORDER[b];
  $('count').textContent = `${b + 1}/${N}`; $('save').href = full(id); $('save').download = `Alicia_${id}.jpg`;
}
const go = n => wall.scrollTo({ top: Math.min(N - 1, Math.max(0, n)) * wall.clientHeight, behavior: calm ? 'auto' : 'smooth' });
wall.addEventListener('scroll', () => { tick ||= requestAnimationFrame(mark); }, { passive: true });
addEventListener('resize', mark);
addEventListener('keydown', e => { if (!root.contains('done')) return; const d = { ArrowDown: 1, PageDown: 1, ArrowRight: 1, ArrowUp: -1, PageUp: -1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); go(cur + d); } });
mark();
// called by gift.js: the first photo lies ready under the paper
export const reveal = () => root.add('open');
export const scatter = () => {};

// Download all: the full files, packed in the browser into one zip without recompression.
const TABLE = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n; });
const crc = b => { let c = ~0; for (let i = 0; i < b.length; i++) c = TABLE[(c ^ b[i]) & 255] ^ (c >>> 8); return ~c >>> 0; };
const all = $('all');
all.onclick = async () => {
  if (all.disabled) return; all.disabled = true;
  try {
    const parts = [], central = []; let at = 0;
    for (const [n, i] of ORDER.entries()) {
      all.textContent = `Packing ${n + 1} of ${N}`;
      const r = await fetch(full(i)); if (!r.ok) throw new Error(r.status);
      const data = new Uint8Array(await r.arrayBuffer()), name = new TextEncoder().encode(`Alicia_${i}.jpg`);
      const h = new DataView(new ArrayBuffer(30)), c = new DataView(new ArrayBuffer(46)), sum = crc(data);
      h.setUint32(0, 0x04034b50, true); c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true);
      for (const [v, o] of [[h, 4], [c, 6]]) { v.setUint16(o, 20, true); v.setUint16(o + 8, 0x5d99, true); v.setUint32(o + 10, sum, true); v.setUint32(o + 14, data.length, true); v.setUint32(o + 18, data.length, true); v.setUint16(o + 22, name.length, true); }
      c.setUint32(42, at, true); parts.push(h, name, new Blob([data])); central.push(c, name); at += 30 + name.length + data.length;
    }
    const size = central.reduce((s, p) => s + p.byteLength, 0), e = new DataView(new ArrayBuffer(22));
    e.setUint32(0, 0x06054b50, true); e.setUint16(8, N, true); e.setUint16(10, N, true); e.setUint32(12, size, true); e.setUint32(16, at, true);
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([...parts, ...central, e], { type: 'application/zip' })); a.download = 'Merry_Christmas_Alicia.zip';
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 120000);
    all.textContent = 'Download all';
  } catch { all.textContent = 'Try again'; }
  all.disabled = false;
};
