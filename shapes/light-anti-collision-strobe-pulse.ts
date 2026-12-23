// Shapes for light.anti-collision-strobe-pulse: sculpted low night cumulus deck lit from within,
// spreading underside strobe bloom, and aviation beacon strobe point with subtle port-side navigation pip.
// All GLSL converts cleanly to WGSL.
import { defineShape } from '../core/define.ts';

/** Low night cumulus cloud deck with flat shaded base and billowy towers lit from within by each strobe flash. */
export const nightCumulusDeck = defineShape({
  name: 'night-cumulus-deck',
  about: 'A multi-lobed low night cumulus cloud bank that glows warmly from inside when the underside strobe flashes.',
  params: { flash: 0, bloomR: 0.55, thick: 1, baseGlow: 0.35, reveal: 1 },
  thin: '',
  glsl: `float sminCloud(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 1e-4), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
vec4 shape(vec2 uv) {
  float rev = clamp(p_reveal, 0.0, 1.0);
  if (rev < 0.04) return vec4(0.0);

  // Isotropic space scaled cleanly inside generous quad margin so cloud glow never clips borders.
  float s = 0.28 + 0.72 * rev;
  vec2 p = vec2(uv.x * ASPECT, uv.y) / s;
  float th = clamp(p_thick, 0.5, 1.75);
  float span = max(0.75, ASPECT * 0.76);

  // Six distinct billowy cauliflower cumulus lobes rising asymmetrically above a calm flat night cloud base (y ~ -0.34).
  float c0d = length(vec2((p.x + span * 0.62) / 0.34, (p.y + 0.16) / (0.24 * th))) - 1.0;
  float c1d = length(vec2((p.x + span * 0.34) / 0.38, (p.y - 0.04 * th) / (0.36 * th))) - 1.0;
  float c2d = length(vec2((p.x + span * 0.06) / 0.44, (p.y - 0.18 * th) / (0.44 * th))) - 1.0;
  float c3d = length(vec2((p.x - span * 0.22) / 0.40, (p.y - 0.08 * th) / (0.38 * th))) - 1.0;
  float c4d = length(vec2((p.x - span * 0.48) / 0.34, (p.y + 0.06 * th) / (0.29 * th))) - 1.0;
  float c5d = length(vec2((p.x - span * 0.66) / 0.28, (p.y + 0.18) / (0.20 * th))) - 1.0;
  // Flat billowing cumulus shelf connecting the bottom belly across the whole cloud deck.
  vec2 shelfQ = abs(vec2(p.x, p.y + 0.22)) - vec2(span * 0.66, 0.14);
  float dShelf = (length(max(shelfQ, 0.0)) + min(max(shelfQ.x, shelfQ.y), 0.0)) / 0.34;

  // Tight smooth-min preserves crisp cauliflower cumulus billows instead of merging into a single dome!
  float dLobes = sminCloud(c0d, c1d, 0.09);
  dLobes = sminCloud(dLobes, c2d, 0.09);
  dLobes = sminCloud(dLobes, c3d, 0.09);
  dLobes = sminCloud(dLobes, c4d, 0.09);
  dLobes = sminCloud(dLobes, c5d, 0.09);
  dLobes = sminCloud(dLobes, dShelf, 0.10);
  // Calm flat low night cumulus base along y = -0.35.
  float dBaseCut = -0.35 - p.y;
  float dCloud = max(dLobes * 0.36, dBaseCut * 0.88);

  // Smooth continuous internal billow puff shading (keep coordinates small without wrapping across the cloud).
  float crease = (1.0 - smoothstep(-0.08, 0.18, c2d)) * smoothstep(-0.28, 0.08 * th, p.y);
  float seedOff = fract(PLAY * 7.3) * 11.0;
  vec2 nP = vec2(p.x * 2.4 + seedOff, p.y * 2.6 + seedOff * 0.7);
  float puff = 0.65 * vnoise(nP) + 0.35 * crease;
  float topMoon = smoothstep(-0.30, 0.44 * th, p.y);

  // Internal scattering from the strobe positioned just inside the lower cumulus belly (0, -0.22).
  vec2 flashPos = vec2(0.0, -0.20);
  float dFlash = length(vec2((p.x - flashPos.x) * 0.78, (p.y - flashPos.y) * 1.05));
  float rad = max(0.28, p_bloomR);
  float scatter = exp(-pow(dFlash / rad, 1.85));
  float coreScatter = exp(-pow(dFlash / max(rad * 0.44, 0.14), 2.0));
  float fl = clamp(p_flash, 0.0, 1.0);
  float rest = clamp(p_baseGlow, 0.05, 0.9) * 0.32;
  float lit = clamp(rest + fl * (0.95 - rest), 0.0, 1.0);

  // Cloud underside edge catches the bloom most intensely while upper towers glow softly through the grey layer.
  float underside = smoothstep(0.36 * th, -0.32, p.y);

  // c0: secondary (dark night cumulus base & shaded volume), c1: primary (scattered internal cloud glow),
  // c2: accent (warm luminous inner rim & lower belly catch).
  vec3 nightBase = c0 * (0.50 + 0.24 * topMoon + 0.16 * puff);
  // Subtle moonlit crown contour along the top billows so the cloud always reads cleanly even between flashes.
  nightBase = mix(nightBase, mix(c0, c1, 0.55), smoothstep(0.18 * th, 0.52 * th, p.y) * 0.36);

  vec3 litCloud = mix(nightBase, c1 * 1.08, clamp(scatter * lit * (0.55 + 0.45 * underside), 0.0, 0.92));
  litCloud = mix(litCloud, c2 * 1.12, clamp(coreScatter * lit * (0.45 + 0.55 * underside), 0.0, 0.90));
  // Soft bright inner-belly rim highlight during peak strobe bloom.
  float bellyRim = stroke(dBaseCut + 0.04, max(0.06, PIXEL * 0.8)) * scatter * fl;
  litCloud = mix(litCloud, c2 * 1.2, bellyRim * 0.75);

  float body = fillw(dCloud, 0.32);
  float glowA = EDGE > 0.2 ? EDGE * 0.40 * lit * scatter * halo(max(dCloud, 0.0), 0.22) * rev : 0.0;
  float guard = (1.0 - smoothstep(0.86, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.86, 0.98, abs(uv.y)));
  vec3 finalRgb = body > 0.01 ? inked(litCloud, dCloud * 1.15) : mix(c1, c2, coreScatter);
  return vec4(finalRgb, max(body, glowA) * guard);
}`,
});

/** Round luminous underside bloom spreading outward across the low cumulus base on each strobe flash. */
export const strobeUndersideBloom = defineShape({
  name: 'strobe-underside-bloom',
  about: 'A soft round light bloom and subtle scattering ring spreading across the underside of a night cloud.',
  params: { flash: 0, softness: 1, reveal: 1 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float rev = clamp(p_reveal, 0.0, 1.0);
  float fl = clamp(p_flash, 0.0, 1.0);
  if (rev < 0.04 || fl < 0.03) return vec4(0.0);

  // Slightly oval horizontally, biased upward into the cloud belly so the flash illuminates the underside from inside!
  vec2 q = vec2(uv.x / 0.78, (uv.y - 0.08) / 0.62);
  float r = length(q);
  float spread = (0.32 + 0.68 * fl) * rev;
  float rn = r / max(spread, 0.08);
  float guard = (1.0 - smoothstep(0.86, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.86, 0.98, abs(uv.y)));

  if (EDGE <= 0.2) {
    // Flat / pixel themes: clean upward-domed underside glow crescents hugging the cloud belly (never a hanging hoop!).
    float aboveBase = step(-0.22 * rev, uv.y);
    float outerDome = fillw(rn - 0.72, 0.25) * aboveBase;
    float midDome = fillw(rn - 0.46, 0.22) * aboveBase;
    float coreSpot = fillw(rn - 0.22, 0.18) * step(-0.26 * rev, uv.y);
    // Crisp stepped cel rings inside the cloud underside.
    float rimArc = fillw(abs(rn - 0.68) - 0.08 * fl, 0.20) * aboveBase;
    vec3 col = mix(c2, c1, midDome * 0.78);
    col = mix(col, c0, max(coreSpot, rimArc * 0.55));
    float a = max(max(midDome, rimArc), coreSpot) * step(0.15, guard);
    return vec4(col, a);
  }

  // Soft themes: velvety diffused volumetric bloom hugging the cloud underside, softening swiftly below the flat base.
  float belowSoft = smoothstep(-0.72, -0.05, uv.y);
  float powK = mix(2.6, 1.35, clamp((p_softness - 0.35) / 1.5, 0.0, 1.0));
  float dome = pow(clamp(1.0 - rn, 0.0, 1.0), powK) * (0.35 + 0.65 * belowSoft);
  float hotCore = exp(-pow(rn / 0.36, 2.0));
  // Subtle wispy cloud scattering ring spreading outward inside the cloud base.
  float ringWisp = exp(-pow(abs((rn - 0.62) / 0.22), 2.0)) * 0.30 * belowSoft;

  // c0: core (hot white strobe heart), c1: accent (warm inner scatter), c2: primary (wide diffused outer bloom).
  vec3 col = mix(c2, c1, smoothstep(0.0, 0.68, dome));
  col = mix(col, c0, clamp(hotCore * 0.92, 0.0, 1.0));
  float a = clamp((dome * 0.74 + ringWisp + hotCore * 0.44) * fl, 0.0, 1.0) * guard;
  return vec4(col, a);
}`,
});

/** Crisp aviation anti-collision strobe core with horizontal flare plus a steady subtle port-side navigation pip. */
export const beaconStrobePoint = defineShape({
  name: 'beacon-strobe-point',
  about: 'A pulsing aviation strobe star with a horizontal optical flare and a calm steady port navigation lamp.',
  params: { flash: 0, flare: 1, baseGlow: 0.35, reveal: 1 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float rev = clamp(p_reveal, 0.0, 1.0);
  if (rev < 0.04) return vec4(0.0);

  float fl = clamp(p_flash, 0.0, 1.0);
  float s = (0.28 + 0.72 * fl) * rev;
  vec2 q = abs(uv);

  // Horizontal anamorphic aviation strobe flare + crisp vertical needle + hot beacon core (strictly inside 0.74).
  float hLen = min(0.74, (0.34 + 0.38 * clamp(p_flare, 0.4, 1.8)) * s);
  float vLen = 0.44 * s;
  float dH = max(q.x - hLen, q.y - max(0.0, (1.0 - q.x / max(hLen, 0.02)) * 0.095 * s));
  float dV = max(q.y - vLen, q.x - max(0.0, (1.0 - q.y / max(vLen, 0.02)) * 0.085 * s));
  float dCore = length(uv) - (0.09 + 0.11 * fl) * rev;
  float dStrobe = min(dCore, min(dH, dV));

  // Steady port-side navigation indicator pip (tucked cleanly left of center, always softly visible).
  vec2 portP = uv - vec2(-0.32 * rev, -0.02);
  float portR = (0.075 + 0.045 * clamp(p_baseGlow, 0.1, 0.9)) * rev;
  float dPort = length(portP) - portR;

  float strobeFill = fillw(dStrobe, 0.24) * (0.25 + 0.75 * fl);
  float portFill = fillw(dPort, 0.24);
  float strobeHalo = EDGE > 0.2 ? EDGE * 0.65 * fl * halo(max(dStrobe, 0.0), 0.20 * s) : 0.0;
  float portHalo = EDGE > 0.2 ? EDGE * 0.55 * (0.45 + 0.55 * p_baseGlow) * halo(max(dPort, 0.0), 0.18 * rev) : 0.0;

  // c0: core (hot xenon flash), c1: accent (steady port navigation lamp & inner flare), c2: primary (outer flare tips).
  float rad = length(uv) / max(hLen, 0.15);
  vec3 strobeCol = mix(c1, c2, smoothstep(0.30, 0.95, rad));
  strobeCol = mix(strobeCol, c0, clamp(1.0 - smoothstep(0.0, 0.42, rad), 0.0, 1.0));
  vec3 portCol = mix(c1, c0, fillw(length(portP) - portR * 0.45, 0.18) * 0.6);

  float sa = max(strobeFill, strobeHalo);
  float pa = max(portFill, portHalo);
  vec3 col = mix(strobeCol, portCol, clamp(pa / max(sa + pa, 1e-4), 0.0, 1.0));
  float guard = (1.0 - smoothstep(0.88, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.88, 0.98, abs(uv.y)));
  return vec4(col, clamp(max(sa, pa), 0.0, 1.0) * guard);
}`,
});
