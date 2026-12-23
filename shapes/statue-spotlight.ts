import { defineShape } from '../core/define.ts';

// A standing robed statue with a raised arm holding an orb, on a stepped plinth, lit warmly from the upper right.
// c0 is the unlit stone shade, c1 the warm lit stone and c2 the hot highlight.
export const statueFigure = defineShape({
  name: 'statue-spotlight-figure',
  about: 'A standing robed stone statue on a stepped plinth, one arm raised around an orb, warm-lit from the upper right.',
  params: { pulse: 0.8, folds: 5, shift: 0.95, dim: 1 },
  glsl: `vec4 shape(vec2 uv) {
  // Statue space: plinth base at y = 0, centre at x = 0.
  vec2 q = vec2(1.05 * uv.x, 0.45 + 1.90 * uv.y);
  float x = q.x;
  float y = q.y;
  float pulse = clamp(p_pulse, 0.0, 1.0);
  float shift = clamp(p_shift, 0.0, 2.0);
  float foldPhase = 6.283185 * PLAY;

  // ---- SDFs
  float plinthTop = 0.44;
  float plinthW = y < 0.28
    ? mix(0.64, 0.55, clamp(y / 0.28, 0.0, 1.0))
    : mix(0.55, 0.50, clamp((y - 0.28) / 0.16, 0.0, 1.0));
  float dPlinth = max(abs(x) - plinthW, max(-y, y - plinthTop));

  // Robe and torso half-width by height.
  float rw;
  if (y < plinthTop) rw = 0.405;
  else if (y < 1.18) rw = mix(0.405, 0.265, pow(clamp((y - plinthTop) / 0.74, 0.0, 1.0), 0.8));
  else if (y < 1.50) rw = mix(0.265, 0.335, smoothstep(1.18, 1.50, y));
  else if (y < 1.62) rw = mix(0.335, 0.305, smoothstep(1.50, 1.62, y));
  else rw = mix(0.305, 0.085, clamp((y - 1.62) / 0.10, 0.0, 1.0));
  float dBody = max(abs(x) - rw, max(plinthTop - y, y - 1.72));
  float dNeck = max(abs(x) - 0.080, max(1.64 - y, y - 1.88));
  float dHead = (length(vec2(x / 0.155, (y - 2.00) / 0.185)) - 1.0) * 0.155;
  float dBun = length(vec2(x, y - 2.165)) - 0.062;

  // Left arm hanging along the robe.
  vec2 pA = q - vec2(-0.325, 1.55);
  vec2 bA = vec2(-0.040, -0.53);
  float dArmL = length(pA - bA * clamp(dot(pA, bA) / dot(bA, bA), 0.0, 1.0)) - 0.074;
  // Right arm raised, holding the orb.
  vec2 pU = q - vec2(0.300, 1.55);
  vec2 bU = vec2(0.170, 0.15);
  float dUp = length(pU - bU * clamp(dot(pU, bU) / dot(bU, bU), 0.0, 1.0)) - 0.066;
  vec2 pF = q - vec2(0.470, 1.70);
  vec2 bF = vec2(0.110, 0.29);
  float dFore = length(pF - bF * clamp(dot(pF, bF) / dot(bF, bF), 0.0, 1.0)) - 0.060;
  vec2 oc = vec2(0.635, 2.095);
  float od = length(q - oc);
  float dOrb = od - 0.098;
  float dFig = min(min(min(dBody, dNeck), min(min(dHead, dBun), dArmL)), min(dUp, dFore));
  float d = min(min(dPlinth, dFig), dOrb);

  // ---- shading: warm light from the lamp side and above
  float sideAmt = clamp(shift / 1.1, 0.0, 1.0);
  float wref = y < plinthTop ? 0.62 : (y < 1.66 ? max(rw, 0.12) : 0.16);
  float sideLit = clamp(x / wref, -1.0, 1.0) * sideAmt;
  float vy = clamp((y - plinthTop) / 1.80, 0.0, 1.0);

  // Figure stone
  float litF = clamp(0.20 + 0.42 * vy + 0.30 * sideLit + 0.24 * (pulse - 0.5), 0.0, 1.0);
  vec3 stoneF = mix(c0 * 0.80, c1, smoothstep(0.14, 0.68, litF));
  stoneF = mix(stoneF, c2, smoothstep(0.64, 1.0, litF) * (0.30 + 0.70 * pulse));
  // Carved robe folds
  float foldMask = smoothstep(plinthTop, plinthTop + 0.14, y) * (1.0 - smoothstep(1.32, 1.60, y));
  float fold = 0.5 + 0.5 * cos(clamp(x / max(rw, 0.06), -1.0, 1.0) * p_folds * 3.14159 + foldPhase + 0.9 * sin(y * 4.5));
  stoneF *= 1.0 - 0.30 * fold * foldMask;
  stoneF = mix(stoneF, c2, 0.10 * (1.0 - fold) * foldMask * (0.25 + 0.75 * pulse));

  // Plinth stone: lighter cap lip, seam between blocks, square face.
  float litP = clamp(0.26 + 0.50 * clamp(y / plinthTop, 0.0, 1.0) + 0.22 * sideLit + 0.20 * (pulse - 0.5), 0.0, 1.0);
  vec3 stoneP = mix(c0 * 0.72, c1, smoothstep(0.14, 0.64, litP) * 0.9);
  stoneP = mix(stoneP, c2, (1.0 - smoothstep(0.014, 0.05, plinthTop - y)) * (0.18 + 0.32 * pulse));
  float seam = 1.0 - smoothstep(0.008, 0.034, abs(y - 0.28));
  stoneP *= 1.0 - 0.28 * seam;
  stoneP = mix(stoneP, c1, (1.0 - smoothstep(0.012, 0.045, abs(abs(x) - plinthW + 0.05))) * 0.22 * sideAmt);

  // Held orb: warm heart that brightens with each pulse.
  vec3 orbC = mix(c1, c2, (1.0 - smoothstep(0.0, 0.085, od)) * (0.35 + 0.65 * pulse));
  orbC = mix(orbC, c0 * 0.72, smoothstep(0.058, 0.098, od) * 0.5);

  vec3 col = stoneF;
  col = mix(col, stoneP, fillw(dPlinth, 0.09));
  col = mix(col, orbC, fillw(dOrb, 0.06));
  // As the lamp dies the stone falls back into its unlit tone.
  col = mix(c0 * 0.42, col, clamp(p_dim, 0.0, 1.0));
  float cov = fillw(d, 0.09);
  col = inked(col, d);

  if (EDGE > 0.2) {
    float g = halo(max(od - 0.098, 0.0), 0.11) * (0.18 + 0.55 * pulse) * clamp(p_dim, 0.0, 1.0);
    float a = max(cov, g);
    vec3 gcol = mix(c1, c2, 0.55);
    col = mix(gcol, col, cov / max(a, 0.0001));
    return vec4(col, a);
  }
  return vec4(col, cov);
}`,
});

// A tilted spotlight beam from a lamp head down to the floor: soft warm haze with bright rims in soft themes, and a
// solid shaft with two side rails and a lens in flat ones. c0 is the warm haze, c1 the hot rim and lens.
export const spotShaft = defineShape({
  name: 'statue-spotlight-beam',
  about: 'A tilted cone of spotlight from a lamp head down to the floor, with bright rims and a glowing lens.',
  params: {
    lampX: 1.05, lampY: 3.5, baseW: 1.05, topW: 0.37,
    cx: 0.2, cy: 1.8, hw: 1.5, hh: 1.95, open: 1, pulse: 0.8,
  },
  glsl: `vec4 shape(vec2 uv) {
  vec2 w = vec2(uv.x * p_hw, uv.y * p_hh) + vec2(p_cx, p_cy);
  float open = clamp(p_open, 0.0, 1.0);
  if (open < 0.001) return vec4(c0, 0.0);
  float pulse = clamp(p_pulse, 0.0, 1.0);
  float ref = max(p_hh, 0.1);
  float px = PIXEL * p_hh;
  float v = clamp(w.y / max(p_lampY, 0.1), 0.0, 1.0);
  float midX = p_lampX * v;
  float halfW = mix(p_baseW, p_topW, v) * open;
  float across = (w.x - midX) / max(halfW, 0.001);
  float lampR = (0.04 + 0.36 * p_topW) * open;
  vec2 lp = vec2(p_lampX, p_lampY);
  float od = length(w - lp);
  float dLamp = od - lampR;

  if (EDGE <= 0.2) {
    // Flat styles: solid shaft, two thin side rails and a lens, like cut paper.
    float shaftW = halfW * (0.32 + 0.36 * pulse);
    float dShaft = max(abs(w.x - midX) - shaftW, max(-w.y, w.y - p_lampY * 0.95));
    float covS = fillw(dShaft / ref, 0.10);
    float railW = max(halfW * 0.13, px * 0.9);
    float dBand = abs(abs(w.x - midX) - (halfW - railW * 0.5)) - railW * 0.5;
    float dRail = max(dBand, max(-w.y, w.y - p_lampY * 0.96));
    float covR = fillw(dRail / ref, 0.08) * step(0.06, open) * step(shaftW + railW * 0.7, halfW);
    vec3 col = mix(c0, c1, 0.12 + 0.40 * pulse);
    float a = covS;
    vec3 cRail = mix(c0, c1, 0.50 + 0.30 * pulse);
    col = mix(col, cRail, covR);
    a = max(a, covR);
    float mLamp = fillw(dLamp / ref, 0.12);
    vec3 cLamp = mix(c2, c1, smoothstep(lampR * 0.35, lampR, od));
    cLamp = inked(cLamp, dLamp / ref);
    col = mix(col, cLamp, mLamp);
    a = max(a, mLamp);
    return vec4(col, a);
  }

  float dCone = max(abs(w.x - midX) - halfW, max(-w.y, w.y - p_lampY));
  float cov = fillw(dCone / ref, 0.12);
  float rim = pow(smoothstep(0.50, 0.97, abs(across)), 2.0);
  float body = (0.30 + 0.28 * (1.0 - v)) * (0.80 + 0.20 * exp(-across * across * 1.5));
  float topFade = 1.0 - 0.78 * smoothstep(0.84, 0.995, v);
  float pf = 0.50 + 0.50 * pulse;
  float aCone = cov * topFade * pf * clamp(body + 0.44 * rim, 0.0, 1.0);
  vec3 cCone = mix(c0, c1, clamp(0.10 + 0.34 * rim + 0.20 * (1.0 - v) * pulse, 0.0, 0.86));

  // Bright lamp lens with a soft bloom.
  float mLamp = 1.0 - smoothstep(lampR * 0.50, lampR, od);
  float gLamp = halo(max(dLamp, 0.0) / ref, 0.34) * (0.28 + 0.55 * pulse);
  vec3 cLamp = mix(c1, c2, mLamp);
  float aLamp = max(mLamp * (0.78 + 0.22 * pulse), gLamp);
  float a = max(aCone * 0.95, aLamp);
  vec3 col = mix(cCone, cLamp, clamp(aLamp / max(a, 0.001) * 0.85, 0.0, 1.0));
  float guard = (1.0 - smoothstep(0.90, 0.99, abs(uv.x))) * (1.0 - smoothstep(0.90, 0.99, abs(uv.y)));
  return vec4(col, a * guard);
}`,
});

// A broad warm glow behind the statue. c0 the outer dusk tone, c1 the gold body, c2 the hot heart.
export const warmHalo = defineShape({
  name: 'statue-spotlight-halo',
  about: 'A broad warm halo that swells and dims behind the lit statue.',
  params: { pulse: 0.8 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float pulse = clamp(p_pulse, 0.0, 1.0);
  float pf = 0.42 + 0.58 * pulse;
  if (EDGE <= 0.2) {
    float cov = fillw((r - 0.88) / 0.88, 0.16);
    vec3 col = c0;
    col = mix(col, c1, 1.0 - step(0.64 + 0.05 * pulse, r));
    col = mix(col, c2, 1.0 - step(0.30 + 0.05 * pulse, r));
    return vec4(col, cov);
  }
  float guard = 1.0 - smoothstep(0.90, 0.995, r);
  float inner = pow(max(0.0, 1.0 - r), 1.5) * 0.46;
  float band = smoothstep(0.34, 0.56, r) * (1.0 - smoothstep(0.80, 0.96, r)) * 0.30;
  float a = (inner + band) * pf * guard;
  vec3 col = mix(c1, c0, smoothstep(0.34, 0.62, r));
  col = mix(col, c2, (1.0 - smoothstep(0.08, 0.34, r)) * (0.25 + 0.45 * pulse));
  return vec4(col, a);
}`,
});

// A round pool of warm spotlight on the floor. c0 outer dusk rim, c1 gold body, c2 hot centre.
export const groundPool = defineShape({
  name: 'statue-spotlight-pool',
  about: 'A round pool of warm spotlight on the floor, brighter and hotter at its heart with a softer rim.',
  params: { pulse: 0.8, radius: 0.86 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float R = clamp(p_radius, 0.2, 0.94);
  float pulse = clamp(p_pulse, 0.0, 1.0);
  if (EDGE <= 0.2) {
    float cov = fillw((r - R) / R, 0.12);
    vec3 col = c0;
    col = mix(col, c1, 1.0 - step(R * 0.82, r));
    col = mix(col, c2, 1.0 - step(R * (0.28 + 0.10 * pulse), r));
    return vec4(col, cov);
  }
  float guard = 1.0 - smoothstep(0.92, 0.995, r);
  float rn = r / max(R, 0.001);
  float body = 1.0 - smoothstep(R * 0.22, R * 1.02, r);
  float core = exp(-pow(r / (R * 0.42), 2.0));
  float rim = smoothstep(R * 0.60, R * 0.94, r) * (1.0 - smoothstep(R * 0.94, R * 1.02, r));
  float pf = 0.50 + 0.50 * pulse;
  float a = clamp((body * 0.56 + rim * 0.40 + core * 0.28) * pf, 0.0, 0.94) * guard;
  vec3 col = mix(c1, c0, smoothstep(0.42, 0.78, rn) * 0.92);
  col = mix(col, c2, clamp(core * (0.24 + 0.42 * pulse), 0.0, 0.8));
  return vec4(col, a);
}`,
});

// An expanding ring of warm light rolling outward across the floor on each pulse. c0 the outer band, c1 the hot crest.
export const pulseRing = defineShape({
  name: 'statue-spotlight-ring',
  about: 'An expanding ring of warm light rolling outward across the floor from the statue base.',
  params: { radius: 0.5, width: 0.1, alpha: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float rad = clamp(p_radius, 0.02, 0.98);
  float w = max(p_width, 0.0);
  float fade = clamp(p_alpha, 0.0, 1.0);
  if (w < 0.004 || fade <= 0.004) return vec4(c0, 0.0);
  float d = abs(r - rad) - w;
  if (EDGE <= 0.2) {
    float cov = stroke(r - rad, w) * step(0.032, w);
    vec3 col = mix(c0, c1, 0.15 + 0.35 * fade);
    return vec4(col, cov);
  }
  float guard = 1.0 - smoothstep(0.93, 0.995, r);
  float band = stroke(d, w);
  float glow = halo(max(d, 0.0), w * 2.4);
  float crest = 1.0 - smoothstep(0.0, max(w, 0.001), abs(r - rad));
  float a = clamp(band * 0.85 + glow * 0.32, 0.0, 0.9) * fade * guard;
  vec3 col = mix(c0, c1, crest * 0.55);
  return vec4(col, a);
}`,
});
