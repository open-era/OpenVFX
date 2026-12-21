import { defineShape } from '../core/define.ts';

const ELL = `float sdEll(vec2 p, vec2 c, vec2 r, float a) {
  vec2 q = rot2(-a) * (p - c);
  return (length(q / r) - 1.0) * min(r.x, r.y);
}
float sdCap(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}
`;

// An otter's head and shoulders surfacing in dark water, seen from above and facing +x. `lift` is how far
// the head has risen out of the water (the waterline crosses the neck), `turn` swings the muzzle and ears
// and `bob` ripples the waterline, whiskers and wet fur. The body behind the waterline is dim and sunken;
// the part above it is rimmed bright on its far side as if lit from behind.
export const backlitOtter = defineShape({
  name: 'backlit-otter',
  about: 'An otter head and shoulders breaking dark water from above, rim-lit from behind with whiskers and a foam collar.',
  params: { lift: 0, turn: 0, bob: 0 },
  glsl: `${ELL}vec4 shape(vec2 uv) {
  vec2 p = uv * 0.86;
  float lift = p_lift;
  float l = clamp(lift, 0.0, 1.0);
  float bob = p_bob;
  vec2 hp = rot2(-0.34 * p_turn) * (p - vec2(0.04, 0.0)) + vec2(0.04, 0.0);
  float dHead = sdEll(hp, vec2(0.09, 0.0), vec2(0.285, 0.245), 0.0);
  float dBridge = sdEll(hp, vec2(0.27, -0.01), vec2(0.21, 0.165), 0.0);
  float dMuz = sdEll(hp, vec2(0.455, -0.03), vec2(0.215, 0.125), -0.06);
  float dNose = sdEll(hp, vec2(0.648, -0.032), vec2(0.076, 0.060), -0.05);
  float dEarU = sdEll(hp, vec2(-0.056, 0.246), vec2(0.100, 0.086), 0.28);
  float dEarD = sdEll(hp, vec2(-0.056, -0.240), vec2(0.100, 0.086), -0.28);
  float dNeck = sdEll(p, vec2(-0.30, 0.02), vec2(0.40, 0.262), -0.05);
  float dBack = sdEll(p, vec2(-0.60, 0.0), vec2(0.24, 0.185), 0.0);
  float head = min(min(dHead, dBridge), min(dMuz, min(dNose, min(dEarU, dEarD))));
  float dBody = min(head, min(dNeck, dBack));

  // The waterline runs across the neck and retreats as the head lifts out.
  float wave = 0.030 * sin(13.0 * p.y + 3.0 * bob) + 0.012 * sin(27.0 * p.y - 2.0 * bob + 0.7);
  float wl = 0.84 - 1.40 * l + wave;
  float wlLine = wl - p.x;
  float em = fillw(wlLine, 0.20);

  float underVis = smoothstep(-0.35, 0.02, lift);
  float dU = dBody + 0.14 + 0.28 * (1.0 - underVis);
  float dFinal = mix(dU, dBody, em);

  // Deep water hide below, backlit fur above, brighter toward the far (+y) side.
  vec3 under = mix(c1 * 0.56, c0 * 0.26, 0.14 + 0.12 * sin(15.0 * p.y + 6.0 * p.x + 3.0 * bob));
  float furMix = 0.02 + 0.80 * smoothstep(0.00, 0.28, hp.y);
  vec3 fur = mix(c1, c0, furMix);
  float streak = 0.5 + 0.5 * sin(44.0 * hp.y + 7.0 * hp.x);
  fur = mix(fur, c1 * 0.80, 0.24 * smoothstep(0.52, 0.94, streak));
  fur = mix(fur, mix(c0, c2, 0.32), fillw(sdEll(hp, vec2(0.43, -0.085), vec2(0.20, 0.075), -0.05), 0.2) * 0.45);
  float earIn = min(sdEll(hp, vec2(-0.054, 0.246), vec2(0.058, 0.050), 0.28), sdEll(hp, vec2(-0.054, -0.240), vec2(0.058, 0.050), -0.28));
  fur = mix(fur, c1 * 0.72, fillw(earIn, 0.08));
  fur = mix(fur, c0, fillw(sdEll(hp, vec2(0.05, 0.10), vec2(0.14, 0.06), 0.1), 0.15) * 0.30);
  fur = mix(fur, INK, fillw(dNose, 0.07));
  fur = mix(fur, c2, fillw(length(hp - vec2(0.668, -0.008)) - 0.019, 0.03) * 0.90);
  float eye = min(length(vec2((hp.x - 0.285) * 0.66, hp.y - 0.122)), length(vec2((hp.x - 0.285) * 0.66, hp.y + 0.122))) - 0.058;
  fur = mix(fur, INK, fillw(eye, 0.09));
  float glint = min(length(hp - vec2(0.302, 0.140)), length(hp - vec2(0.302, -0.104))) - 0.022;
  fur = mix(fur, c2, fillw(glint, 0.03) * 0.95);
  float topness = clamp(0.90 * smoothstep(-0.16, 0.30, hp.y) + 0.55 * smoothstep(0.40, 0.66, hp.x), 0.0, 1.0);
  float rim = stroke(dFinal, 0.092) * topness;
  vec3 above = mix(fur, c2, clamp(rim, 0.0, 1.0) * 0.92);
  float beads = min(min(length(hp - vec2(0.16, 0.145)) - 0.030, length(hp - vec2(-0.02, 0.120)) - 0.024),
    min(length(hp - vec2(0.30, 0.085)) - 0.020, length(hp - vec2(0.20, 0.090)) - 0.015));
  above = mix(above, c2, fillw(beads, 0.05) * 0.82);

  // Foam collar where the body breaks the water.
  float dFoam = max(abs(wlLine) - 0.065, dBody - 0.095);
  float foamSpeck = 0.70 + 0.30 * cos(14.0 * p.y + 5.0 * bob);
  float inFoam = fillw(dFoam, 0.05) * foamSpeck;
  // Whiskers fanning from both sides of the muzzle.
  float ww = max(0.022, 1.2 * PIXEL);
  float wh = sdCap(hp, vec2(0.50, 0.062), vec2(0.86, 0.21 + 0.04 * sin(4.0 * bob + 0.5)), ww, 0.006);
  wh = min(wh, sdCap(hp, vec2(0.51, 0.090), vec2(0.92, 0.33), ww, 0.006));
  wh = min(wh, sdCap(hp, vec2(0.50, -0.090), vec2(0.86, -0.22 - 0.04 * sin(4.0 * bob)), ww, 0.006));
  wh = min(wh, sdCap(hp, vec2(0.51, -0.118), vec2(0.92, -0.34), ww, 0.006));

  vec3 col = mix(under, above, em);
  col = mix(col, c2, fillw(wh, ww * 1.8) * em * 0.95);
  col = mix(col, c2, clamp(inFoam, 0.0, 1.0) * 0.92);
  col = inked(col, dFinal);
  float dAll = min(dFinal, min(dFoam, wh));
  return vec4(col, fillw(dAll, 0.27));
}`,
});

// A low backlight lying on dark water: broken wavy glare streaks across the far side, a hot heart inside
// them, and reflection dashes and glints trailing toward the viewer. `open` shrinks everything to nothing,
// `shimmer` ripples the light and `reach` sets how far the trailing dashes extend.
export const pondGlare = defineShape({
  name: 'pond-glare',
  about: 'Broken gold glare streaks on dark water with a hot heart and shimmering reflection dashes trailing toward the viewer.',
  params: { shimmer: 0, open: 1, reach: 0.8 },
  glsl: `float dashRow(vec2 p, float yc, float halfT, float lanes, float salt, float wob, float ph) {
  float rowY = yc + wob * 0.035 * sin(7.5 * p.x + ph);
  float lx = (p.x + 1.0) * 0.5 * lanes;
  float li = floor(lx);
  float bx = (lx - li - 0.5) * (2.0 / lanes);
  float r = hash21(vec2(li, salt));
  float hl = 0.05 + 0.10 * r;
  vec2 dq = abs(vec2(bx, p.y - rowY)) - vec2(hl, halfT);
  return length(max(dq, 0.0)) + min(max(dq.x, dq.y), 0.0);
}
vec4 shape(vec2 uv) {
  vec2 p = uv;
  float op = clamp(p_open, 0.0, 1.0);
  float sh = p_shimmer;
  float reach = clamp(p_reach, 0.0, 1.0);
  float dead = 0.2 * (1.0 - op);
  // Three staggered rows of broken glare streaks across the far water.
  float dA = dashRow(p, 0.54, 0.105 * op, 4.0, 11.3, 1.0, 1.6 * sh) + dead;
  float dB = dashRow(p, 0.46, 0.050 * op, 6.0, 5.7, 1.3, -2.1 * sh + 0.8) + dead;
  float dC = dashRow(p, 0.31, 0.070 * op, 5.0, 9.1, 0.8, 2.6 * sh + 2.0) + dead;
  float dD = dashRow(p, 0.70, 0.045 * op, 3.0, 3.3, 1.6, 3.3 * sh + 1.1) + dead;
  // Broken reflection dashes trailing from the glare toward the viewer.
  float lanes = 7.0;
  float lx = (p.x + 1.0) * 0.5 * lanes;
  float li = floor(lx);
  float bx = (lx - li - 0.5) * (2.0 / lanes);
  float rnd = hash21(vec2(li, 7.31));
  float br = hash21(vec2(li, 3.17));
  float top = 0.22 - 0.07 * rnd;
  float breathe = 0.70 + 0.30 * sin(5.0 * sh + rnd * 13.0);
  float len = (0.34 + 0.60 * rnd) * reach * (0.40 + 0.60 * op) * breathe;
  float y = top - p.y;
  float sw = max(0.030, 1.1 * PIXEL) * (0.65 + 0.55 * rnd);
  float small = 1.0 - step(0.10, len);
  float dS1 = length(vec2(bx, y - clamp(y, 0.0, len * 0.40))) - sw + small + dead;
  float dS2 = length(vec2(bx, y - clamp(y, len * 0.54, len))) - sw + small + dead;
  float dStreak = min(dS1, dS2);
  // Breathing glints riding the heart of the glare.
  float gp = 0.55 + 0.45 * sin(6.0 * sh + rnd * 20.0);
  float rr = (0.032 + 0.020 * br) * op;
  float dGlint = length(vec2(bx, p.y - (0.46 + 0.10 * (rnd - 0.5)))) - rr * (0.65 + 0.35 * gp) + dead;
  float aA = fillw(dA, 0.50);
  float aB = fillw(dB, 0.25);
  float aC = fillw(dC, 0.35);
  float aD = fillw(dD, 0.20);
  float aStreak = fillw(dStreak, 0.10);
  float aGlint = fillw(dGlint, 0.08);
  vec3 col = c1;
  col = mix(col, mix(c0, c1, 0.50), clamp(aC, 0.0, 1.0));
  col = mix(col, c1, clamp(aA, 0.0, 1.0));
  col = mix(col, c2, clamp(aD, 0.0, 1.0));
  col = mix(col, c2, clamp(aB, 0.0, 1.0));
  col = mix(col, mix(c0, c2, 0.35 + 0.55 * br), clamp(aStreak, 0.0, 1.0));
  col = mix(col, c2, clamp(aGlint * 0.9, 0.0, 1.0));
  float a = max(max(aA, max(aB, aC)), max(max(aD, aStreak), aGlint));
  return vec4(col, a);
}`,
});
