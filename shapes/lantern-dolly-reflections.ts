import { defineShape } from '../core/define.ts';

// Shared perspective rig: lantern i (0 nearest .. count-1 farthest) sits on a receding waterline at depth
// factor fi. q is its projected proximity (1 at the near camera, shrinking as the row recedes and the dolly
// pulls back), so its size, its reflection length and its reddening all follow the same number.
const RIG = `
float ldrQ(float i) {
  float fi = i / max(1.0, p_count - 1.0);
  return 1.0 / ((1.0 + p_depth * fi) * (1.0 + p_dolly));
}
vec2 ldrBase(float q) {
  return vec2(1.0, 0.42) + vec2(-1.38, -0.32) * q;
}
`;

// Broken columns of reflected light below each lantern: wave bands shorten toward the tip and redden with
// distance and with every step the dolly pulls back. Loops run a fixed seven steps and mask with factors, so
// fragment derivatives stay valid on every GPU.
export const dollyStreaks = defineShape({
  name: 'lantern-dolly-reflections',
  about: 'Broken columns of reflected lantern light on water that shorten and turn red as the row recedes.',
  params: {
    count: 4, depth: 2.1, size: 1.1, streak: 1, dolly: 0, redden: 1, waveAmp: 1, waveFreq: 1, vis: 1,
  },
  glsl: `${RIG}
vec4 shape(vec2 uv) {
  vec3 col = vec3(0.0);
  float alpha = 0.0;
  for (int k = 0; k < 7; k++) {
    float i = float(k);
    float alive = 1.0 - step(p_count - 0.5, i);
    float q = ldrQ(i);
    vec2 base = ldrBase(q);
    float r = 0.20 * p_size * q;
    float L = 0.58 * p_streak * p_size * q * p_vis;
    float live = alive * step(0.004, L);
    float W = r * 1.12;
    vec2 rel = uv - base;
    float below = -rel.y;
    float inside = step(0.0, below) * step(below, L);
    float d = clamp(below / max(L, 0.004), 0.0, 1.0);
    float taper = mix(1.0, 0.22, pow(d, 0.8));
    float rows = 3.0 + floor(p_waveFreq * 3.2 * (0.35 + 0.65 * q) + 0.5);
    float row = d * rows;
    float ci = floor(row);
    float fr = row - ci;
    float h1 = hash21(vec2(ci + i * 17.3 + PLAY * 37.0, SEED * 9.0 + 3.1));
    float duty = 0.42 + 0.34 * h1;
    float h2 = hash21(vec2(ci * 1.7 + i * 5.3 + 2.0, PLAY * 23.0 + SEED * 4.0));
    float cell = L / rows;
    float drift = (h2 - 0.5) * 0.44 * W * taper
      + p_waveAmp * 0.10 * W * sin(d * 15.0 + p_dolly * 2.5 + i * 2.1 + PLAY * 6.28);
    float halfLen = W * taper * (0.48 + 0.46 * h1);
    float dx = abs(rel.x - drift) - halfLen;
    float halfThick = cell * (0.20 + 0.18 * h2);
    halfThick = max(halfThick, PIXEL * 0.62);
    float dy = abs((fr - duty * 0.5) * cell) - halfThick;
    float dBand = max(dx, dy);
    float cov = fillw(dBand, max(halfThick * 1.1, 0.006));
    float glow = EDGE > 0.2 ? EDGE * 0.55 * halo(max(dBand, 0.0), max(halfThick * 2.0, 0.012)) * (0.35 + 0.65 * (1.0 - d)) : 0.0;
    float a = max(cov, glow) * live * inside;
    float hot = (1.0 - smoothstep(0.0, 0.62, d)) * (0.35 + 0.65 * q);
    vec3 bandCol = mix(c1, c0, hot * (0.55 + 0.35 * h1));
    float rb = clamp(p_redden * (0.10 + 1.35 * (1.0 - q)), 0.0, 1.3);
    float mixR = clamp(rb * (0.65 + 0.55 * d), 0.0, 1.0);
    bandCol = mix(bandCol, c2, mixR);
    if (a > alpha) { alpha = a; col = bandCol; }
  }
  return vec4(col, alpha);
}`,
});

// The lantern heads themselves: small pleated paper lanterns standing on the receding waterline.
export const dollyLanterns = defineShape({
  name: 'lantern-dolly-lanterns',
  about: 'Pleated paper lanterns standing on the waterline, shrinking as the row recedes.',
  params: {
    count: 4, depth: 2.1, size: 1.1, streak: 1, dolly: 0, redden: 1, waveAmp: 1, waveFreq: 1, vis: 1,
  },
  glsl: `${RIG}
vec4 shape(vec2 uv) {
  vec3 col = vec3(0.0);
  float alpha = 0.0;
  for (int k = 0; k < 7; k++) {
    float i = float(k);
    float alive = 1.0 - step(p_count - 0.5, i);
    float q = ldrQ(i);
    vec2 base = ldrBase(q);
    float r = 0.20 * p_size * q * p_vis;
    float live = alive * step(0.004, r);
    vec2 lp = (uv - base) / max(r, 0.004);
    float h = (lp.y - 1.02) / 0.72;
    float hw = 0.60 * (1.0 - 0.26 * h * h);
    float dBody = max(abs(lp.x) - hw, abs(h) - 1.0) * r;
    float dTop = max(abs(lp.x) - 0.22, abs(lp.y - 1.79) - 0.075) * r;
    float dKnob = (length(lp - vec2(0.0, 1.92)) - 0.095) * r;
    float dBot = max(abs(lp.x) - 0.26, abs(lp.y - 0.27) - 0.075) * r;
    float dTassel = max(abs(lp.x) - 0.045, abs(lp.y - 0.05) - 0.17) * r;
    float dFrame = min(min(dTop, dKnob), min(dBot, dTassel));
    float d = min(dBody, dFrame);
    float cov = fillw(d, max(r * 0.85, 0.012)) * live;
    float rh = clamp(1.0 - q, 0.0, 1.0);
    float rb = clamp(p_redden * (0.10 + 0.95 * rh), 0.0, 1.2);
    float flame = 1.0 - smoothstep(0.0, 1.0, length((lp - vec2(0.0, 1.02)) / vec2(0.27, 0.42)));
    float pleat = abs(fract(lp.x * 3.4 + 0.5) - 0.5);
    float rib = (1.0 - smoothstep(0.0, 0.16, abs(h))) + (1.0 - smoothstep(0.0, 0.16, abs(abs(h) - 0.58)));
    vec3 paper = mix(c0, c1, 0.25 + 0.42 * smoothstep(0.25, 1.0, abs(h)) + 0.22 * smoothstep(0.10, 0.42, pleat));
    paper = mix(paper, c1, clamp(0.28 * rib + 0.34 * rb, 0.0, 0.6));
    paper = mix(paper, c2, 0.88 * flame);
    vec3 paint = mix(paper, c1, step(dFrame, dBody));
    if (cov > alpha) { alpha = cov; col = inked(paint, d * 1.8); }
  }
  return vec4(col, alpha);
}`,
});

// Soft glow around each lantern in soft themes; a solid coloured ring around it in flat themes.
export const dollyHalos = defineShape({
  name: 'lantern-dolly-halos',
  about: 'Glow around each lantern: soft light in soft themes and a solid ring in flat ones.',
  params: {
    count: 4, depth: 2.1, size: 1.1, streak: 1, dolly: 0, redden: 1, waveAmp: 1, waveFreq: 1, vis: 1,
  },
  glsl: `${RIG}
vec4 shape(vec2 uv) {
  vec3 col = vec3(0.0);
  float alpha = 0.0;
  for (int k = 0; k < 7; k++) {
    float i = float(k);
    float alive = 1.0 - step(p_count - 0.5, i);
    float q = ldrQ(i);
    vec2 base = ldrBase(q);
    float r = 0.20 * p_size * q * p_vis;
    float live = alive * step(0.004, r);
    vec2 ctr = base + vec2(0.0, r * 1.02);
    vec2 lp = (uv - ctr) / max(r, 0.004);
    float dist = length(lp);
    float rh = clamp(1.0 - q, 0.0, 1.0);
    float rb = clamp(p_redden * (0.15 + 1.0 * rh), 0.0, 1.2);
    float rad = 1.55 + 0.25 * rh;
    float aSoft = halo(dist, rad) * 0.55 * (0.75 + 0.25 * q);
    float ringD = abs(dist - 0.98) - 0.085;
    float aFlat = fillw(ringD * r, max(r * 0.5, 0.012));
    vec3 hcSoft = mix(c1, c2, (1.0 - smoothstep(0.0, 1.3, dist)) * 0.45);
    hcSoft = mix(hcSoft, c0, clamp(rb * 0.6, 0.0, 0.85));
    vec3 hcFlat = mix(c1, c0, clamp(rb * 0.85, 0.0, 1.0));
    hcFlat = mix(hcFlat, c2, 0.30 * smoothstep(0.45, 0.98, dist));
    float a = (EDGE > 0.2 ? aSoft : aFlat) * live;
    vec3 hc = EDGE > 0.2 ? hcSoft : hcFlat;
    if (a > alpha) { alpha = a; col = hc; }
  }
  return vec4(col, alpha);
}`,
});
