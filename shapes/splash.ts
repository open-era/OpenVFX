// Water splash shapes: a flared scalloped water crown that jumps up and tears into droplets at its rim, a delayed
// central rebound column with a bulbous droplet tip, clean expanding surface ripples, and scattered tiny landing
// rings where falling droplets touch the water. Kept separate so each part is independently customisable.
import { defineShape } from '../core/define.ts';

/** Smooth minimum for liquid silhouettes (merges a jet shaft smoothly into its bulbous top bead). */
const SPLASH_HELPERS = `
float splashSmin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 1e-4), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
`;

/** Flared water crown: thin scalloped sheets leaping up from the impact and tearing into droplets at the rim. */
export const splashCrown = defineShape({
  name: 'splash-crown-2',
  about:
    'A flared crown of water sheets with scalloped upper cusps that jump up around an impact, tear open at the rim, ' +
    'and collapse back cleanly without alpha ghosts.',
  params: {
    /** Current height of the crown inside the quad (0..0.92). Take to 0 to collapse cleanly. */
    height: 0.82,
    /** Horizontal spread scale inside the quad (0..1). */
    spread: 0.92,
    /** Number of scalloped cusps across the crown rim (4..11). */
    spikes: 7,
    /** Upper sheet breakup / tearing 0..1 as the rim separates into droplets. */
    tear: 0.25,
    /** Glow strength multiplier on soft themes. */
    bloom: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  // Remap uv.y from [-0.84, 0.84] to h in [0, 1] so borders stay completely clear on all four sides.
  float hRaw = (uv.y + 0.84) / 1.68;
  float h = clamp(hRaw, 0.0, 1.0);
  float ax = abs(uv.x);
  float hasH = step(0.025, p_height) * step(-0.04, hRaw) * step(hRaw, 1.02);

  // Flared tulip/cup silhouette: wider at the top rim than at the water surface.
  float halfW = (0.3 + 0.44 * pow(h, 0.72)) * p_spread;
  float u = clamp(uv.x / max(halfW, 0.04), -1.0, 1.0);
  float nSpikes = clamp(floor(p_spikes + 0.5), 4.0, 11.0);

  // Outer wings lift higher like a real splash crown; scalloped cusps rise along the upper rim.
  float cup = 0.68 + 0.32 * u * u;
  float waveArg = u * (nSpikes - 1.0) * 3.14159265;
  float cusp = pow(0.5 + 0.5 * cos(waveArg), 1.6);
  float jitter = 0.88 + 0.24 * hash21(vec2(floor((u + 1.0) * nSpikes * 0.5), floor(PLAY * 73.0) + 2.1));
  float rimH = p_height * clamp(cup * 0.62 + 0.38 * cusp * jitter, 0.0, 0.98);

  // Outer crown distance: bounded by flared side walls, scalloped top rim, and smoothly curved elliptical water base.
  float dSide = ax - halfW;
  float dTop = hRaw - rimH;
  float baseCurve = 0.09 * u * u - 0.06;
  float dBot = baseCurve - hRaw;
  float dOuter = max(max(dSide, dTop), dBot);

  // Hollow inner cup shadow so it reads as a 3D ring of thin sheets.
  float innerH = p_height * (0.28 + 0.22 * (1.0 - u * u)) * (1.0 - 0.35 * p_tear);
  float dInner = max(ax - halfW * 0.64, innerH - hRaw);

  // Sheet breakup holes: upper sheets tear into lacy strands as p_tear rises.
  float n = vnoise(vec2(u * nSpikes * 1.15 + PLAY * 5.0, h * 4.2 - U * 2.2));
  float upperZone = smoothstep(0.22, 0.8, h / max(rimH, 0.08));
  float holeCut = (p_tear * 0.78 - n) * upperZone;
  float dCrown = max(dOuter, holeCut * 0.26);

  // Beaded droplets detaching just above the cusp tips as the rim breaks.
  float cuspPeak = pow(0.5 + 0.5 * cos(waveArg), 7.0);
  float beadY = rimH + 0.05 + 0.1 * p_tear;
  float beadR = 0.046 * (1.0 - 0.7 * p_tear) * step(0.14, p_tear);
  float dBead = length(vec2((1.0 - cuspPeak) * 0.18, hRaw - beadY)) - beadR;
  dBead = mix(1.0, dBead, step(ax, halfW * 1.06) * step(0.12, p_height) * step(0.006, beadR));
  float dFinal = min(dCrown, dBead);

  float bodyA = fillw(dFinal, 0.24) * hasH;
  float quadFade = (1.0 - smoothstep(0.78, 0.96, ax)) * (1.0 - smoothstep(0.84, 0.97, abs(uv.y)));
  float glowA = EDGE * p_bloom * 0.48 * halo(max(dFinal, 0.0), 0.16) * hasH * quadFade;

  // Vertical sheet flutes + deep secondary shadow in lower cup/inner wall + crisp white-foam crest along top cusps.
  float flute = 0.5 + 0.5 * cos(waveArg);
  float isInner = (1.0 - smoothstep(-0.06, 0.06, dInner));
  float rimFoam = (1.0 - smoothstep(0.0, 0.18, abs(hRaw - rimH))) + (1.0 - smoothstep(-0.02, 0.02, dBead));
  float shade = clamp(0.28 + 0.46 * (h / max(rimH, 0.08)) + 0.26 * flute - 0.34 * isInner, 0.0, 1.0);
  vec3 waterRgb = mix(c2, c0, shade);
  vec3 colRgb = mix(waterRgb, c1, clamp(rimFoam * 0.88 + 0.2 * flute * upperZone, 0.0, 1.0));

  // Only ink the thicker lower skirt in flat themes so delicate upper crown spikes stay bright frothy water.
  float inkAmt = (1.0 - smoothstep(0.16, 0.58, h / max(rimH, 0.1))) * step(0.0, dBead);
  vec3 litRgb = mix(colRgb, inked(colRgb, dFinal), inkAmt * (1.0 - rimFoam * 0.8));

  float a = max(bodyA, glowA);
  vec3 finalRgb = mix(c0, litRgb, clamp(bodyA / max(a, 1e-4), 0.0, 1.0));
  return vec4(finalRgb, clamp(a, 0.0, 1.0));
}`,
});

/** Delayed central rebound column (Worthington jet): pops up with a bulbous droplet head and retracts cleanly. */
export const splashColumn = defineShape({
  name: 'splash-column',
  about:
    'A central rebound column of water that shoots upward after the crown opens, forms a beaded droplet apex, ' +
    'and falls cleanly back into the surface.',
  params: {
    /** Current jet height inside the quad (0..0.92). Take to 0 to fall back cleanly. */
    rise: 0.78,
    /** Half-width scale of the jet inside the quad (0..0.44). */
    width: 0.28,
    /** Subtle horizontal sway of the rebound tip. */
    sway: 0,
    /** Pinch at the neck just below the top bead near apex (0..1). */
    pinch: 0.5,
    /** Glow strength multiplier on soft themes. */
    bloom: 1,
  },
  glsl: `${SPLASH_HELPERS}
vec4 shape(vec2 uv) {
  float hRaw = (uv.y + 0.84) / 1.68;
  float h = clamp(hRaw, 0.0, 1.0);
  float hasR = step(0.035, p_rise) * step(-0.02, hRaw) * step(hRaw, 1.02);

  // Gentle sideways sway toward the top so the rebound feels liquid and organic.
  float tH = clamp(h / max(p_rise, 0.05), 0.0, 1.0);
  float cx = p_sway * tH * tH * 0.12;
  float dx = uv.x - cx;
  float ax = abs(dx);

  // Tapered liquid shaft with curved elliptical water base and a neck pinch just beneath the apex bead.
  float baseFlare = 1.0 + 0.88 * exp(-h * 10.0);
  float neckPinch = 1.0 - p_pinch * 0.44 * exp(-pow(abs((tH - 0.74) * 5.0), 2.0));
  float shaftW = p_width * 0.58 * baseFlare * (1.0 - 0.3 * tH) * neckPinch;
  float baseArc = 0.055 * pow(abs(clamp(dx / max(p_width * 1.05, 0.05), -1.0, 1.0)), 2.0) - 0.035;
  float dShaft = max(max(ax - shaftW, hRaw - p_rise * 0.9), baseArc - hRaw);

  // Bulbous droplet bead at the top of the rebound spout.
  float headR = p_width * 0.68 * smoothstep(0.05, 0.28, p_rise);
  vec2 headPos = vec2(p_sway * 0.11, max(headR * 0.5, p_rise - headR * 0.62));
  vec2 hp = vec2(uv.x - headPos.x, (hRaw - headPos.y) * 1.12);
  float dHead = length(hp) - headR;

  float d = splashSmin(dShaft, dHead, 0.06 * p_width / 0.28);

  float bodyA = fillw(d, 0.22) * hasR;
  float quadFade = (1.0 - smoothstep(0.76, 0.96, abs(uv.x))) * (1.0 - smoothstep(0.84, 0.97, abs(uv.y)));
  float glowA = EDGE * p_bloom * 0.48 * halo(max(d, 0.0), 0.16) * hasR * quadFade;

  // Glossy liquid shading: deeper c2 shadow on right & base, vivid c0 body, bright c1 specular highlight along left & bead.
  float sideShade = clamp(0.55 - 0.58 * (dx / max(shaftW + 0.05, 0.05)), 0.0, 1.0);
  float spec = (1.0 - smoothstep(0.0, 0.045, abs(dx + shaftW * 0.34))) * smoothstep(0.08, 0.85, tH);
  float topGlint = smoothstep(headR * 0.9, 0.0, length(hp - vec2(-headR * 0.25, headR * 0.22)));
  vec3 waterRgb = mix(c2, c0, clamp(0.24 + 0.76 * sideShade * (0.45 + 0.55 * tH), 0.0, 1.0));
  vec3 colRgb = mix(waterRgb, c1, clamp(0.74 * spec + 0.88 * topGlint, 0.0, 1.0));

  float a = max(bodyA, glowA);
  // Subtle ink only on the lower shaft so the liquid tip never gets a heavy black cap.
  vec3 litRgb = mix(colRgb, inked(colRgb, d), 0.55 * (1.0 - smoothstep(0.2, 0.85, tH)));
  vec3 finalRgb = mix(c0, litRgb, clamp(bodyA / max(a, 1e-4), 0.0, 1.0));
  return vec4(finalRgb, clamp(a, 0.0, 1.0));
}`,
});

/** Clean expanding water surface ripple ring with subtle organic wave undulation and zero ghosting. */
export const splashRipple = defineShape({
  name: 'splash-ripple',
  about:
    'An expanding water surface ripple ring with a bright crest and a soft inner wave shade that thins cleanly ' +
    'to zero with no hairline stippling.',
  params: {
    /** Main wave crest radius in quad uv units (keep <= 0.86 so glow stays inside the quad). */
    radius: 0.6,
    /** Crest stroke half-width in uv units. Take to 0 to end cleanly. */
    width: 0.045,
    /** Relative organic wave wobble amplitude (scaled by radius). */
    wobble: 0.012,
    /** Glow strength multiplier on soft themes. */
    bloom: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float safeX = (abs(uv.x) < 1e-5 && abs(uv.y) < 1e-5) ? 1.0 : uv.x;
  float ang = atan(uv.y, safeX);
  float wave = p_wobble * p_radius * (0.6 * sin(ang * 5.0 + PLAY * 6.2831853) + 0.4 * cos(ang * 3.0 - PLAY * 4.1));
  float rWave = p_radius + wave;

  float w = p_width;
  // Clean cutoff before sub-pixel widths so flat themes never break into dotted hairlines.
  float hasW = step(0.011, w);
  float d = abs(r - rWave);

  float aWave = stroke(d, w) * hasW;
  float aRidge = stroke(r - (rWave + w * 0.25), w * 0.34) * hasW;
  float dTrough = abs(r - (rWave - w * 1.35));
  float aTrough = stroke(dTrough, w * 0.65) * hasW;

  float quadFade = 1.0 - smoothstep(0.86, 0.98, r);
  float gWave = EDGE * p_bloom * 0.45 * halo(d, w * 3.0 + 0.03) * hasW * quadFade;
  float gTrough = EDGE * p_bloom * 0.4 * halo(dTrough, w * 2.6 + 0.025) * hasW * quadFade;
  float glowA = max(gWave, gTrough);
  vec3 glowRgb = mix(c2, c0, clamp(gWave / max(gWave + gTrough, 1e-4), 0.0, 1.0));

  float lineA = max(aWave, aTrough);
  vec3 bodyRgb = mix(c2, c0, clamp(aWave / max(lineA, 1e-4), 0.0, 1.0));
  vec3 lineRgb = mix(bodyRgb, c1, clamp(aRidge * 0.72, 0.0, 1.0));
  float a = max(lineA, glowA);
  vec3 finalRgb = mix(glowRgb, lineRgb, clamp(lineA / max(a, 1e-4), 0.0, 1.0));
  return vec4(finalRgb, clamp(a, 0.0, 1.0));
}`,
});

/** Scattered tiny water landing rings ('plops') on the surface where fallen droplets touch down. */
export const splashPlops = defineShape({
  name: 'splash-plops',
  about:
    'Up to eight staggered tiny expanding water rings on the surface where arcing droplets land, coloured cleanly ' +
    'without ink outlines.',
  params: {
    /** Number of tiny landing rings (3..8, rounded). */
    count: 6,
    /** Mean landing radius in quad uv units (0.3..0.72). */
    ringRadius: 0.55,
    /** Peak radius of each tiny landing ring in uv units. */
    plopSize: 0.1,
    /** Stroke half-width multiplier. */
    width: 0.015,
    /** Glow strength multiplier on soft themes. */
    bloom: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float N = clamp(floor(p_count + 0.5), 2.0, 8.0);
  float seedF = floor(PLAY * 83.0) + 1.9;
  float bestA = 0.0;
  float bestHot = 0.0;
  float bestGlow = 0.0;

  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    float used = step(fi, N - 0.5);
    // Stagger each droplet landing smoothly across U in [0, 1].
    float t0 = (fi / N) * 0.58;
    float localU = (U - t0) / 0.42;
    float live = used * step(0.0, localU) * step(localU, 1.0);
    float u = clamp(localU, 0.0, 1.0);

    float hA = hash21(vec2(fi + 1.3, seedF));
    float hR = hash21(vec2(fi + 9.7, seedF + 4.1));
    float ang = (fi + 0.35 + 0.55 * hA) * 6.2831853 / N + PLAY * 6.2831853;
    float rad = p_ringRadius * (0.68 + 0.44 * hR);
    vec2 center = rad * vec2(cos(ang), sin(ang));

    // Tiny ring opens outward and thins smoothly to zero before u = 1.
    float curR = p_plopSize * (0.18 + 0.82 * (1.0 - pow(1.0 - u, 2.2)));
    float curW = p_width * (1.0 - smoothstep(0.55, 0.96, u)) * live;
    float hasW = step(0.005, curW);
    float d = abs(length(uv - center) - curR);

    float aRing = stroke(d, curW) * hasW;
    float hot = stroke(d, curW * 0.42) * hasW * (1.0 - 0.5 * u);
    float gRing = EDGE * p_bloom * 0.45 * halo(d, curW * 3.0 + 0.02) * hasW;

    bestA = max(bestA, aRing);
    bestHot = max(bestHot, hot);
    bestGlow = max(bestGlow, gRing);
  }

  float quadFade = 1.0 - smoothstep(0.86, 0.98, length(uv));
  float a = max(bestA, bestGlow * quadFade);
  vec3 rgb = mix(c0, c1, clamp(bestHot * 0.78, 0.0, 1.0));
  return vec4(rgb, clamp(a, 0.0, 1.0));
}`,
});
