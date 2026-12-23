// Shapes for water.tea-pour-arc: a hammered caravan tin teapot spout and a small flared brass teacup
// whose liquid meniscus rises and ripples as the high amber stream lands.
import { defineShape } from '../core/define.ts';

/**
 * Caravan tin teapot body & slender curved gooseneck spout pouring toward the right.
 * Spout nozzle tip sits at local uv = (+0.58, +0.28).
 * c0: hammered tin body (secondary), c1: warm rim reflection & brass lid band (primary), c2: bright lip specular (core).
 */
export const tinTeapotSpout = defineShape({
  name: 'tea-tin-spout',
  about:
    'A hammered caravan tin teapot with domed lid finial and curved gooseneck spout pouring toward the right: ' +
    'c0 tin body, c1 warm rim & brass bands, c2 bright nozzle highlight.',
  params: {
    /** Warm bounce light on the nozzle lip while tea flows, 0..1. */
    flow: 0,
    /** 1 for flat/solid themes, 0 for soft themes. */
    solid: 0,
    /** Theme chunk multiplier. */
    chunk: 1,
  },
  thin: '',
  glsl: `
float tpSdSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}

vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float flow = clamp(p_flow, 0.0, 1.0);

  // Curved gooseneck spout emerging from the lower-right belly of the tin teapot up to exact nozzle tip (+0.58, +0.28).
  vec2 pBase = vec2(-0.18, -0.34);
  vec2 pMid = vec2(0.20, -0.14);
  vec2 pTip = vec2(0.58, 0.28);

  float h1 = clamp(dot(uv - pBase, pMid - pBase) / max(dot(pMid - pBase, pMid - pBase), 1e-5), 0.0, 1.0);
  float r1 = mix(0.165, 0.105, h1);
  float dSeg1 = length(uv - mix(pBase, pMid, h1)) - r1;

  float h2 = clamp(dot(uv - pMid, pTip - pMid) / max(dot(pTip - pMid, pTip - pMid), 1e-5), 0.0, 1.0);
  float r2 = mix(0.105, 0.056, h2);
  float dSeg2 = length(uv - mix(pMid, pTip, h2)) - r2;

  // Classic tapered caravan tin teapot body tilted gently forward (~18 degrees) on the left side of the quad.
  vec2 bp = rot2(0.28) * (uv - vec2(-0.38, -0.10));
  float bodyT = clamp((bp.y + 0.42) / 0.74, 0.0, 1.0);
  // Tapered tin belly wider at bottom, narrowing cleanly toward the lid neck.
  float bodyW = mix(0.34, 0.22, smoothstep(0.0, 1.0, bodyT)) + 0.05 * sin(bodyT * 3.14159);
  float dPot = max(abs(bp.x) - bodyW, max(bp.y - 0.32, -0.42 - bp.y));
  // Domed tin lid + tiny finial knob on top of the teapot neck.
  float dLid = length((bp - vec2(0.0, 0.34)) * vec2(1.0, 1.85)) - 0.23;
  float dKnob = length(bp - vec2(0.0, 0.49)) - 0.068;
  // Curved tin handle loop at the back-left of the pot (kept cleanly inside uv > -0.86).
  vec2 hp = bp - vec2(-0.30, 0.02);
  float dHandle = abs(length(hp * vec2(1.25, 0.82)) - 0.20) - 0.044;
  dHandle = max(dHandle, bp.x + 0.22);

  // Flared pouring lip at the exact nozzle tip.
  float dLip = tpSdSeg(uv, pTip + vec2(-0.04, 0.06), pTip + vec2(0.05, -0.05)) - 0.030;

  float dBodyAll = min(min(min(dPot, dLid), dKnob), dHandle);
  float dSpout = min(min(dSeg1, dSeg2), dLip);
  float dAll = min(dBodyAll, dSpout);
  float cov = fillw(dAll, 0.15);

  // Hammered tin metallic shading + directional top-left highlight.
  float hammer = vnoise(uv * 20.0 + floor(PLAY * 53.0) * 0.41);
  float litTop = clamp(0.55 + 0.42 * (uv.y - uv.x * 0.35), 0.0, 1.0);
  float potSpec = exp(-pow(abs((bp.x + 0.10) / 0.12), 2.0)) * fillw(dPot, 0.16);
  vec3 metal = mix(c0 * 0.64, mix(c0, c1, 0.40), clamp(litTop + (1.0 - S) * 0.12 * hammer, 0.0, 1.0));
  metal = mix(metal, mix(c1, c2, 0.58), potSpec * 0.52);

  // Decorative brass waist collar band & lid rim across the tin teapot.
  float dLidRim = abs(bp.y - 0.31) - 0.032;
  float bandMask = fillw(dLidRim, 0.16) * fillw(dBodyAll, 0.16);
  metal = mix(metal, mix(c1, c2, 0.45), bandMask * 0.72);

  // Specular highlight ridge running along the upper edge of the curved gooseneck spout.
  float ridgeD = min(
    tpSdSeg(uv, pBase + vec2(-0.02, 0.10), pMid + vec2(-0.02, 0.065)),
    tpSdSeg(uv, pMid + vec2(-0.02, 0.065), pTip + vec2(-0.02, 0.032))
  );
  float ridgeCov = stroke(ridgeD, max(0.022 * p_chunk, 0.75 * PIXEL)) * cov;
  metal = mix(metal, mix(c1, c2, 0.72), ridgeCov * 0.80);

  // Warm amber bounce light catching the spout nozzle lip while pouring.
  float tipCatch = (1.0 - smoothstep(0.0, 0.24, length(uv - pTip))) * flow;
  metal = mix(metal, mix(c1, c2, 0.68), clamp(tipCatch * 0.80, 0.0, 1.0));

  float haloA = (1.0 - S) * EDGE * 0.18 * (0.4 + 0.6 * flow) * halo(max(dAll, 0.0), 0.12);
  float quadSafe = 1.0 - smoothstep(0.84, 0.98, max(abs(uv.x), abs(uv.y)));
  float a = clamp(max(cov, haloA * quadSafe), 0.0, 1.0);
  vec3 rgb = inked(metal, dAll * 1.25);
  a *= step(mix(0.0, 0.8 * px, S), 0.45);
  return vec4(rgb, a);
}`,
});

/**
 * Small caravan brass tea cup with flared rim, decorative waist band, pedestal foot,
 * and a glowing liquid tea meniscus that rises and shimmers as the pour fills the cup.
 * Mouth centre sits at local uv = (0.0, +0.34).
 * c0: chased brass cup body (secondary), c1: luminous amber tea meniscus & warm brass sheen (primary), c2: rim specular (core).
 */
export const brassTeaCup = defineShape({
  name: 'tea-brass-cup',
  about:
    'A small flared caravan brass tea cup with pedestal foot and rising luminous tea surface at its mouth: ' +
    'c0 brass body, c1 tea surface & warm sheen, c2 specular lip.',
  params: {
    /** Cup liquid fill progress, 0..1. */
    fill: 0.4,
    /** Brief surface tick brightness when the stream lands, 0..1. */
    tick: 0,
    /** Warmth/glow multiplier for the tea liquid inside the cup. */
    tint: 1,
    /** 1 for flat/solid themes, 0 for soft themes. */
    solid: 0,
    /** Theme chunk multiplier. */
    chunk: 1,
  },
  thin: '',
  glsl: `
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float fillLvl = clamp(p_fill, 0.0, 1.0);
  float tick = clamp(p_tick, 0.0, 1.0);
  float tintK = clamp(p_tint, 0.35, 2.0);

  // Cup body: gracefully flared chalice silhouette from foot y = -0.60 up to mouth rim y = +0.34.
  float ty = clamp((uv.y + 0.46) / 0.80, 0.0, 1.0);
  float halfW = mix(0.29, 0.50, smoothstep(0.0, 1.0, ty)) + 0.045 * sin(ty * 3.14159);
  float dCupSide = abs(uv.x) - halfW;
  float dCupY = max(uv.y - 0.34, -0.46 - uv.y);
  float dBody = max(dCupSide, dCupY);

  // Small pedestal foot ring beneath y = -0.46..-0.60.
  float footW = mix(0.34, 0.23, clamp((uv.y + 0.60) / 0.16, 0.0, 1.0));
  float dFoot = max(abs(uv.x) - footW, max(uv.y + 0.45, -0.60 - uv.y));

  // Small curved brass ear handle on the right side of the cup.
  vec2 hp = uv - vec2(0.44, -0.02);
  float dHandle = abs(length(hp * vec2(1.15, 0.88)) - 0.20) - 0.048;
  dHandle = max(dHandle, -uv.x + 0.34);

  // Elliptical top mouth opening at y = +0.34.
  vec2 mp = vec2(uv.x / 0.51, (uv.y - 0.34) / 0.16);
  float dMouthOuter = (length(mp) - 1.0) * 0.20;
  float dMouthInner = (length(mp * vec2(1.14, 1.24)) - 1.0) * 0.18;

  float dVessel = min(min(min(dBody, dFoot), dHandle), dMouthOuter);
  float cov = fillw(dVessel, 0.15);
  float mouthMask = fillw(dMouthInner, 0.14);

  // Cylindrical chased-brass metallic shading.
  float cyl = clamp(0.60 - 0.55 * (uv.x / max(halfW, 0.1)), 0.0, 1.0);
  float specStripe = exp(-pow(abs((uv.x + halfW * 0.38) / max(halfW * 0.24, 0.05)), 2.0));
  vec3 brass = mix(c0 * 0.62, mix(c0, c1, 0.42), clamp(cyl, 0.0, 1.0));
  brass = mix(brass, mix(c1, c2, 0.62), specStripe * 0.55);

  // Embossed decorative horizontal band around the upper brass belly.
  float dBand = abs(uv.y - 0.04) - 0.034;
  float bandMask = fillw(dBand, 0.16) * fillw(dBody, 0.16);
  brass = mix(brass, mix(c1, c2, 0.38), bandMask * 0.56);

  // Inside the cup mouth: dark shaded cup interior transitioning into glowing amber tea meniscus as fill rises!
  vec3 emptyInner = c0 * 0.22;
  float meniscus = smoothstep(-0.35, 0.35, (fillLvl * 1.15 - 0.25) - mp.y * 0.35);
  float waveRip = 1.0 - smoothstep(0.0, 0.18, abs(length(mp) - (0.35 + 0.45 * tick)));
  vec3 teaCol = mix(c1 * 0.78, c1, clamp(0.45 + 0.35 * tintK, 0.0, 1.0));
  teaCol = mix(teaCol, c2, clamp(0.25 * fillLvl + 0.55 * tick * waveRip + 0.16 * (tintK - 1.0), 0.0, 0.92));
  vec3 innerCol = mix(emptyInner, teaCol, clamp(fillLvl * 0.95 * (0.65 + 0.35 * meniscus), 0.0, 1.0));

  vec3 rgb = mix(brass, innerCol, mouthMask);

  // Crisp bright brass lip rim encircling the cup mouth.
  float rimW = 0.024 * p_chunk;
  float rimLine = stroke(dMouthInner, max(rimW, 0.8 * PIXEL)) * cov;
  rgb = mix(rgb, mix(c1, c2, clamp(0.55 + 0.38 * tick, 0.0, 1.0)), rimLine * 0.92);

  // Soft warm glow rising from the filled cup on soft themes.
  float cupHalo = (1.0 - S) * EDGE * 0.24 * tintK * (0.25 + 0.75 * fillLvl) * halo(max(dMouthOuter, 0.0), 0.24);
  float quadSafe = 1.0 - smoothstep(0.82, 0.97, max(abs(uv.x), abs(uv.y)));
  float a = clamp(max(cov, cupHalo * quadSafe), 0.0, 1.0);
  rgb = inked(rgb, dVessel * 1.2);
  a *= step(mix(0.0, 0.8 * px, S), 0.45);
  return vec4(rgb, a);
}`,
});
