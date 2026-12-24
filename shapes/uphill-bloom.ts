// Shapes for a glowing wave of flowers blooming up a slope: one blossom that rises from its base and opens
// its petals around a lit heart (uphillBloom), and a mossy bed on the ground that lights up as the wave
// sweeps across it (uphillMoss).
import { defineShape } from '../core/define.ts';

export const uphillBloom = defineShape({
  name: 'uphill-bloom',
  about:
    'One blossom inside a square box: a slender rooted stem with two leaves, a rosette of petals that unfold ' +
    'around a glowing heart, and a soft halo in soft themes. p_open 0..1 grows the stem and opens the bloom, ' +
    'p_gone 0..1 shrinks it away to its base, p_petals is the petal count, p_sway leans the stem and p_pulse ' +
    'breathes the heart glow.',
  params: {
    /** Whole number of petals in the rosette, 3..8. */
    petals: 6,
    /** Opening 0..1: 0 is a hidden sprout at the base, 1 a fully open blossom. */
    open: 1,
    /** Retire 0..1: 1 shrinks the whole flower away at its base and draws nothing. */
    gone: 0,
    /** Sideways lean of the stem and sway of the petals, 0..1. */
    sway: 0.5,
    /** Per-flower variation, 0..1. */
    seed: 0.5,
    /** Heart glow breath, 0..1. */
    pulse: 1,
  },
  glsl: `float leafBlade(vec2 p, vec2 root, vec2 dir, float len, float wid) {
  vec2 q = p - root;
  float along = dot(q, dir);
  float across = dot(q, vec2(-dir.y, dir.x));
  float t = clamp(along / max(len, 1e-4), 0.0, 1.0);
  float hw = wid * pow(max(sin(3.14159265 * pow(t, 0.72)), 0.0), 0.85);
  return max(abs(across) - hw, max(along - len, -along));
}

vec4 shape(vec2 uv) {
  float grow = clamp(p_open, 0.0, 1.0);
  float keep = 1.0 - clamp(p_gone, 0.0, 1.0);
  if (grow < 0.004 || keep < 0.02) return vec4(0.0);
  float softK = smoothstep(0.2, 0.7, EDGE);
  float rnd = fract(p_seed * 7.31 + 0.17);
  vec2 base = vec2(0.0, -0.90);
  float lean = sin(p_seed * 6.2831853 + grow * 1.7) * (0.04 + 0.10 * p_sway);
  vec2 heart = base + vec2(lean * grow, 1.04 * grow) * keep;
  vec2 stemV = heart - base;
  float stemLen = max(length(stemV), 1e-4);
  vec2 stemDir = stemV / stemLen;

  // Rooted stem: a tapered little trunk that bends slightly with the lean.
  vec2 rel = uv - base;
  float st = clamp(dot(rel, stemDir) / stemLen, 0.0, 1.0);
  vec2 closest = base + stemDir * st * stemLen;
  float bow = 0.030 * p_sway * sin(p_seed * 6.2831853) * keep;
  float dStem = length(uv - closest - vec2(bow * sin(3.14159265 * st), 0.0)) - mix(0.072, 0.048, st) * keep * (0.6 + 0.4 * grow);

  // Two leaves branching off the stem, one to each side.
  float leafLen = 0.25 * keep * (0.55 + 0.45 * grow);
  float leafWid = 0.085 * keep * (0.55 + 0.45 * grow);
  vec2 sideV = vec2(-stemDir.y, stemDir.x);
  float side = rnd > 0.5 ? 1.0 : -1.0;
  vec2 root1 = base + stemV * 0.28;
  vec2 root2 = base + stemV * 0.54;
  vec2 dir1 = normalize(stemDir - sideV * side * 0.95 + vec2(1e-5, 0.0));
  vec2 dir2 = normalize(stemDir + sideV * side * 1.05 + vec2(1e-5, 0.0));
  float dLeaf = min(leafBlade(uv, root1, dir1, leafLen, leafWid), leafBlade(uv, root2, dir2, leafLen * 0.82, leafWid * 0.85));
  float dFol = min(dStem, dLeaf);
  float aFol = fillw(dFol, 0.45);
  vec3 folCol = mix(c1, c0, clamp(0.15 + 0.45 * st, 0.0, 0.6));
  vec3 col = mix(c1, inked(folCol, dFol), aFol);
  float cov = aFol;

  // Petals in a rosette around the heart: short and tight in the bud, long and broad when open.
  float N = clamp(floor(p_petals + 0.5), 3.0, 8.0);
  float twist = p_seed * 6.2831853 + (1.0 - grow) * 0.45;
  vec2 q = uv - heart;
  for (int k = 0; k < 8; k++) {
    float fk = float(k);
    float act = step(fk + 0.5, N);
    float h = hash21(vec2(fk * 1.73 + 0.41, rnd * 9.7 + 0.3));
    float ang = (fk + 0.5) * 6.2831853 / N + twist + (h - 0.5) * 0.20;
    vec2 dir = vec2(cos(ang), sin(ang));
    vec2 perp = vec2(-dir.y, dir.x);
    float len = mix(0.15, mix(0.52, 0.64, h), grow) * keep;
    float wid = mix(0.050, mix(0.155, 0.215, h), grow) * keep;
    float along = dot(q, dir);
    float across = dot(q, perp);
    float t = clamp(along / max(len, 1e-4), 0.0, 1.0);
    float sw = pow(max(sin(3.14159265 * pow(t, 0.68)), 0.0), 0.62);
    float hw = wid * sw * (0.76 + 0.30 * h);
    float notch = exp(-3.0 * (across / max(wid, 1e-4)) * (across / max(wid, 1e-4)));
    float tipLen = len * (1.0 - 0.13 * notch);
    float dP = max(abs(across) - hw, max(along - tipLen, -along - 0.015 * keep));
    float ap = fillw(dP, 0.55) * act;
    vec3 pk = mix(c1, c0, smoothstep(0.04, 0.52, t));
    float vein = exp(-pow(across / max(wid * 0.30, 1e-4), 2.0)) * smoothstep(0.08, 0.65, t);
    float tip = smoothstep(0.60, 1.0, t);
    pk = mix(pk, c2, clamp(0.58 * tip + 0.20 * vein, 0.0, 0.78));
    col = mix(col, inked(pk, dP), ap);
    cov = max(cov, ap);
  }

  // Glowing heart at the centre of the petals.
  float rh = mix(0.070, 0.130, grow) * keep * (0.84 + 0.28 * hash21(vec2(rnd * 5.0, 2.1)));
  float rH = length(q);
  float dH = rH - rh;
  float aH = fillw(dH, 0.35);
  float hr = clamp(rH / max(rh, 1e-4), 0.0, 1.0);
  vec3 hc = mix(c2, c0, 0.32 * (1.0 - hr));
  col = mix(col, inked(hc, dH), aH);
  cov = max(cov, aH);

  // Soft halo around the heart, in soft themes only; flat themes keep the solid petals and ink.
  float pulse = 0.85 + 0.15 * clamp(p_pulse, 0.0, 1.0);
  float haloR = mix(0.14, 0.46, grow) * keep * pulse;
  float hl = halo(max(rH - rh, 0.0), max(haloR, 1e-4)) * softK * 0.55 * grow;
  float a = cov + hl * (1.0 - cov);
  if (a <= 0.003) return vec4(0.0);
  vec3 outCol = (col * cov + c2 * hl * (1.0 - cov)) / max(a, 1e-4);
  return vec4(outCol, a);
}`,
});

export const uphillMoss = defineShape({
  name: 'uphill-moss',
  about:
    'A lumpy moss bed on the ground with clumps, pale tufts and glowing buds (c0 deep moss, c1 lit moss, c2 ' +
    'luminous tufts, buds and wave light). p_front 0..1 sweeps a band of light along +x across the bed, ' +
    'p_gone 0..1 shrinks the patch to nothing, p_lumps sets how ragged its outline is.',
  params: {
    /** Wave front position 0..1 along the bed, left to right. */
    front: 0,
    /** Retire 0..1: 1 shrinks the bed away at its centre and draws nothing. */
    gone: 0,
    /** Per-play variation, 0..1. */
    seed: 0.5,
    /** Lumpiness of the pad outline and clumps, 0.3..2. */
    lumps: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float keep = 1.0 - clamp(p_gone, 0.0, 1.0);
  if (keep < 0.02) return vec4(0.0);
  vec2 q = uv / keep;
  float r = length(q);
  if (r > 0.98) return vec4(0.0);
  float rnd = fract(p_seed * 11.7 + 0.23);
  vec2 sOff = vec2(rnd * 7.3 + 0.5, rnd * 3.9 + 0.2);
  float lumps = clamp(p_lumps, 0.3, 2.0);

  // Ragged mossy pad outline, widened and softened by noise.
  float ang = atan(q.y + 1e-5, q.x + 2e-5);
  float edge = 0.74
    + 0.085 * lumps * (vnoise(q * 2.4 + sOff) - 0.5)
    + 0.045 * sin(ang * 3.0 + rnd * 6.2831853)
    + 0.025 * sin(ang * 5.0 - rnd * 3.1)
    + 0.060 * lumps * (vnoise(q * 5.0 - sOff * 1.6) - 0.5);
  float d = r - edge;
  d -= 0.050 * lumps * (vnoise(q * 9.5 + sOff * 2.0) - 0.5);
  if (d > 0.10 * keep) return vec4(0.0);

  float n1 = fbm(q * 2.9 + sOff);
  float n2 = vnoise(q * 6.4 - sOff + 1.7);
  float n3 = vnoise(q * 13.0 + sOff * 3.1);
  float ridge = 1.0 - abs(2.0 * vnoise(q * 5.2 - sOff * 1.3 + 2.4) - 1.0);
  float clump = smoothstep(0.42, 0.68, 0.52 * n1 + 0.48 * n2);
  float crease = 1.0 - smoothstep(0.44, 0.56, 0.5 * n1 + 0.5 * n2);
  float tuft = smoothstep(0.70, 0.93, ridge) * smoothstep(0.28, 0.68, n3);

  // Light band sweeping along +x: the moss behind it stays lit and its tufts glow.
  float frontX = mix(-1.05, 1.05, clamp(p_front, 0.0, 1.0));
  float passed = smoothstep(frontX + 0.14, frontX - 0.24, q.x);
  float band = halo(abs(q.x - frontX), 0.32) * smoothstep(0.0, 0.07, p_front);
  float lit = clamp(0.18 + 0.42 * clump - 0.34 * crease + 0.16 * (n2 - 0.5), 0.0, 1.0);
  vec3 col = mix(c0, c1, lit);
  col = mix(col, c1, 0.22 * passed);
  col = mix(col, c2, clamp(tuft * (0.32 + 0.54 * passed) + band * (0.50 + 0.35 * tuft), 0.0, 0.88));

  // Tiny luminous buds scattered over the pad; they light as the front passes.
  vec2 cell = q * 4.8 + sOff;
  vec2 id = floor(cell);
  vec2 f = fract(cell) - 0.5;
  float hb = hash21(id + sOff * 1.7);
  vec2 bc = vec2((hb - 0.5) * 0.40, (hash21(id + 3.1) - 0.5) * 0.40);
  float db = length(f - bc) - (0.060 + 0.045 * hb);
  float budOn = step(0.40, hash21(id + 7.7));
  float budPulse = 0.58 + 0.42 * sin(p_front * 12.0 + hb * 6.2831853);
  float aBud = fillw(db, 0.16) * budOn * smoothstep(0.05, 0.45, passed) * (0.68 + 0.32 * budPulse);
  col = mix(col, mix(c2, c1, 0.15), aBud);

  float cov = fillw(d, 0.5);
  float softK = smoothstep(0.2, 0.7, EDGE);
  float glow = halo(max(d, 0.0), 0.10) * softK * 0.35 * (0.35 + 0.65 * passed + band);
  float a = cov + glow * (1.0 - cov);
  if (a <= 0.003) return vec4(0.0);
  vec3 outCol = (inked(col, d) * cov + c2 * glow * (1.0 - cov)) / max(a, 1e-4);
  return vec4(outCol, a);
}`,
});
