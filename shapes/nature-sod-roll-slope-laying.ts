// Shapes for nature.sod-roll-slope-laying: a heavy spiral-wound turf cylinder unrolling downhill across a bare
// clay slope, flipping open a fresh green sod mat in a wave that lands flat on the bank.
import { defineShape } from '../core/define.ts';

const SOD = {
  /** Quad half-width in world units. */
  hx: 3.15,
  /** Quad half-height in world units. */
  hy: 2.48,
  /** Half-length of the slope & unrolled sod strip in world units. */
  len: 2.05,
  /** Starting radius of the wound turf cylinder in world units. */
  rollR: 0.68,
  /** Downhill incline angle in radians (0.05..0.56). */
  tilt: 0.34,
  /** Unrolling pace multiplier (0.55..1.75). */
  pace: 1.0,
  /** Visual thickness of the turf mat & clay bank lip in world units. */
  thick: 0.34,
  /** Amplitude of the flipping turf wave behind the rolling cylinder (0.3..1.8). */
  wave: 1.0,
  /** 1 for flat themes (fx.look.solid > 0); 0 for soft-light themes. */
  solid: 0,
  /** 1 in calm reduced-motion mode; 0 for full motion. */
  calm: 0,
  /** Thinning handle for flat themes. */
  width: 0.08,
};

// Shared hillside coordinate frame: rotates world coords into slope-local (sx along slope, sy perpendicular above bank),
// and computes the exact unspool progress, current cylinder position, and shrinking cylinder radius.
const SOD_GLSL = `
const float TAU = 6.2831853;
float sdBox(vec2 p, vec2 b) {
  vec2 q = abs(p) - b;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
}
// Transform world point w into slope-aligned coords where +x runs downhill and +y points normal above the bank.
vec2 toSlope(vec2 w) {
  float c = cos(p_tilt);
  float s = sin(p_tilt);
  // Downhill vector is (c, -s); upward normal is (s, c).
  return vec2(w.x * c - w.y * s, w.x * s + w.y * c);
}
// Smooth ease-out downhill roll progress in 0..1 controlled by p_pace.
float rollProgress(float u) {
  float raw = clamp((u - 0.04) * (1.18 * clamp(p_pace, 0.55, 1.75)), 0.0, 1.0);
  // Gentle accelerate off the crest then cushion to a stop at the foot of the strip.
  return raw * raw * (3.0 - 2.0 * raw);
}
// Current radius of the unspooling turf cylinder (shrinks steadily as its mat lays out behind it!).
float currentRollR(float prog) {
  return p_rollR * sqrt(max(1.0 - 0.86 * prog, 0.04));
}`;

export const sodClayBank = defineShape({
  name: 'sod-clay-bank',
  about:
    'Sloped bare clay embankment with stratified soil bands and a sunlit upper crest waiting for the unrolling turf: ' +
    'c0 raw clay hillside body, c1 warm sunlit bank crest & contour bands, c2 fresh greening rim reflection.',
  params: SOD,
  thin: 'width',
  glsl: `${SOD_GLSL}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  vec2 w = uv * vec2(p_hx, p_hy);
  vec2 sp = toSlope(w);

  float t = clamp(U, 0.0, 1.0);
  float fadeEnv = smoothstep(0.0, 0.08, t) * (1.0 - smoothstep(0.72, 0.95, t));
  float thinEnv = smoothstep(0.0, 0.06, t) * (1.0 - smoothstep(0.68, 0.92, t));
  float shapeEnv = mix(fadeEnv, step(0.08, thinEnv), S);

  // Sloped bare embankment cross-section sitting immediately beneath the y = 0 slope line, with rounded tapered toes.
  float bankHalfL = p_len + 0.16;
  float bankDepth = (p_thick * 1.65 + 0.14) * mix(1.0, thinEnv, S * 0.9);
  float xNorm = abs(sp.x) / max(bankHalfL, 0.3);
  float taper = (1.0 - smoothstep(0.72, 1.04, xNorm));
  float topY = 0.02 * taper;
  float botY = topY - max(bankDepth * taper, 0.02);

  float dTop = sp.y - topY;
  float dBot = botY - sp.y;
  float dSide = abs(sp.x) - bankHalfL;
  float dBank = max(max(dTop, dBot), dSide);

  float dUv = dBank / max(p_hy, 0.1);
  float edgeGuard = (1.0 - smoothstep(0.82, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.82, 0.98, abs(uv.y)));
  float bankA = fillw(dUv, 0.28) * shapeEnv * edgeGuard;

  // Stratified dry-clay contour bands & sunlit upper slope lip.
  float depthFrac = clamp((topY - sp.y) / max(topY - botY, 0.05), 0.0, 1.0);
  float strata = 0.5 + 0.5 * sin(sp.y * 22.0 + sin(sp.x * 3.5) * 0.6);
  float strataS = mix(strata, step(0.55, strata), S * 0.8);
  float upperLip = 1.0 - smoothstep(0.05, 0.38, depthFrac);

  // Dark clay base (c0 = secondary), warm dry-clay highlights (c1 = accent), subtle greening bounce near laid strip (c2 = primary).
  float prog = rollProgress(t);
  float laidX = mix(-p_len, p_len, prog);
  float underTurf = 1.0 - smoothstep(laidX - 0.12, laidX + 0.18, sp.x);
  vec3 col = mix(c0, c1, clamp(0.18 + 0.38 * upperLip + 0.22 * strataS * (1.0 - depthFrac * 0.5), 0.0, 0.78));
  col = mix(col, c2, underTurf * upperLip * 0.36);

  float on = step(mix(1e-4, 0.5 * px, S), p_width) * step(0.06, thinEnv);
  return vec4(inked(col, S > 0.5 ? dUv * 2.2 : -1.0), bankA * on);
}`,
});

export const sodTurfStrip = defineShape({
  name: 'sod-turf-strip',
  about:
    'Freshly unrolled mat of lush turf flipping open in a wave behind the rolling cylinder and settling flat onto the clay: ' +
    'c0 vibrant fresh turf mat, c1 sunlit blade-tip sheen & stripes, c2 bright fresh-laid root seam.',
  params: SOD,
  thin: 'width',
  glsl: `${SOD_GLSL}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  vec2 w = uv * vec2(p_hx, p_hy);
  vec2 sp = toSlope(w);

  float t = clamp(U, 0.0, 1.0);
  float prog = rollProgress(t);
  float fadeEnv = smoothstep(0.03, 0.12, t) * (1.0 - smoothstep(0.72, 0.95, t));
  float thinEnv = smoothstep(0.03, 0.10, t) * (1.0 - smoothstep(0.68, 0.92, t));
  float shapeEnv = mix(fadeEnv, step(0.08, thinEnv), S);

  float xStart = -p_len;
  float xHead = mix(-p_len + 0.08, p_len, prog);
  float matH = p_thick * mix(1.0, thinEnv, S * 0.9);

  // Flipping wave hump rising gracefully right behind the rolling cylinder before slapping flat onto the clay!
  float distBehind = xHead - sp.x;
  float waveAmp = (p_calm > 0.5 ? 0.06 : 0.24 * clamp(p_wave, 0.3, 1.8)) * (1.0 - smoothstep(0.82, 1.0, prog));
  float lift = waveAmp * exp(-pow(abs((distBehind - 0.44) / 0.38), 2.0)) * smoothstep(0.0, 0.18, distBehind);

  // Subtle rhythmic grass-blade tufts along the upper surface of the unrolled turf mat.
  float bladeTuft = 0.045 * (0.5 + 0.5 * sin(sp.x * 20.0)) * smoothstep(xStart, xStart + 0.15, sp.x);
  float yBot = lift;
  float yTop = lift + matH + bladeTuft;

  float dTop = sp.y - yTop;
  float dBot = yBot - sp.y;
  float dLeft = xStart - sp.x;
  float dRight = sp.x - xHead;
  float dMat = max(max(dTop, dBot), max(dLeft, dRight));

  float dUv = dMat / max(p_hy, 0.1);
  float edgeGuard = (1.0 - smoothstep(0.82, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.82, 0.98, abs(uv.y)));
  float matA = fillw(dUv, 0.26) * shapeEnv;
  // Soft sunlit fresh-greening aura hugging the newly unrolled turf strip on non-solid themes.
  float matHalo = (1.0 - S) * halo(max(dMat, 0.0), 0.18) * fadeEnv * 0.55;
  float a = clamp(max(matA, matHalo), 0.0, 1.0) * edgeGuard;

  // Alternating mowed lawn sheen stripes + bright sunlit upper blade tips + pale fresh-laid root seam underneath!
  float heightFrac = clamp((sp.y - yBot) / max(yTop - yBot, 0.04), 0.0, 1.0);
  float mowerStripe = 0.5 + 0.5 * sin(sp.x * 7.5);
  float stripeS = mix(mowerStripe, step(0.5, mowerStripe), S * 0.8);
  float topSheen = smoothstep(0.52, 0.96, heightFrac);
  float settlePulse = exp(-pow(abs((t - 0.68) / 0.16), 2.0));
  float rootSeam = (1.0 - smoothstep(0.0, 0.28, heightFrac)) * (0.55 + 0.45 * exp(-pow(abs(distBehind / 0.55), 2.0)));

  vec3 col = mix(c0, c1, clamp(0.22 + 0.38 * stripeS + 0.48 * topSheen, 0.0, 0.92));
  col = mix(col, c2, clamp(rootSeam * 0.72 + settlePulse * topSheen * 0.48, 0.0, 0.92));

  float on = step(mix(1e-4, 0.5 * px, S), p_width) * step(0.06, thinEnv) * step(0.02, prog);
  return vec4(inked(col, S > 0.5 ? dUv * 2.4 : -1.0), a * on);
}`,
});

export const sodCylinderRoll = defineShape({
  name: 'sod-cylinder-roll',
  about:
    'Heavy spiral-wound cylinder of turf rolling downhill along the slope, visibly spinning and shrinking as it unspools: ' +
    'c0 lush outer turf wrap, c1 earthy dark soil-root spiral layers, c2 sunlit spiral seam highlight.',
  params: SOD,
  thin: 'width',
  glsl: `${SOD_GLSL}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  vec2 w = uv * vec2(p_hx, p_hy);
  vec2 sp = toSlope(w);

  float t = clamp(U, 0.0, 1.0);
  float prog = rollProgress(t);
  float rollFade = smoothstep(0.0, 0.06, t) * (1.0 - smoothstep(0.84, 0.98, prog));
  float rollThin = smoothstep(0.0, 0.05, t) * (1.0 - smoothstep(0.80, 0.96, prog));
  float shapeEnv = mix(rollFade, step(0.08, rollThin), S);

  float rCur = currentRollR(prog) * mix(1.0, rollThin, S * 0.85);
  float cx = mix(-p_len, p_len, prog);
  // Centre sits directly on top of the slope at y = rCur!
  vec2 dVec = sp - vec2(cx, rCur + 0.01);
  float r = length(dVec);
  float dRoll = r - rCur;

  float dUv = dRoll / max(p_hy, 0.1);
  float edgeGuard = (1.0 - smoothstep(0.82, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.82, 0.98, abs(uv.y)));
  float rollA = fillw(dUv, 0.24) * shapeEnv;
  float rollHalo = (1.0 - S) * halo(max(dRoll, 0.0), 0.18) * rollFade * 0.52;
  float a = clamp(max(rollA, rollHalo), 0.0, 1.0) * edgeGuard;

  // True rolling angular rotation: angle advances by distance / radius as the cylinder rolls downhill!
  float spinAng = p_calm > 0.5 ? 0.0 : prog * (2.0 * p_len) / max(p_rollR, 0.25);
  vec2 q = rot2(spinAng) * dVec;
  float ang = atan(q.y, q.x);

  // Archimedean spiral wrap alternating lush green grass (c0) and dark earthy root-soil (c1) inside the rolled cylinder!
  float rNorm = clamp(r / max(rCur, 0.05), 0.0, 1.0);
  float spiralPhase = fract(rNorm * 3.1 - ang / TAU);
  float isSoil = smoothstep(0.42, 0.52, spiralPhase) * (1.0 - smoothstep(0.86, 0.96, rNorm));
  float soilS = mix(isSoil, step(0.48, isSoil), S * 0.82);

  // Crisp bright spiral cut seam & sunlit upper rim highlight (c2 = core).
  float seamLine = 1.0 - smoothstep(0.0, 0.12, abs(spiralPhase - 0.48));
  float sunRim = smoothstep(0.65, 0.95, rNorm) * smoothstep(-0.2, 0.7, dVec.y / max(rCur, 0.05));
  float coreEye = 1.0 - smoothstep(0.08, 0.22, rNorm);

  vec3 col = mix(c0, c1, clamp(soilS * 0.88, 0.0, 0.92));
  col = mix(col, c2, clamp(seamLine * 0.42 + sunRim * 0.58 + coreEye * 0.65, 0.0, 0.92));

  float on = step(mix(1e-4, 0.5 * px, S), p_width) * step(0.06, rollThin);
  return vec4(inked(col, S > 0.5 ? dUv * 2.2 : -1.0), a * on);
}`,
});
