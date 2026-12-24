// Shapes for ui.counter-reel-stop-two:
// - counterBezel: rounded counter housing with recessed reel wells, corner bolts and a sheen sweep
// - counterReels: rolling numeral reels that spin and lock, the last one landing on 2
import { defineShape } from '../core/define.ts';

export const counterBezel = defineShape({
  name: 'counter-bezel',
  about: 'A rounded counter housing with recessed reel wells, corner bolts and a diagonal sheen sweep (c0 body, c1 bevel trim, c2 bolts and sheen).',
  params: {
    /** Number of reels in the row (1..4). */
    reels: 3,
    /** Relative gap between adjacent reels. */
    spacing: 1,
    /** Sheen sweep progress (0..1 active, negative for none). */
    sheen: -1,
  },
  thin: '',
  glsl: `
float bezelBox(vec2 p, vec2 b, float r) {
  vec2 d = abs(p) - b + vec2(r);
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * ASPECT, uv.y);
  float n = max(1.0, floor(p_reels + 0.5));
  float gap = 0.16 * p_spacing;
  float halfSpan = n * 0.44 + (n - 1.0) * gap * 0.5;
  float stepX = 0.88 + gap;
  float HW = ASPECT - 0.08;
  float HH = 0.88;

  // Outer silhouette, bevelled face plate and the recessed wells that hold the reels
  float dOut = bezelBox(q, vec2(HW, HH), 0.16);
  float bodyA = fill(dOut);
  float dFace = bezelBox(q, vec2(HW - 0.085, HH - 0.085), 0.10);
  float faceA = fill(dFace);
  float dBevel = max(dOut, -dFace);
  float bevelA = fillw(dBevel, 0.1);

  float dWell = 10.0;
  for (int i = 0; i < 4; i++) {
    if (float(i) < n) {
      float cx = -halfSpan + 0.44 + float(i) * stepX;
      dWell = min(dWell, bezelBox(q - vec2(cx, 0.0), vec2(0.485, 0.625), 0.065));
    }
  }
  float wellA = fillw(dWell, 0.3);
  float rimA = fillw(abs(dWell) - 0.024, 0.06);

  // Brushed body shading, lighter face plate and bright trim on the outer bevel
  float curve = 0.62 + 0.38 * cos(clamp(q.y / HH, -1.0, 1.0) * 1.35);
  vec3 bodyCol = c0 * (0.46 + 0.34 * curve);
  vec3 faceCol = c0 * (0.62 + 0.38 * curve);
  vec3 col = mix(bodyCol, faceCol, faceA);
  col = mix(col, c1 * (0.76 + 0.24 * curve), bevelA);

  // Deep recessed wells with a bright rim
  vec3 recess = c0 * 0.22 + c1 * 0.07;
  col = mix(col, recess, wellA);
  col = mix(col, c1, rimA * 0.9);

  // Corner bolts
  vec2 bp = abs(q) - vec2(HW - 0.2, HH - 0.2);
  float dBolt = length(bp) - max(0.05, PIXEL * 0.85);
  col = mix(col, c2, fillw(dBolt, 0.07) * 0.92);
  col = mix(col, c1 * 0.55, fillw(dBolt + 0.012, 0.04) * 0.35);

  // Diagonal sheen sweeping across the face when the reels lock
  float sweepOn = step(0.0, p_sheen) * step(p_sheen, 1.0);
  float sweepX = mix(-ASPECT - 0.4, ASPECT + 0.4, p_sheen);
  float band = (1.0 - smoothstep(0.0, 0.34, abs(q.x * 0.8 + q.y * 0.45 - sweepX))) * sweepOn;
  col = mix(col, c2, band * 0.55 * (1.0 - wellA));

  return vec4(inked(col, dOut), bodyA);
}`,
});

export const counterReels = defineShape({
  name: 'counter-reels',
  about: 'Rolling numeral reels that spin up, lock one after another and settle with a bounce; the last reel always lands on 2 (c0 digits, c1 drum, c2 lock flash).',
  params: {
    /** Number of reels in the row (1..4). */
    reels: 3,
    /** Relative gap between adjacent reels. */
    spacing: 1,
    /** Layer time fraction when the last reel locks (0.46..0.66). */
    stopAt: 0.6,
    /** Layer time fraction between the first and last reel locking (0.05..0.26). */
    stagger: 0.17,
    /** Digit cells scrolled at the start of the roll. */
    spin: 26,
    /** Bounce amplitude in cells when a reel settles. */
    bounce: 1,
    /** Digit segment thickness multiplier (0.7..1.35). */
    stroke: 1,
    /** Per-play random phase that varies spin speeds. */
    phase: 0,
  },
  thin: '',
  glsl: `
float reelBox(vec2 p, vec2 b, float r) {
  vec2 d = abs(p) - b + vec2(r);
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}
float digitBits(float id) {
  float m = 111.0;
  if (id < 0.5) m = 63.0;
  else if (id < 1.5) m = 6.0;
  else if (id < 2.5) m = 91.0;
  else if (id < 3.5) m = 79.0;
  else if (id < 4.5) m = 102.0;
  else if (id < 5.5) m = 109.0;
  else if (id < 6.5) m = 125.0;
  else if (id < 7.5) m = 7.0;
  else if (id < 8.5) m = 127.0;
  return m;
}
float glyphD(vec2 p, float id) {
  float m = digitBits(id);
  float t = 0.105 * p_stroke;
  float r = t * 0.8;
  float d = 10.0;
  if (mod(m, 2.0) > 0.5) d = min(d, reelBox(p - vec2(0.0, 0.60), vec2(0.30, t), r));
  if (mod(floor(m * 0.5), 2.0) > 0.5) d = min(d, reelBox(p - vec2(0.37, 0.30), vec2(t, 0.24), r));
  if (mod(floor(m * 0.25), 2.0) > 0.5) d = min(d, reelBox(p - vec2(0.37, -0.30), vec2(t, 0.24), r));
  if (mod(floor(m * 0.125), 2.0) > 0.5) d = min(d, reelBox(p - vec2(0.0, -0.60), vec2(0.30, t), r));
  if (mod(floor(m * 0.0625), 2.0) > 0.5) d = min(d, reelBox(p - vec2(-0.37, -0.30), vec2(t, 0.24), r));
  if (mod(floor(m * 0.03125), 2.0) > 0.5) d = min(d, reelBox(p - vec2(-0.37, 0.30), vec2(t, 0.24), r));
  if (mod(floor(m * 0.015625), 2.0) > 0.5) d = min(d, reelBox(p - vec2(0.0, 0.0), vec2(0.30, t), r));
  return d;
}
vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * ASPECT, uv.y);
  float n = max(1.0, floor(p_reels + 0.5));
  float gap = 0.16 * p_spacing;
  float halfSpan = n * 0.44 + (n - 1.0) * gap * 0.5;
  float stepX = 0.88 + gap;
  float idx = clamp(floor((q.x + halfSpan) / stepX), 0.0, n - 1.0);
  float cx = -halfSpan + 0.44 + idx * stepX;
  vec2 lp = vec2(q.x - cx, q.y);
  float dWin = reelBox(lp, vec2(0.44, 0.58), 0.055);
  float winA = fillw(dWin, 0.3);

  // Window-local coordinates; each reel locks at its own moment, the last one at stopAt
  vec2 np = lp / vec2(0.44, 0.58);
  float frac = n > 1.5 ? idx / (n - 1.0) : 1.0;
  float tLock = p_stopAt - (1.0 - frac) * p_stagger;
  float spinJ = p_spin * (0.72 + 0.56 * hash21(vec2(idx + 1.3, p_phase * 5.1 + 0.7)));
  float scroll = 0.0;
  float flash = 0.0;
  if (U < tLock) {
    float rem = (tLock - U) / max(tLock, 0.001);
    scroll = spinJ * rem * rem;
  } else {
    float dt = U - tLock;
    scroll = p_bounce * 0.30 * exp(-15.0 * dt) * sin(dt * 38.0);
    flash = exp(-13.0 * dt);
  }

  // Rolling numeral strip: the last reel stops on 2, the leading reels on 0
  float vv = np.y + scroll;
  float k = floor(vv * 0.5 + 0.5);
  float cy = vv - 2.0 * k;
  float target = idx > n - 1.5 ? 2.0 : 0.0;
  float did = mod(target - k, 10.0);
  float dg = glyphD(vec2(np.x * 0.80, cy), did);
  float numA = fillw(dg * 0.565, max(0.085, PIXEL * 1.1));

  // Curved drum shading, seam between cells and a glossy band along the top
  float cyl = 0.40 + 0.60 * cos(clamp(np.y, -1.0, 1.0) * 1.35);
  vec3 drum = c1 * (0.30 + 0.34 * cyl);
  float seam = fillw((abs(cy) - 0.94) * 0.58, 0.06);
  drum *= 1.0 - 0.4 * seam;
  float gloss = smoothstep(0.46, 0.68, np.y) * (1.0 - smoothstep(0.68, 0.86, np.y));
  drum += c2 * gloss * 0.10;

  vec3 digit = mix(c0, c2, clamp(flash, 0.0, 1.0) * 0.85) * (0.85 + 0.22 * cyl);
  vec3 col = mix(drum, digit, numA);
  col = mix(col, c2, flash * 0.30 * cyl);

  // Darken toward the window lips so the recessed drum reads without a literal colour
  float edge = 1.0 - smoothstep(0.72, 0.98, max(abs(np.x), abs(np.y)));
  col *= 0.74 + 0.26 * edge;
  return vec4(col, winA);
}`,
});
