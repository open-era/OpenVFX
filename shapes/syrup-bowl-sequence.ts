import { defineShape } from '../core/define.ts';

// Row-wide shapes: one layer draws every bowl of the row (up to five) in a constant loop, so a whole row of
// bowls costs a single draw item. Bowl centres share the same seeded jitter in every shape through PLAY, and
// each bowl reads its own lighting curves from lit0..lit4 / wave0..wave4 / flare0..flare4. The loop never breaks:
// bowls past the count are masked with `on`, so derivatives stay valid on every GPU.
const rowX = `float bowlX(int i) {
  return (float(i) - (p_count - 1.0) * 0.5) * p_gap + (hash21(vec2(float(i), PLAY * 37.0)) - 0.5) * 0.14;
}`;

const litFn = `float litOf(int i) {
  if (i == 0) return p_lit0;
  if (i == 1) return p_lit1;
  if (i == 2) return p_lit2;
  if (i == 3) return p_lit3;
  return p_lit4;
}`;

const waveFn = `float waveOf(int i) {
  if (i == 0) return p_wave0;
  if (i == 1) return p_wave1;
  if (i == 2) return p_wave2;
  if (i == 3) return p_wave3;
  return p_wave4;
}`;

const flareFn = `float flareOf(int i) {
  if (i == 0) return p_flare0;
  if (i == 1) return p_flare1;
  if (i == 2) return p_flare2;
  if (i == 3) return p_flare3;
  return p_flare4;
}`;

// A shallow ceramic bowl seen a little from above: a lower half-ellipse body on a short foot, with an elliptical
// mouth lip. lit warms the rim, the inner wall and a sheen when the syrup inside catches the light.
// c0 is the shaded ceramic, c1 its lit side and c2 a bright glaze highlight and rim.
export const rowBowl = defineShape({
  name: 'syrup-bowl-row-shell',
  about: 'A row of small ceramic bowls standing on their feet, each warming as its turn comes.',
  thin: 'fade',
  params: {
    count: 1, gap: 1.35, H: 0.5, yc: 0.335, fade: 1,
    lit0: 0, lit1: 0, lit2: 0, lit3: 0, lit4: 0,
  },
  glsl: `${rowX}
${litFn}
vec4 shape(vec2 uv) {
  float wx = uv.x * SIZE.x;
  float wy = p_yc + uv.y * SIZE.y;
  float fade = max(p_fade, 1e-3);
  float d = 1e4;
  vec3 col = vec3(0.0);
  for (int i = 0; i < 5; i++) {
    float on = step(float(i) + 0.5, p_count);
    float xi = bowlX(i);
    vec2 l = vec2((wx - xi) / (p_H * fade), (wy - 0.81 * p_H) / (p_H * fade));
    float lit = litOf(i);
    vec2 q = vec2(l.x / 0.88, (l.y - 0.28) / 0.92);
    float e = length(q);
    float gr = length(vec2(q.x / 0.88, q.y / 0.92)) / max(e, 1e-4);
    float dBody = max((e - 1.0) / max(gr, 1e-4), l.y - 0.34);
    float hw = mix(0.35, 0.31, smoothstep(-0.80, -0.62, l.y));
    float dFoot = max(abs(l.x) - hw, max(l.y + 0.60, -0.81 - l.y));
    vec2 r = vec2(l.x / 0.88, (l.y - 0.28) / 0.22);
    float er = length(r);
    float grr = length(vec2(r.x / 0.88, r.y / 0.22)) / max(er, 1e-4);
    float dRim = abs((er - 1.0) / max(grr, 1e-4)) - 0.055;
    float di = min(min(dBody, dFoot), dRim) + (1.0 - on) * 1e4;
    float side = clamp(0.55 - l.x * 0.80 - (l.y - 0.05) * 0.40, 0.0, 1.0);
    vec3 body = mix(c0, c1, side);
    float sheen = (1.0 - smoothstep(0.0, 0.17, abs(l.x + 0.36 + (l.y - 0.12) * 0.32))) * smoothstep(-0.58, 0.14, l.y);
    body = mix(body, c2, sheen * (0.35 + 0.40 * lit));
    float spill = lit * smoothstep(-0.62, 0.26, l.y) * (1.0 - smoothstep(0.0, 0.62, abs(l.x)));
    body = mix(body, c2, spill * 0.45);
    body = mix(body, c0, (1.0 - smoothstep(-0.72, -0.58, l.y)) * 0.7);
    vec3 rim = mix(c1, c2, 0.35 + 0.50 * lit);
    float rimMask = 1.0 - smoothstep(-0.015, 0.015, dRim);
    vec3 ci = mix(body, rim, rimMask);
    if (di < d) { d = di; col = ci; }
  }
  return vec4(inked(col, d * 0.5), fill(d));
}`,
});

// The syrup in every bowl's mouth: dark glossy liquid when cold, a warm glowing pool when lit, with a single
// ripple ring sweeping out from the centre as the wave advances.
export const rowSyrup = defineShape({
  name: 'syrup-bowl-row-syrup',
  about: 'Glossy syrup in each bowl mouth, dark until lit, then glowing hot with a ripple ring spreading out.',
  thin: 'fade',
  params: {
    count: 1, gap: 1.35, H: 0.5, yc: 0.335, fade: 1,
    lit0: 0, lit1: 0, lit2: 0, lit3: 0, lit4: 0,
    wave0: 0, wave1: 0, wave2: 0, wave3: 0, wave4: 0,
  },
  glsl: `${rowX}
${litFn}
${waveFn}
vec4 shape(vec2 uv) {
  float wx = uv.x * SIZE.x;
  float wy = p_yc + uv.y * SIZE.y;
  float fade = max(p_fade, 1e-3);
  float d = 1e4;
  vec3 col = vec3(0.0);
  for (int i = 0; i < 5; i++) {
    float on = step(float(i) + 0.5, p_count);
    float xi = bowlX(i);
    vec2 l = vec2((wx - xi) / (p_H * fade), (wy - 0.81 * p_H) / (p_H * fade));
    float lit = litOf(i);
    float wp = max(waveOf(i), 0.0);
    vec2 q = vec2(l.x / 0.80, (l.y - 0.28) / 0.185);
    float e = length(q);
    float g = length(vec2(q.x / 0.80, q.y / 0.185)) / max(e, 1e-4);
    float di = (e - 1.0) / max(g, 1e-4) + (1.0 - on) * 1e4;
    float shade = clamp(0.55 - q.x * 0.32 + q.y * 0.22, 0.0, 1.0);
    vec3 cold = mix(c0 * 0.42, c0, shade);
    float gloss = 1.0 - smoothstep(0.0, 0.42, length(q - vec2(-0.34, -0.22)));
    cold = mix(cold, c1, gloss * 0.35);
    vec3 warm = mix(c0, c1, smoothstep(0.0, 0.75, lit * (1.0 - 0.35 * e)));
    warm = mix(warm, c2, lit * (1.0 - smoothstep(0.0, 0.78, e)) * 0.90);
    warm = mix(warm, c2, gloss * (0.30 + 0.55 * lit));
    float ring = (1.0 - smoothstep(0.0, 0.14, abs(e - wp * 0.90)))
      * (1.0 - smoothstep(0.55, 1.0, wp)) * step(0.0001, lit);
    warm = mix(warm, c2, ring * 0.85);
    vec3 ci = mix(cold, warm, clamp(lit * 1.25, 0.0, 1.0));
    if (di < d) { d = di; col = ci; }
  }
  return vec4(inked(col, d * 1.0), fillw(d, 0.55));
}`,
});

// Soft halos behind the row: one radial glow per bowl, swelling with a short flare as its bowl catches.
// On a soft style it is a gradient glow; on a flat style the same halo is a solid disc so no half-see-through
// paint is left behind.
export const rowHalo = defineShape({
  name: 'syrup-bowl-row-halo',
  about: 'A soft row of warm halos that swell and flare one after another.',
  thin: 'fade',
  params: {
    count: 1, gap: 1.35, H: 0.5, glowK: 1.7, fade: 1,
    lit0: 0, lit1: 0, lit2: 0, lit3: 0, lit4: 0,
    flare0: 0, flare1: 0, flare2: 0, flare3: 0, flare4: 0,
  },
  glsl: `${rowX}
${litFn}
${flareFn}
vec4 shape(vec2 uv) {
  float wx = uv.x * SIZE.x;
  float wy = uv.y * SIZE.y;
  float isFlat = (EDGE <= 0.2) ? 1.0 : 0.0;
  vec3 col = vec3(0.0);
  float a = 0.0;
  float dH = 1e6;
  for (int i = 0; i < 5; i++) {
    float on = step(float(i) + 0.5, p_count);
    float xi = bowlX(i);
    float lit = litOf(i);
    float fl = flareOf(i);
    float R = p_H * p_glowK * (0.4 + 0.6 * lit + 0.25 * fl) * p_fade;
    float dist = length(vec2(wx - xi, wy));
    float x = clamp(1.0 - dist / max(R, 1e-4), 0.0, 1.0);
    float cov = pow(x, 1.7) * clamp(lit * (0.85 + 0.25 * fl) * p_fade, 0.0, 1.0) * on;
    col += mix(c0, c1, x * x) * cov;
    a += cov;
    float gate = step(0.001, lit);
    dH = min(dH, dist - 0.78 * R * lit * on + (1.0 - gate) * 100.0);
  }
  if (a > 1e-4) col /= a;
  float flatA = fill(dH) * step(0.005, p_fade);
  return vec4(col, mix(min(a, 1.0), flatA, isFlat));
}`,
});

// Floor light for the row on the ground plane: a soft elliptical pool of light around each bowl and a ripple
// ring spreading out over the floor at the moment that bowl catches. On a flat style the pool grows out from
// the bowl and the ring thins to nothing instead of fading by alpha.
export const rowPool = defineShape({
  name: 'syrup-bowl-row-pool',
  about: 'Elliptical pools of light on the floor under each bowl, with a ripple ring spreading at each lighting.',
  thin: 'fade',
  params: {
    count: 1, gap: 1.35, poolR: 0.6, ringR: 0.9, fade: 1,
    lit0: 0, lit1: 0, lit2: 0, lit3: 0, lit4: 0,
    wave0: 0, wave1: 0, wave2: 0, wave3: 0, wave4: 0,
  },
  glsl: `${rowX}
${litFn}
${waveFn}
vec4 shape(vec2 uv) {
  float wx = uv.x * SIZE.x;
  float gy = uv.y * SIZE.y;
  float fade = max(p_fade, 1e-3);
  float isFlat = (EDGE <= 0.2) ? 1.0 : 0.0;
  vec3 col = vec3(0.0);
  float wsum = 0.0;
  float a = 0.0;
  for (int i = 0; i < 5; i++) {
    float on = step(float(i) + 0.5, p_count);
    float xi = bowlX(i);
    float lit = litOf(i);
    float wp = max(waveOf(i), 0.0);
    float pr = max(p_poolR * fade * mix(1.0, lit, isFlat), 1e-3);
    vec2 qp = vec2((wx - xi) / pr, gy / (pr * 0.62));
    float ep = length(qp);
    float gp = length(vec2(qp.x / pr, qp.y / (pr * 0.62))) / max(ep, 1e-4);
    float dp = (ep - 1.0) / max(gp, 1e-4);
    float mp = fillw(dp, 0.4) * on * mix(lit * 0.85, 1.0, isFlat) * mix(fade, step(0.01, fade), isFlat);
    vec3 cp = mix(c1, c0, smoothstep(0.0, 1.0, ep));
    float rr = max(p_ringR * fade, 1e-3);
    vec2 qr = vec2((wx - xi) / rr, gy / (rr * 0.62));
    float er = length(qr);
    float gr = length(vec2(qr.x / rr, qr.y / (rr * 0.62))) / max(er, 1e-4);
    float ringFade = (1.0 - smoothstep(0.55, 1.0, wp)) * step(0.0001, wp);
    float band = 0.07 * mix(1.0, ringFade, isFlat);
    float dr = (abs(er - wp * 0.92) - band) / max(gr, 1e-4);
    float ringGate = mix(fade, step(0.01, fade) * step(0.005, ringFade), isFlat);
    float mr = fillw(dr, 0.25) * on * step(0.0001, lit) * step(0.0001, wp)
      * mix(0.95 * ringFade, 1.0, isFlat) * ringGate;
    vec3 cr = mix(c2, c0, clamp(abs(er - wp * 0.92) / max(band, 1e-4), 0.0, 1.0));
    col += cp * mp + cr * mr;
    wsum += mp + mr;
    a = max(a, max(mp, mr));
  }
  if (wsum > 1e-4) col /= wsum;
  return vec4(col, min(a, 1.0));
}`,
});

// A scalloped puff of sweet vapour for the steam volume fallback: a dense base with curling lobes above that
// breaks up as age goes from 0 to 1. c0 is the body, c1 its warm lit heart and c2 the shaded underside.
export const syrupSteam = defineShape({
  name: 'syrup-bowl-steam',
  about: 'A soft scalloped puff of sweet vapour that swells and tears as it rises.',
  params: { age: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float a = clamp(p_age, 0.0, 1.0);
  vec2 p = uv + vec2(0.0, 0.12 * a);
  float d = length(p - vec2(0.0, -0.18)) - 0.56;
  d = min(d, length(p - vec2(-0.34, 0.04)) - 0.40);
  d = min(d, length(p - vec2(0.34, 0.08)) - 0.38);
  d = min(d, length(p - vec2(-0.10, 0.36)) - 0.33);
  d = min(d, length(p - vec2(0.16, 0.54)) - 0.22);
  float n = vnoise(p * 3.0 + vec2(SEED * 13.0, 9.0 - a * 5.0));
  d += (n - 0.5) * (0.10 + 0.12 * a);
  d = max(d, length(uv * vec2(0.95, 1.0)) - 0.96);
  vec3 col = mix(c2, c0, smoothstep(0.1, 0.85, 1.0 - uv.y * 0.5 - uv.x * 0.15));
  col = mix(col, c1, (1.0 - smoothstep(0.0, 0.62, length(uv - vec2(-0.04, -0.1)))) * 0.65);
  return vec4(inked(col, d * 0.6), fillw(d, 0.85));
}`,
});
