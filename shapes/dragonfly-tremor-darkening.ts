// Custom shapes for nature.dragonfly-tremor-darkening: a whole dragonfly (top-down body, four veined wings) that
// shudders in place while a dark patina creeps over it, plus its trembling air arcs and a dying heart-light.
import { defineShape } from '../core/define.ts';

/** Top-down dragonfly body: head with two compound eyes, plated thorax, long segmented abdomen, six bent legs. */
export const dragonflyBody = defineShape({
  name: 'dragonfly-tremor-body',
  about: 'A top-down dragonfly body with compound eyes, plated thorax, segmented abdomen and six legs, shivering as dark rot creeps up from the tail.',
  params: {
    dark: 0,
    shiver: 0,
    phase: 0,
  },
  glsl: `float segDist(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0.0, 1.0);
  return length(pa - ba * h);
}

vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = uv.y;

  // Whole-body shiver: a small lateral shear and edge wobble that follows the layer phase.
  float shear = p_shiver * 0.032 * sin(p_phase + y * 2.4 + PLAY * 4.0);
  float wob = p_shiver * 0.011 * sin(y * 17.0 + p_phase * 2.0);
  float xx = x - shear * (y - 0.22) - wob;

  // Segmented body silhouette: rounded head, broad thorax, tapered abdomen ending in a small rounded tip.
  float dHead = (length(vec2(xx / 0.245, (y - 0.66) / 0.160)) - 1.0) * 0.160;
  float dEyeR = length(vec2(xx - 0.170, y - 0.695)) - 0.112;
  float dEyeL = length(vec2(xx + 0.170, y - 0.695)) - 0.112;
  float dEyes = min(dEyeR, dEyeL);
  float dThorax = (length(vec2(xx / 0.140, (y - 0.36) / 0.205)) - 1.0) * 0.140;

  float tail = clamp((0.24 - y) / 1.08, 0.0, 1.0);
  float halfW = mix(0.078, 0.024, pow(tail, 0.86)) + 0.0050 * sin(tail * 30.0);
  float dAbd = max(abs(xx) - halfW, max(y - 0.25, -0.85 - y));
  float dTip = length(vec2(xx, y + 0.85)) - 0.030;
  dAbd = min(dAbd, dTip);
  float dSil = min(min(dHead, dThorax), min(dAbd, dEyes));

  // Six thin bent legs fanning out from the thorax (mirrored across the body axis).
  vec2 pr = vec2(abs(xx), y);
  float dLeg = segDist(pr, vec2(0.11, 0.47), vec2(0.285, 0.56));
  dLeg = min(dLeg, segDist(pr, vec2(0.285, 0.56), vec2(0.385, 0.47)));
  dLeg = min(dLeg, segDist(pr, vec2(0.13, 0.39), vec2(0.325, 0.40)));
  dLeg = min(dLeg, segDist(pr, vec2(0.325, 0.40), vec2(0.430, 0.28)));
  dLeg = min(dLeg, segDist(pr, vec2(0.11, 0.31), vec2(0.285, 0.25)));
  dLeg = min(dLeg, segDist(pr, vec2(0.285, 0.25), vec2(0.365, 0.13)));
  float dLimb = dLeg - 0.013;

  // Darkening front creeping from the tail tip up toward the head, fingering along noisy blotches.
  float bn = vnoise(vec2(xx * 9.0 + PLAY * 4.0, y * 7.5 - PLAY * 2.0));
  float front = -0.92 + 2.55 * p_dark;
  float darkAmt = clamp((front - y + (bn - 0.5) * 0.36) * 4.5, 0.0, 1.0) * smoothstep(0.0, 0.12, p_dark);

  // Abdomen: chitin plates with dark segment creases and a faint dorsal ridge.
  float crease = 1.0 - smoothstep(0.0, 0.24, abs(fract(tail * 9.0 + 0.5) - 0.5));
  float ridge = exp(-pow(abs(xx / (halfW * 0.70 + 0.002)), 2.0));
  vec3 abdCol = mix(c0, c1, clamp(0.36 + 0.52 * crease, 0.0, 1.0));
  abdCol = mix(abdCol, c2, (0.13 + 0.20 * ridge) * (1.0 - 0.60 * crease));
  abdCol *= 0.84 + 0.20 * ridge;

  // Thorax: mottled sclerites catching light along the upper back.
  float tn = vnoise(vec2(xx * 12.0 + PLAY * 5.0, y * 12.0 + 2.0));
  vec3 thCol = mix(c0, c1, 0.28 + 0.42 * tn);
  thCol = mix(thCol, c2, 0.22 * smoothstep(0.60, 0.92, tn) * smoothstep(0.10, 0.52, y));
  thCol *= 0.86 + 0.26 * smoothstep(-0.20, 0.22, y - 0.36);

  // Head between the eyes.
  vec3 headCol = mix(c0, c1, 0.22 + 0.34 * (1.0 - smoothstep(0.52, 0.70, y)));

  // Large compound eyes: glossy spheres with a tiny facet shimmer and a highlight that dies in the rot.
  float ee = min(length(vec2(xx - 0.170, y - 0.695)), length(vec2(xx + 0.170, y - 0.695))) / 0.112;
  vec3 eyeCol = mix(c2, c0, 0.30 * (1.0 - smoothstep(0.25, 1.0, ee)));
  eyeCol *= 0.86 + 0.18 * vnoise(vec2(xx * 40.0 + PLAY * 2.0, y * 40.0));
  float glR = (1.0 - smoothstep(0.0, 0.036, length(vec2(xx - 0.170 + 0.038, y - 0.695 - 0.040))));
  float glL = (1.0 - smoothstep(0.0, 0.036, length(vec2(xx + 0.170 + 0.038, y - 0.695 - 0.040))));
  float glint = max(glR, glL) * (1.0 - 0.82 * darkAmt);
  eyeCol = mix(eyeCol, mix(c2, c0, 0.75), 0.85 * glint);
  eyeCol = inked(eyeCol, dEyes);

  vec3 col = c0;
  col = mix(col, abdCol, fillw(dAbd, 0.10));
  col = mix(col, thCol, fillw(dThorax, 0.12));
  col = mix(col, headCol, fillw(dHead, 0.12));
  col = mix(col, eyeCol, fillw(dEyes, 0.08));

  // Dark patina recolours everything it has crept over.
  vec3 darkCol = mix(c1 * 0.46, c0 * 0.22, 0.25 + 0.50 * bn);
  darkCol *= 0.84 + 0.24 * bn;
  col = mix(col, darkCol, darkAmt * 0.90);

  vec3 bodyCol = inked(col, dSil);

  vec3 legCol = mix(c1 * 0.86, c1 * 0.42, darkAmt);
  legCol = inked(legCol, dLimb);

  float covBody = fillw(dSil, 0.16);
  float covLimb = fillw(dLimb, 0.05);
  float a = max(covBody, covLimb);
  vec3 outCol = mix(legCol, bodyCol, covBody);
  return vec4(outCol, clamp(a, 0.0, 1.0));
}`,
});

/**
 * Four veined dragonfly wings spread top-down from the thorax: a fore- and hindwing per side with costal spars,
 * cross-vein lattice, pterostigma cells and a sweeping sheen, fluttering and darkening from the tips inward.
 */
export const dragonflyWings = defineShape({
  name: 'dragonfly-tremor-wings',
  about: 'Four translucent veined dragonfly wings spread from the thorax, fluttering as they darken from the tips toward their roots.',
  params: {
    dark: 0,
    flutter: 0,
    spread: 1,
    veins: 1,
    sheen: 0.5,
    shiver: 0,
    phase: 0,
  },
  glsl: `vec4 wingOne(vec2 q, float rootX, float rootY, float ang, float len, float halfW, vec3 baseCol, vec3 veinCol) {
  float ca = cos(ang);
  float sa = sin(ang);
  vec2 dv = q - vec2(rootX, rootY);
  float along = dv.x * ca + dv.y * sa;
  float across = -dv.x * sa + dv.y * ca;
  // Slight bow so the membrane does not read as a rigid ruler.
  across -= 0.022 * along * along / max(len, 0.2);
  float s = clamp(along / max(len, 0.1), 0.0, 1.0);
  float prof = pow(max(sin(3.14159265 * pow(max(s, 0.0), 0.82)), 0.0), 0.62);
  float w = halfW * prof * (0.86 + 0.14 * s);
  float ripple = p_shiver * 0.011 * sin(along * 22.0 + p_phase * 2.0 + p_flutter * 4.0);
  float dEnd = max(-along, along - len);
  float dWing = max(abs(across + ripple) - w, dEnd);
  float cov = fillw(dWing, 0.16);
  if (cov <= 0.002) return vec4(c0, 0.0);

  // Vein lattice: two longitudinal veins plus cross-veins spaced by p_veins, and a thicker leading costal spar.
  float vN = across / max(w, 0.014);
  float dLong = abs(fract(vN * 2.0) - 0.5) / 2.0 * w;
  float cFreq = 7.0 + 5.0 * p_veins;
  float dCross = abs(fract(s * cFreq) - 0.5) / cFreq * len;
  float dVein = min(dLong, dCross) - 0.010;
  float covVein = fillw(max(dVein, dWing + 0.008), 0.07);
  float dSpar = max(abs(across - w * 0.80) - 0.016, dWing);
  float covSpar = fillw(dSpar, 0.08);

  // Pterostigma: the small paired cell near each leading wingtip.
  float sx = 0.76;
  float pW = halfW * pow(max(sin(3.14159265 * pow(sx, 0.82)), 0.0), 0.62) * (0.86 + 0.14 * sx);
  vec2 stigP = vec2((along - len * sx) / max(len * 0.085, 0.001), (across - pW * 0.60) / max(halfW * 0.115, 0.001));
  float dStig = max((length(stigP) - 1.0) * max(halfW * 0.10, 0.006), dWing + 0.006);
  float covStig = fillw(dStig, 0.06);

  float flatMode = step(EDGE, 0.2);
  float sheenBand = exp(-pow(abs((s - p_sheen) / 0.34), 2.0));
  float shimmer = 0.55 + 0.45 * sin(s * 10.0 + vN * 4.5 + p_phase + PLAY * 5.0);
  float irid = clamp(sheenBand * (0.55 + 0.45 * shimmer) * (0.65 + 0.45 * p_sheen), 0.0, 1.0);

  // Darkening creeps from the wingtip toward the root in mottled blotches.
  float blotch = vnoise(vec2(along * 10.0 + PLAY * 5.0, across * 17.0 + PLAY * 2.5));
  float darkWave = clamp((p_dark * 1.55 - (1.0 - s * 0.78) * 0.56 + (blotch - 0.5) * 0.46) * 2.2, 0.0, 1.0)
    * smoothstep(0.0, 0.10, p_dark);
  irid *= 1.0 - 0.78 * darkWave;

  vec3 mem = mix(baseCol, c2, irid * (0.62 + 0.16 * flatMode));
  vec3 col = mix(mem, veinCol, clamp(covVein * 0.80 + covSpar * 0.88, 0.0, 1.0));
  col = mix(col, mix(veinCol, baseCol, 0.25), covStig * 0.88);

  vec3 darkW = mix(veinCol * 0.44, baseCol * 0.22, 0.28 + 0.44 * blotch);
  darkW *= 0.86 + 0.22 * blotch;
  col = mix(col, darkW, darkWave * 0.88);
  col = inked(col, dWing);

  float memA = mix(0.68 + 0.22 * irid, 1.0, flatMode);
  float a = max(max(cov * memA, covVein * 0.95), max(covSpar, covStig));
  return vec4(col, clamp(a, 0.0, 1.0));
}

vec4 overWing(vec4 under, vec4 over) {
  float a = over.a + under.a * (1.0 - over.a);
  vec3 rgb = a > 0.001 ? (over.rgb * over.a + under.rgb * under.a * (1.0 - over.a)) / a : over.rgb;
  return vec4(rgb, a);
}

vec4 shape(vec2 uv) {
  float spread = p_spread;
  vec4 qR = vec4(uv.x, uv.y, -uv.x, uv.y);

  // Hindwings first (underneath), then the longer forewings.
  vec3 hindVein = c1 * 0.72;
  vec4 res = wingOne(qR.xy, 0.08, -0.07, -0.42 * spread + p_flutter * 0.85, 0.80, 0.162, c1, hindVein);
  res = overWing(res, wingOne(qR.zw, 0.08, -0.07, -0.42 * spread + p_flutter * 0.85, 0.80, 0.162, c1, hindVein));
  res = overWing(res, wingOne(qR.xy, 0.08, 0.07, 0.50 * spread + p_flutter, 0.88, 0.140, c0, c1));
  res = overWing(res, wingOne(qR.zw, 0.08, 0.07, 0.50 * spread + p_flutter, 0.88, 0.140, c0, c1));
  return res;
}`,
});

/** Broken, jagged tremor arcs and shiver ticks pulsing around the dragonfly as it shakes. */
export const tremorArcs = defineShape({
  name: 'dragonfly-tremor-arcs',
  about: 'Broken jagged vibration arcs with short radial shiver ticks around a shaking body.',
  params: {
    radius: 0.72,
    width: 0.07,
    jitter: 0.8,
    phase: 0,
    breakup: 0.6,
  },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float an = atan(uv.y, uv.x) / 6.2831853 + 0.5;
  float wob = vnoise(vec2(an * 5.0 + PLAY * 4.0, 3.0 + sin(p_phase))) - 0.5;
  float jag = p_jitter * (0.036 * wob + 0.013 * sin(an * 90.0 + p_phase * 2.0 + PLAY * 3.0));
  float rr = r + jag;

  float seg = fract(an * 3.0 + PLAY * 0.37);
  float gap = smoothstep(0.06, 0.22, seg) * (1.0 - smoothstep(0.78, 0.94, seg));
  float dOuter = abs(rr - p_radius) - p_width * 0.5;
  float dInner = abs(rr - p_radius * 0.72) - p_width * 0.34;
  float aOuter = fillw(dOuter, 0.10) * gap;
  float aInner = fillw(dInner, 0.08) * gap * (1.0 - 0.65 * p_breakup);

  // Six short radial shiver ticks just outside the main ring.
  float tickA = an * 6.0;
  float cell = floor(tickA);
  float ca = (fract(tickA) - 0.5) * 6.2831853 / 6.0;
  float tanDist = abs(ca) * max(r, p_radius * 0.55);
  float r0 = p_radius + 0.055;
  float r1 = r0 + 0.075 + 0.04 * p_jitter;
  float dTick = max(tanDist - p_width * 0.44, max(r0 - rr, rr - r1));
  float flickerCell = mod(floor(p_phase / 6.2831853 * 4.0) + floor(PLAY * 8.0), 8.0);
  float tickOn = step(0.28, hash21(vec2(cell + 3.0, flickerCell)));
  float aTick = fillw(dTick, 0.06) * tickOn * (0.45 + 0.55 * p_breakup);

  float cover = max(max(aOuter, aInner), aTick);
  float flatMode = step(EDGE, 0.2);
  float haloA = (1.0 - flatMode) * EDGE * 0.50 * halo(max(dOuter, 0.0), p_width * 2.4 + 0.02) * gap;
  cover = max(cover, haloA);
  if (cover <= 0.002) return vec4(c0, 0.0);

  vec3 col = mix(c0, c1, smoothstep(0.55, 1.0, r / max(p_radius, 0.05)));
  col = mix(col, c2, clamp(aInner * 0.55 + aTick * 0.75, 0.0, 1.0));
  return vec4(col, clamp(cover, 0.0, 1.0));
}`,
});

/** The small flickering heart-light behind the dragonfly that dims and dies as the rot spreads. */
export const dimmingLight = defineShape({
  name: 'dragonfly-tremor-light',
  about: 'A small soft heart-light that flickers and dims out; a crisp inked dot in flat styles.',
  params: {
    radius: 0.62,
    power: 2.4,
    dim: 0,
    flicker: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float flatMode = step(EDGE, 0.2);
  float core = clamp(1.0 - r / max(p_radius, 0.05), 0.0, 1.0);
  float softA = pow(core, p_power) * (1.0 - 0.75 * p_dim) * (1.0 - 0.30 * p_flicker);
  float d = r - p_radius * (0.34 + 0.28 * (1.0 - p_dim)) * (1.0 - 0.16 * p_flicker);
  float flatA = fillw(d, 0.30);
  float a = mix(softA, flatA, flatMode);
  vec3 col = mix(c1, c0, core * 0.8 + 0.1);
  col *= 1.0 - 0.55 * p_dim;
  vec3 outCol = flatMode > 0.5 ? inked(col, d) : col;
  return vec4(outCol, clamp(a, 0.0, 1.0));
}`,
});
