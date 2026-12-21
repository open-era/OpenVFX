// Shapes for `earth.rake-salt-waves`: the ground relief of loose salt pushed into corrugated ridges ahead
// of a row of rake teeth (with the carved track left behind), and the solid low-poly rake model that drives it.
import { defineShape } from '../core/define.ts';

type V3 = [number, number, number];

/** The rake head, nine forward-raked teeth and a leaning handle as one closed low-poly solid (right, away, up). */
function rakeModel(): { positions: number[]; indices: number[] } {
  const positions: number[] = [];
  const indices: number[] = [];
  // A triangle wound so its normal points away from `inside`.
  const tri = (a: V3, b: V3, c: V3, inside: V3): void => {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const mx = (a[0] + b[0] + c[0]) / 3 - inside[0];
    const my = (a[1] + b[1] + c[1]) / 3 - inside[1];
    const mz = (a[2] + b[2] + c[2]) / 3 - inside[2];
    const p = positions.length / 3;
    positions.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    if (nx * mx + ny * my + nz * mz >= 0) indices.push(p, p + 1, p + 2);
    else indices.push(p, p + 2, p + 1);
  };
  const quad = (a: V3, b: V3, c: V3, d: V3, inside: V3): void => {
    tri(a, b, c, inside);
    tri(a, c, d, inside);
  };
  const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): void => {
    const mid: V3 = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2];
    quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], mid);
    quad([x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], mid);
    quad([x0, y0, z0], [x0, y1, z0], [x0, y1, z1], [x0, y0, z1], mid);
    quad([x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1], mid);
    quad([x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], mid);
    quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], mid);
  };

  // Head bar across the row of teeth.
  box(-0.09, 0.09, -0.83, 0.83, 0.30, 0.54);

  // Nine teeth hanging from the bar, tips on the ground and raked forward (+x) to dig into the salt.
  const teeth = 9;
  const tipX = 0.085, topX = -0.01, zt = 0.33, zb = 0.004, t = 0.034, b = 0.015;
  for (let i = 0; i < teeth; i += 1) {
    const y = -0.72 + i * 0.18;
    const mid: V3 = [(topX + tipX) / 2, y, (zt + zb) / 2];
    const t00: V3 = [topX - t, y - t, zt], t10: V3 = [topX + t, y - t, zt];
    const t11: V3 = [topX + t, y + t, zt], t01: V3 = [topX - t, y + t, zt];
    const b00: V3 = [tipX - b, y - b, zb], b10: V3 = [tipX + b, y - b, zb];
    const b11: V3 = [tipX + b, y + b, zb], b01: V3 = [tipX - b, y + b, zb];
    quad(t00, t10, b10, b00, mid);
    quad(t01, t11, b11, b01, mid);
    quad(t00, t01, b01, b00, mid);
    quad(t10, t11, b11, b10, mid);
    quad(b00, b10, b11, b01, mid);
    quad(t00, t10, t11, t01, mid);
  }

  // Leaning handle: a six-sided shaft from the middle of the bar up and back.
  const hb: V3 = [-0.02, 0, 0.44];
  const ht: V3 = [-0.57, 0, 1.25];
  const dx = ht[0] - hb[0], dz = ht[2] - hb[2];
  const len = Math.hypot(dx, dz);
  const e1: V3 = [-dz / len, 0, dx / len];
  const sides = 6;
  const ring = (c: V3, r: number): V3[] => Array.from({ length: sides }, (_, i) => {
    const a = (i / sides) * Math.PI * 2;
    const ca = Math.cos(a) * r, sa = Math.sin(a) * r;
    return [c[0] + e1[0] * ca, c[1] + sa, c[2] + e1[2] * ca];
  });
  const rb = ring(hb, 0.052), rt = ring(ht, 0.042);
  const insideH: V3 = [(hb[0] + ht[0]) / 2, 0, (hb[2] + ht[2]) / 2];
  for (let i = 0; i < sides; i += 1) {
    const j = (i + 1) % sides;
    quad(rb[i]!, rb[j]!, rt[j]!, rt[i]!, insideH);
  }
  const capIn: V3 = [ht[0] - dx * 0.03, 0, ht[2] - dz * 0.03];
  for (let i = 1; i < sides - 1; i += 1) tri(rt[0]!, rt[i]!, rt[i + 1]!, capIn);

  return { positions, indices };
}

/** The rake model, cacheable and immutable: one draw item, about 136 triangles. */
export const rakeGeometry = { kind: 'custom' as const, ...rakeModel() };

/**
 * Loose salt pushed ahead of the rake: a row of corrugated heaps along the rake head that roll forward
 * as the stroke goes on, settle into lower ripples, and a carved track of parallel tooth grooves behind.
 * `uv.x` runs along the stroke, `uv.y` across the rake head; ground units come from SIZE.
 */
export const saltWaveBed = defineShape({
  name: 'salt-wave-bed',
  about: 'Corrugated ridges of loose salt pushed ahead of rake teeth, with lit crests, shaded troughs and carved tooth grooves behind.',
  params: {
    /** Rake head x relative to the quad centre, in effect units. */
    rake: 0,
    /** Stroke progress 0..1: how far the push has travelled. */
    prog: 0,
    /** Ridge height and relief scale in effect units. */
    crest: 0.46,
    /** Number of wave crests ahead of the rake; rounded, 1..4 shown. */
    waves: 3,
    /** Half span of the tooth row across the head, in effect units. */
    headHalf: 0.72,
    /** Visibility envelope 0..1: the beds shrink away below it. */
    vis: 1,
    /** 0 while pushing, 1 once the stroke has ended and the ridges lie settled. */
    settle: 0,
    /** X of the receding tail of the carved track, relative to the quad centre. */
    tail: -1.7,
  },
  glsl: `vec4 shape(vec2 uv) {
  if (abs(uv.x) > 0.995 || abs(uv.y) > 0.995) return vec4(0.0);
  vec2 q = uv * SIZE;
  float vis = clamp(p_vis, 0.0, 1.0);
  if (vis <= 0.002) return vec4(0.0);
  float H = max(0.1, p_headHalf);
  float teeth = 9.0;
  float spacing = 2.0 * H / max(1.0, teeth - 1.0);
  float W = clamp(floor(p_waves + 0.5), 1.0, 4.0);
  float prog = clamp(p_prog, 0.0, 1.0);
  float settle = clamp(p_settle, 0.0, 1.0);
  vec2 off = vec2(PLAY * 17.3 + fract(PLAY * 5.7) * 4.1, PLAY * 9.1 + SEED * 2.3);

  float edgeN = vnoise(vec2(q.x * 2.6 + off.x, q.y * 5.2 + off.y)) - 0.5;
  float footN = vnoise(q * 5.3 + off * 0.7) - 0.5;

  // A scalloped crown of heaps, one hump per tooth of the rake.
  float toothV = (q.y + H) / spacing;
  float humpRaw = 0.5 + 0.5 * cos(6.28318530718 * toothV);
  float hump = 0.16 + 0.84 * pow(humpRaw, 1.15);
  float ytaper = 1.0 - smoothstep(H + 0.01, H + 0.18 + 0.05 * edgeN, abs(q.y));
  float grain = vnoise(q * 18.0 + off * 1.7) * 0.6 + vnoise(q * 39.0 - off) * 0.4;
  float grit = vnoise(q * 31.0 + off * 2.3);
  float bandY = H + 0.03 + 0.12 * (hump - 0.5) + 0.05 * edgeN;
  float dY = abs(q.y) - bandY;

  // Waves of loose salt rolling ahead of the teeth.
  float grow = smoothstep(0.0, 0.34, prog);
  float amp0 = p_crest * grow * vis * (1.0 - 0.32 * settle);
  float sWave = 1.28 / W;
  float dBest = 1.0e4;
  float hTot = 0.0, hMax = 0.02, wLit = 0.0, wLee = 0.0, wCrown = 0.0, wToe = 0.0;
  for (int k = 0; k < 4; k++) {
    float fk = float(k);
    float on = step(fk, W - 0.5);
    float dk = 0.13 + sWave * (fk + 0.45) + 0.16 * prog;
    float dx = q.x - (p_rake + dk);
    float wb = 0.20 + 0.07 * p_crest;
    float wf = 0.30 + 0.10 * p_crest;
    float side = mix(wb, wf, step(0.0, dx));
    float rel = clamp(dx / max(side, 0.02), -1.0, 1.0);
    float prof = pow(max(0.0, cos(rel * 1.5707963)), 1.1);
    float ampk = amp0 * (1.0 - 0.21 * fk) * on;
    float hk = ampk * prof * hump * ytaper * (0.82 + 0.38 * grain);
    hTot += hk;
    hMax = max(hMax, ampk);
    float footW = side * 0.82 * (0.55 + 0.45 * grow) * vis * (0.82 + 0.18 * hump);
    float dFoot = max(abs(dx) - footW, dY) + (edgeN * 0.06 + footN * 0.06) * on;
    dBest = min(dBest, mix(1.0e4, dFoot, on));
    wLit += hk * smoothstep(0.05, 0.92, -rel);
    wLee += hk * smoothstep(0.05, 0.92, rel);
    wCrown += hk * (1.0 - smoothstep(0.0, 0.58, abs(rel + 0.06)));
    wToe += hk * (1.0 - smoothstep(0.05, 0.40, prof));
  }
  float shade = clamp(hTot / hMax, 0.0, 1.0);
  float inv = 1.0 / max(hTot, 0.001);
  float lit = clamp(wLit * inv, 0.0, 1.0);
  float lee = clamp(wLee * inv, 0.0, 1.0);
  float crown = clamp(wCrown * inv, 0.0, 1.0);
  float toe = clamp(wToe * inv, 0.0, 1.0);

  // Salt heap shading: bright lit trailing flank, shaded leading lee, a bright granular crest line.
  vec3 waveCol = mix(c0, c1, 0.22 + 0.20 * (1.0 - hump));
  waveCol = mix(waveCol, c2, lit * (0.34 + 0.36 * shade) * (0.45 + 0.55 * hump));
  waveCol = mix(waveCol, c1, lee * (0.52 + 0.30 * shade));
  waveCol = mix(waveCol, c2, crown * (0.44 + 0.34 * shade) * (0.6 + 0.4 * hump));
  waveCol = mix(waveCol, c1, toe * 0.66);
  waveCol *= 0.62 + 0.56 * grain;
  waveCol *= 1.0 - 0.22 * lee * shade;
  float speck = smoothstep(0.82, 0.96, vnoise(q * 24.0 + off * 1.9));
  waveCol = mix(waveCol, c2, speck * (0.30 + 0.45 * shade));
  waveCol = mix(waveCol, c2, smoothstep(0.86, 0.98, grit) * 0.42 * shade);

  // The carved track left behind the teeth: parallel dark grooves between scraped ribs of salt.
  float stripEnd = p_rake - 0.05;
  float inTrack = max(p_tail - q.x, q.x - stripEnd);
  float dTrackY = abs(q.y) - (H + 0.04 + 0.06 * hump + 0.05 * edgeN);
  float scrapN = vnoise(vec2(q.x * 4.2 + off.x, q.y * 30.0 + off.y)) * 0.6 + vnoise(vec2(q.x * 9.3, q.y * 64.0) + off) * 0.4;
  float scratch = vnoise(vec2(q.x * 3.4 - off.y, q.y * 46.0 + off.x));
  float cell = fract(toothV + 0.5) - 0.5;
  float groove = 1.0 - smoothstep(0.05, 0.22, abs(cell));
  float rib = 1.0 - smoothstep(0.08, 0.32, abs(abs(cell) - 0.30));
  vec3 trackCol = mix(c1, c0, 0.30 + 0.40 * scrapN);
  trackCol = mix(trackCol, c2, rib * (0.16 + 0.26 * scrapN) * (0.5 + 0.5 * hump));
  trackCol = mix(trackCol, c1, groove * 0.92);
  trackCol *= 0.55 + 0.36 * scratch;
  trackCol = mix(trackCol, c2, smoothstep(0.86, 0.985, vnoise(q * 46.0 + off)) * 0.34);
  float ragged = (vnoise(vec2(q.x * 5.5 + off.y, q.y * 7.0 + off.x)) - 0.5) * 0.10;
  float dTrack = max(inTrack + ragged, dTrackY) + ragged * 0.4;

  float show = min(grow, vis);
  float dGround = min(dTrack, dBest) + (1.0 - show) * 0.16;
  vec3 col = dTrack < dBest ? trackCol : waveCol;
  float dUv = dGround / max(max(SIZE.x, SIZE.y), 0.01);
  float a = fill(dUv);
  if (a < 0.004) return vec4(0.0);
  float inkBlend = smoothstep(0.10, 0.38, show) * (1.0 - 0.62 * settle);
  vec3 outCol = mix(col, inked(col, dUv), inkBlend);
  return vec4(outCol, a);
}`,
});
