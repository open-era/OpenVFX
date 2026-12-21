// Shapes for the moonlit piano reveal: a grand piano, the cloth that drapes and slips off it, the fallen heap on the
// floor, a crescent moon and its beam of moonlight, a moonlit floor pool, the cast shadow the cover slides across,
// and the notes that lift from the revealed keys.
import { defineShape } from '../core/define.ts';

const HELPERS = `
float sdBox(vec2 p, vec2 c, vec2 h, float r) {
  vec2 d = abs(p - c) - h + vec2(r, r);
  return length(max(d, vec2(0.0, 0.0))) + min(max(d.x, d.y), 0.0) - r;
}
float sdSeg(vec2 p, vec2 a, vec2 b, float r) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - r;
}
float ell(vec2 p, vec2 c, vec2 r) {
  return (length((p - c) / r) - 1.0) * min(r.x, r.y);
}`;

export const moonlitPiano = defineShape({
  name: 'moonlit-piano',
  about: 'A grand piano in side view: a flat-bottomed curved body, propped lid, lit keyboard and slim legs, with a moonlight rim and a sheen sweeping over it.',
  params: { keys: 9, shine: 1, phase: 0 },
  glsl: `${HELPERS}
vec4 shape(vec2 uv) {
  vec2 q = uv;
  // Body: a low curved wing and tail, flat underside and straight ends.
  float body = min(sdBox(q, vec2(0.08, -0.06), vec2(0.65, 0.10), 0.04),
    min(length(q - vec2(0.30, -0.06)) - 0.33, length(q - vec2(0.65, -0.08)) - 0.27));
  body = max(body, -0.24 - q.y);
  body = max(body, q.x - 0.90);
  body = max(body, -0.56 - q.x);
  // Lid propped open along the top, on a short stick.
  float lid = sdSeg(q, vec2(-0.50, 0.12), vec2(0.58, 0.66), 0.095);
  float stick = sdSeg(q, vec2(0.16, 0.22), vec2(0.23, 0.44), 0.024);
  // Keyboard block on the front left.
  float keySlab = sdBox(q, vec2(-0.745, 0.0), vec2(0.195, 0.12), 0.035);
  // Legs, feet, pedal lyre and pedals.
  float legA = sdSeg(q, vec2(-0.42, -0.22), vec2(-0.46, -0.78), 0.065);
  float legB = sdSeg(q, vec2(0.62, -0.22), vec2(0.66, -0.78), 0.065);
  float footA = sdBox(q, vec2(-0.46, -0.81), vec2(0.095, 0.040), 0.025);
  float footB = sdBox(q, vec2(0.66, -0.81), vec2(0.095, 0.040), 0.025);
  float lyre = sdSeg(q, vec2(-0.08, -0.26), vec2(-0.08, -0.76), 0.032);
  float pedal = sdSeg(q, vec2(-0.26, -0.80), vec2(0.03, -0.80), 0.028);
  float solid = min(min(body, lid), min(min(stick, keySlab),
    min(min(legA, legB), min(min(footA, footB), min(lyre, pedal)))));

  float lit = smoothstep(-0.35, 0.55, q.y - 0.42 * q.x);
  vec3 col = mix(c0, c1, 0.18 + 0.46 * lit);
  // Polished sheen sliding down the body and the lid.
  float sweepPos = p_phase * 2.8 - 1.4;
  float band = abs(q.x * 0.72 + q.y * 0.69 - sweepPos);
  float sheen = halo(band, 0.24) * p_shine;
  col = mix(col, c2, 0.28 * sheen);
  // Moonlight catching the upper silhouette and the top of the lid.
  float rim = smoothstep(-0.060, -0.012, solid) * smoothstep(0.0, 0.34, q.y + 0.12 * q.x) * p_shine;
  col = mix(col, c2, 0.62 * rim);
  float lidTop = fillw(lid + 0.040, 0.2) * smoothstep(0.10, 0.50, q.y);
  col = mix(col, c2, 0.34 * lidTop * p_shine);

  // Keyboard face: white keys split by dark gaps, black keys in two and three groups along the back.
  float kMask = fillw(keySlab - 0.006, 0.1);
  float left = -0.915, right = -0.585;
  float n = max(p_keys, 1.0);
  float pitch = (right - left) / n;
  float kx = (q.x - left) / pitch;
  float ki = floor(kx);
  float kf = fract(kx);
  float inX = step(-0.02, kx) * step(kx, n + 0.02);
  float inY = step(-0.082, q.y) * step(q.y, 0.085);
  float gap = fillw(pitch * 0.5 - abs(kf - 0.5) * pitch - 0.012, 0.06);
  float white = inX * inY * gap;
  float bx = min(kf, 1.0 - kf) * pitch;
  float bg = mod(ki, 7.0);
  float hasBlack = clamp(step(bg, 1.5) + step(2.5, bg) * step(bg, 5.5), 0.0, 1.0);
  float black = hasBlack * inX * step(0.010, q.y) * step(q.y, 0.085) * fillw(bx - pitch * 0.16, 0.05);
  vec3 keyCol = mix(c1, c2, white);
  keyCol = mix(keyCol, c0 * 0.6, black);
  keyCol = mix(keyCol, c1, 0.20 * white * smoothstep(0.0, 0.09, q.y));
  col = mix(col, keyCol, kMask);

  return vec4(inked(col, solid), fillw(solid, 0.1));
}`,
});

export const pianoCoverCloth = defineShape({
  name: 'piano-cover-cloth',
  about: 'A dust sheet draped over the piano: a tall bump over the lid, a draped shoulder and fluttering folds above a tasselled hem.',
  params: { folds: 6, flutter: 1, phase: 0 },
  glsl: `${HELPERS}
vec4 shape(vec2 uv) {
  vec2 q = uv;
  float sheet = sdBox(q, vec2(-0.015, -0.30), vec2(0.945, 0.66), 0.10);
  sheet = min(sheet, sdSeg(q, vec2(-0.52, 0.27), vec2(0.54, 0.72), 0.165));
  sheet = min(sheet, length(q - vec2(-0.58, 0.12)) - 0.32);
  float hemY = -0.90 + 0.028 * sin(q.x * 6.5 + p_phase * 2.2) + 0.015 * sin(q.x * 12.0 - p_phase * 3.0 + 1.3);
  float d = max(sheet, hemY - q.y);

  // Soft hanging folds, warped by the flutter as the sheet starts to move.
  float flut = p_flutter * 0.040 * sin(q.y * 4.2 - p_phase * 6.283 + 0.6);
  float fx = q.x + flut + 0.14 * sin(q.y * 2.2 + p_phase * 1.7) + 0.06 * sin(q.x * 4.2 + 1.4 * q.y);
  float fold = sin(fx * p_folds * 1.45 + 0.7 * sin(q.y * 2.6 + p_phase * 2.0) + 0.5 * sin(q.x * 3.3 + 0.8));
  float shade = 0.5 + 0.5 * fold;
  vec3 col = c0 * (0.66 + 0.46 * shade);
  // Light from the upper left, shade deepening toward the floor.
  col *= 0.80 + 0.28 * smoothstep(-0.55, 0.75, q.y * 0.85 - q.x * 0.30);
  col = mix(col, c2 * 0.55, 0.30 * (1.0 - smoothstep(-0.85, -0.10, q.y)));
  float ridge = smoothstep(0.68, 0.99, fold) * smoothstep(-0.10, 0.55, q.y);
  col = mix(col, c1, 0.30 * ridge);

  // Tasselled hem band and a moonlit catch-light along the upper edge.
  float hb = fillw(abs((q.y - hemY) - 0.085) - 0.026, 0.14);
  float tass = step(0.32, fract((q.x + 0.6 * sin(q.y * 3.0)) * 15.0 + 0.25));
  col = mix(col, c1, hb * (0.42 + 0.42 * tass));
  float rim = fillw(abs(d + 0.030) - 0.018, 0.18) * smoothstep(-0.05, 0.45, q.y);
  col = mix(col, c1, 0.52 * rim);

  return vec4(inked(col, d), fillw(d, 0.1));
}`,
});

export const pianoCoverHeap = defineShape({
  name: 'piano-cover-heap',
  about: 'A fallen dust sheet lying in an irregular crumpled heap on the floor with pressed folds and a tasselled hem trailing to one side.',
  params: { folds: 6, settle: 1, phase: 0 },
  glsl: `${HELPERS}
vec4 shape(vec2 uv) {
  float sp = mix(0.62, 1.0, clamp(p_settle, 0.0, 1.0));
  vec2 q = (uv - vec2(-0.05, 0.02)) / sp;
  float heap = length(q * vec2(0.90, 1.15)) - 0.40;
  heap = min(heap, length(q - vec2(0.30, 0.12)) - 0.30);
  heap = min(heap, length(q - vec2(-0.28, 0.16)) - 0.28);
  heap = min(heap, length(q - vec2(0.04, -0.18)) - 0.30);
  heap = min(heap, length(q - vec2(-0.38, -0.10)) - 0.22);
  float hem = sdSeg(q, vec2(0.34, -0.02), vec2(0.72, -0.13), 0.145);
  heap = min(heap, hem);
  float ruffle = 0.018 * sin(q.x * 11.0 + p_phase * 2.0 + 1.7) + 0.012 * sin(q.y * 9.0 + 0.4);
  float d = (heap + ruffle) * sp;

  float ang = atan(q.y - 0.02, q.x + 0.04);
  float rr = length(q - vec2(-0.02, 0.02));
  float fold = sin(q.x * p_folds * 1.7 + 1.0 * sin(q.y * 4.0 + p_phase * 2.0) + 0.7 * sin(ang * 2.0 + rr * 5.0));
  float shade = 0.5 + 0.5 * fold;
  vec3 col = c0 * (0.64 + 0.46 * shade);
  float lit = smoothstep(-0.5, 0.55, -q.x * 0.45 + q.y * 0.85 - 0.05);
  col = mix(col, c2 * 0.55, 0.28 * lit * (0.4 + 0.6 * rr));
  col = mix(col, c1, 0.26 * smoothstep(0.66, 0.98, fold) * smoothstep(-0.2, 0.5, -q.x * 0.35 + q.y * 0.7));
  float trim = fillw(abs(hem + 0.08) - 0.022, 0.12);
  float tass = step(0.38, fract(q.x * 10.0 + q.y * 6.0));
  col = mix(col, c1, trim * (0.38 + 0.38 * tass));

  return vec4(inked(col, d), fillw(d, 0.1));
}`,
});

export const moonCrescent = defineShape({
  name: 'moonlit-moon',
  about: 'A bright crescent moon with a glowing inner lip and a soft outer halo in soft styles.',
  params: { cut: 0.34, glow: 1, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  float outer = length(q - vec2(0.06, 0.0)) - 0.60;
  float inner = length(q - vec2(0.06 - p_cut, 0.10)) - 0.58;
  float d = max(outer, -inner);
  // Glow round the full round moon: the crescent's hollow stays dark.
  float haloA = EDGE * 0.80 * p_glow * halo(max(outer, 0.0), 0.32);
  vec3 col = mix(c0, c1, smoothstep(-0.10, -0.01, d));
  float lip = fillw(abs(inner - 0.055) - 0.032, 0.2) * fillw(d - 0.02, 0.2);
  col = mix(col, c2, 0.70 * lip);
  float a = max(fillw(d, 0.22), haloA * (0.60 + 0.40 * p_phase));
  return vec4(inked(col, d), a);
}`,
});

export const moonBeam = defineShape({
  name: 'moonlit-beam',
  about: 'A slanted fan of moonlight rays widening from the moon toward the floor, with a soft glow in soft styles.',
  params: { width: 1, phase: 0, glow: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float t = clamp((1.0 - uv.y) * 0.5, 0.0, 1.0);
  float ends = 1.0 - smoothstep(0.82, 1.0, abs(uv.y));
  float bend = 0.06 * sin(t * 3.14159) * (0.4 + 0.6 * p_phase);
  float x = uv.x - bend;
  float spread = mix(0.30, 0.78, t) * p_width;
  float ray = 0.0;
  float core = 0.0;
  for (int i = 0; i < 4; i++) {
    float fi = float(i) - 1.5;
    float cx = fi * spread * mix(0.12, 0.72, t) + 0.10 * sin(fi * 2.1 + t * 3.0);
    float hw = mix(0.040, 0.090, t) * p_width * (1.0 - 0.20 * abs(fi));
    float pw = max(hw, 0.6 * PIXEL);
    float on = smoothstep(0.0, 0.16, t + 0.06);
    ray = max(ray, fillw(abs(x - cx) - pw, 0.16) * ends * on);
    core = max(core, fillw(abs(x - cx) - pw * 0.40, 0.14) * ends * on);
  }
  vec3 col = mix(c0, c2, 0.20 + 0.35 * (1.0 - t));
  col = mix(col, c1, 0.55 * core + 0.20 * ray);
  float glowA = EDGE * 0.42 * p_glow * halo(abs(x) / max(spread, 0.05), 1.0) * ends * 0.6;
  return vec4(col, max(ray, glowA));
}`,
});

export const moonPool = defineShape({
  name: 'moonlit-pool',
  about: 'A pool of moonlight on the floor round the piano, with a fan of long rays and drifting ripple rings.',
  params: { fan: 7, phase: 0, ripple: 1, lit: 1 },
  glsl: `${HELPERS}
vec4 shape(vec2 uv) {
  vec2 q = uv;
  vec2 c = q - vec2(-0.07, 0.02);
  float cr = length(c);
  float ang = atan(c.y, c.x);
  float a01 = ang / 6.2831853 + 0.5;
  float rim = (0.80 + 0.13 * cos(ang - 0.65) + 0.055 * sin(ang * 3.0 + p_phase * 2.0)) * 0.88;
  float pool = cr - rim;

  // A fan of long rays out from the piano's foot, uneven in length and width.
  float n = max(round(p_fan), 1.0);
  float slot = abs(fract(a01 * n + 0.5) - 0.5) / n;
  float rh = hash21(vec2(floor(a01 * n + 0.5) + 2.0, floor(PLAY * 37.0) + 5.0));
  float len = rim * (0.60 + 0.36 * rh);
  float arc = slot * 6.2831853 * cr;
  float halfW = (0.040 + 0.030 * rh) * mix(0.45, 1.65, clamp(cr / max(rim, 0.01), 0.0, 1.0)) * 1.35;
  halfW = max(halfW, 0.6 * PIXEL);
  float ray = fillw(arc - halfW, 0.16) * smoothstep(0.12, 0.42, cr) * fillw(cr - len, 0.28) * step(0.18, rh);

  // Ripple rings drifting out from the foot.
  float rp = cr * 1.8 - p_phase * 3.2;
  float ringD = abs(fract(rp) - 0.5) * (1.0 / 1.8) - 0.030;
  float rings = fillw(ringD, 0.12) * (1.0 - smoothstep(rim * 0.30, rim * 1.02, cr)) * p_ripple;

  vec3 deep = mix(c0, c1, 0.22 + 0.30 * smoothstep(0.0, rim, cr));
  vec3 col = mix(deep, c1, 0.28 * (1.0 - smoothstep(rim * 0.15, rim * 1.05, cr)));
  col = mix(col, c2, (0.44 * ray + 0.24 * rings) * p_lit);
  col = mix(col, c2, 0.30 * p_lit * (1.0 - smoothstep(0.0, rim * 0.85, cr)));

  float haloA = EDGE * 0.50 * halo(max(pool, 0.0), 0.16);
  return vec4(col, max(fillw(pool, 0.30), haloA));
}`,
});

export const moonShadow = defineShape({
  name: 'moonlit-shadow',
  about: 'A soft cast shadow under the piano, the cover shadow sliding right along the floor and the heap shadow spreading where it lands.',
  params: { slip: 0, heap: 0, slide: 1.22 },
  glsl: `${HELPERS}
vec4 shape(vec2 uv) {
  vec2 q = uv;
  float body = ell(q, vec2(-0.35, 0.03), vec2(0.58, 0.49));
  float heapX = (p_slide - 0.61) / 1.82;
  float coverX = mix(-0.35, heapX, p_slip);
  float cover = ell(q, vec2(coverX, 0.03), vec2(0.52 - 0.08 * p_slip, 0.47 - 0.05 * p_slip));
  float hh = 0.26 + 0.74 * p_heap;
  float sHeap = ell(q, vec2(heapX, 0.03), vec2(0.44, 0.47) * hh);
  sHeap = mix(10.0, sHeap, step(0.03, p_heap));
  float d = min(min(body, cover), sHeap);
  vec3 col = mix(c0, c1, 0.30 * smoothstep(-0.45, 0.0, d)) * 0.62;
  float a = max(fillw(d, 0.5), EDGE * 0.42 * halo(max(d, 0.0), 0.20));
  return vec4(col, a);
}`,
});

export const noteSwarm = defineShape({
  name: 'moonlit-notes',
  about: 'A handful of eighth notes lifting in arcs from the revealed keyboard, each starting on its own beat and fading at the top.',
  params: { count: 6, rise: 0, sway: 1, phase: 0 },
  glsl: `${HELPERS}
vec4 shape(vec2 uv) {
  vec3 acc = vec3(0.0);
  float accA = 0.0;
  float cnt = max(round(p_count), 1.0);
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    float on = step(fi + 0.5, cnt);
    float h1 = hash21(vec2(fi + 1.0, floor(PLAY * 37.0) + 2.0));
    float h2 = hash21(vec2(fi + 5.0, floor(PLAY * 53.0) + 7.0));
    float delay = fi / cnt * 0.42 + 0.08 * h1;
    float span = max(1.0 - delay, 0.20);
    float t = clamp((p_rise - delay) / span, 0.0, 1.0);
    float aIn = smoothstep(0.0, 0.12, t);
    float aOut = 1.0 - smoothstep(0.74, 1.0, t);
    float fade = aIn * aOut * on;
    float nx = mix(-0.76, -0.36, h1) + 0.78 * (0.30 * t + 0.70 * t * t) * (0.4 + 0.6 * h2)
      + 0.10 * p_sway * sin(t * 8.0 + h2 * 6.283 + p_phase * 6.283);
    float ny = mix(-0.66, -0.50, h2) + 1.05 * (t * (2.0 - t));
    float r = 0.085 + 0.035 * h2;
    vec2 hp = uv - vec2(nx, ny);
    float head = length(rot2(-0.38) * hp * vec2(0.70, 1.32)) - r;
    float stem = sdSeg(uv, vec2(nx + r * 0.68, ny + 0.01), vec2(nx + r * 0.68, ny + r * 3.0), r * 0.17);
    float flag = sdSeg(uv, vec2(nx + r * 0.68, ny + r * 3.0), vec2(nx + r * 2.15, ny + r * 2.05), r * 0.20);
    float d = min(head, min(stem, flag));
    float cov = fillw(d - 0.5 * PIXEL, 0.09) * fade;
    vec3 ncol = mix(c1, c0, 0.30 + 0.70 * smoothstep(-r, 0.0, head));
    ncol = mix(ncol, c2, 0.55 * smoothstep(-r * 0.3, 0.0, head) * smoothstep(-0.1, 0.4, hp.x));
    ncol = inked(ncol, d * 1.2);
    acc = mix(acc, ncol, cov);
    accA = accA + cov * (1.0 - accA);
  }
  return vec4(acc, accA);
}`,
});
