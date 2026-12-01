// SHA-256 synchrone (pur JS) — utilisé pour les empreintes des titres,
// des certificats et le chaînage du journal d'audit.

const K = [];
const H0 = [];
(function init() {
  let n = 2, count = 0;
  while (count < 64) {
    let prime = true;
    for (let i = 2; i * i <= n; i++) if (n % i === 0) { prime = false; break; }
    if (prime) {
      if (count < 8) H0[count] = (Math.pow(n, 1 / 2) % 1) * 4294967296 | 0;
      K[count] = (Math.pow(n, 1 / 3) % 1) * 4294967296 | 0;
      count++;
    }
    n++;
  }
})();

const rotr = (x, n) => (x >>> n) | (x << (32 - n));

export function sha256(str) {
  const msg = new TextEncoder().encode(String(str));
  const l = msg.length;
  const withPad = new Uint8Array((((l + 9 + 63) >> 6) << 6));
  withPad.set(msg);
  withPad[l] = 0x80;
  const bitLenHi = Math.floor((l * 8) / 4294967296);
  const bitLenLo = (l * 8) >>> 0;
  const dv = new DataView(withPad.buffer);
  dv.setUint32(withPad.length - 8, bitLenHi);
  dv.setUint32(withPad.length - 4, bitLenLo);

  const H = H0.slice();
  const w = new Array(64);
  for (let off = 0; off < withPad.length; off += 64) {
    for (let i = 0; i < 16; i++) w[i] = dv.getUint32(off + i * 4);
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
    }
    let [a, b, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const t1 = (h + S1 + ch + K[i] + w[i]) | 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const t2 = (S0 + maj) | 0;
      h = g; g = f; f = e; e = (d + t1) | 0;
      d = c; c = b; b = a; a = (t1 + t2) | 0;
    }
    H[0] = (H[0] + a) | 0; H[1] = (H[1] + b) | 0; H[2] = (H[2] + c) | 0; H[3] = (H[3] + d) | 0;
    H[4] = (H[4] + e) | 0; H[5] = (H[5] + f) | 0; H[6] = (H[6] + g) | 0; H[7] = (H[7] + h) | 0;
  }
  return H.map((x) => (x >>> 0).toString(16).padStart(8, "0")).join("");
}
