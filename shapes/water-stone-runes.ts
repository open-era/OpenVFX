// Shapes for glowing stone runes submerged in water: tranquil water basin, carved submerged stone slabs,
// water-refracted glowing ancient runes, dancing underwater caustic light webs, and expanding surface ripples.
// Every colour comes from c0, c1 and c2; no colour values are written into the GLSL.
import { defineShape } from '../core/define.ts';

const RUNE_HELPERS = `
float wSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
  return length(pa - ba * h);
}

float wGlyph(vec2 p, float id) {
  // Four distinct ancient angular runic glyphs in local [-1, 1] coordinates.
  if (id < 0.5) {
    // Trident / Algiz-style rune
    float d = wSeg(p, vec2(0.0, -0.78), vec2(0.0, 0.78));
    d = min(d, wSeg(p, vec2(0.0, 0.10), vec2(-0.52, 0.68)));
    d = min(d, wSeg(p, vec2(0.0, 0.10), vec2(0.52, 0.68)));
    d = min(d, wSeg(p, vec2(-0.28, -0.58), vec2(0.28, -0.58)));
    return d;
  }
  if (id < 1.5) {
    // Double-bar / Ansuz-style rune
    float d = wSeg(p, vec2(-0.22, -0.78), vec2(-0.22, 0.78));
    d = min(d, wSeg(p, vec2(-0.22, 0.66), vec2(0.46, 0.24)));
    d = min(d, wSeg(p, vec2(-0.22, 0.14), vec2(0.44, -0.26)));
    d = min(d, wSeg(p, vec2(-0.46, -0.44), vec2(0.14, -0.76)));
    return d;
  }
  if (id < 2.5) {
    // Diamond / Othala-style rune
    float d = wSeg(p, vec2(0.0, 0.76), vec2(0.48, 0.18));
    d = min(d, wSeg(p, vec2(0.48, 0.18), vec2(0.0, -0.34)));
    d = min(d, wSeg(p, vec2(0.0, -0.34), vec2(-0.48, 0.18)));
    d = min(d, wSeg(p, vec2(-0.48, 0.18), vec2(0.0, 0.76)));
    d = min(d, wSeg(p, vec2(-0.18, -0.14), vec2(0.46, -0.76)));
    d = min(d, wSeg(p, vec2(0.18, -0.14), vec2(-0.46, -0.76)));
    return d;
  }
  // Spear-bow / Raido-style rune
  float d = wSeg(p, vec2(-0.26, -0.78), vec2(-0.26, 0.78));
  d = min(d, wSeg(p, vec2(-0.26, 0.72), vec2(0.44, 0.26)));
  d = min(d, wSeg(p, vec2(0.44, 0.26), vec2(-0.26, -0.12)));
  d = min(d, wSeg(p, vec2(-0.08, -0.02), vec2(0.46, -0.76)));
  return d;
}

float wCenterRune(vec2 p) {
  // Iconic central compound bindrune: stave, diamond heart, and twin chevron horns.
  float d = wSeg(p, vec2(0.0, -0.82), vec2(0.0, 0.82));
  d = min(d, wSeg(p, vec2(0.0, 0.56), vec2(0.48, 0.0)));
  d = min(d, wSeg(p, vec2(0.48, 0.0), vec2(0.0, -0.56)));
  d = min(d, wSeg(p, vec2(0.0, -0.56), vec2(-0.48, 0.0)));
  d = min(d, wSeg(p, vec2(-0.48, 0.0), vec2(0.0, 0.56)));
  d = min(d, wSeg(p, vec2(-0.56, 0.58), vec2(0.0, 0.18)));
  d = min(d, wSeg(p, vec2(0.56, 0.58), vec2(0.0, 0.18)));
  d = min(d, wSeg(p, vec2(-0.44, -0.62), vec2(0.44, -0.62)));
  return d;
}
`;

/** Deep tranquil water basin beneath and around the submerged rune stones. */
export const submergedWaterPool = defineShape({
  name: 'submerged-water-pool',
  about:
    'A clear submerged water pool with organic rippling shore, depth shading from c0 (deep water) through c1 (lit interior) to c2 (shore glint).',
  params: {
    radius: 0.90,
    phase: 0,
    waveAmp: 1.0,
    solid: 0,
    seed: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  if (p_radius < 0.01) return vec4(0.0);

  float uvPx = max(length(fwidth(uv)) * 0.65, 0.002);
  float s1 = fract(p_seed * 11.3) * 8.0;
  float s2 = fract(p_seed * 23.7) * 8.0;
  float ph = p_phase * TURN;
  float ang = atan(uv.y, uv.x);
  float r = length(uv);

  // Gently breathing organic pond edge with subtle current waves.
  float shoreWave = 0.024 * clamp(p_waveAmp, 0.2, 1.8) * (0.65 * sin(3.0 * ang - ph) + 0.35 * cos(5.0 * ang + ph));
  float edgeNoise = (vnoise(uv * 2.6 + vec2(s1, s2)) - 0.5) * 0.075;
  float rPool = p_radius * (0.94 + edgeNoise) + shoreWave;
  float d = r - rPool;

  // Gentle water surface undulation and depth gradient from deep outer basin (c1) into shimmering water (c0).
  float swell = 0.5 + 0.5 * sin(uv.x * 5.2 + uv.y * 3.8 - ph * 2.0 + s1);
  float depth = smoothstep(rPool, 0.14, r);
  float rimSheen = (1.0 - smoothstep(0.0, 0.10, abs(d + 0.04))) * (0.45 + 0.55 * swell);

  vec3 col = mix(c1 * mix(0.56, 0.70, S), c0 * mix(0.56, 0.76, S), depth * 0.58 + swell * 0.14);
  col = mix(col, c2 * 0.80, rimSheen * mix(0.38, 0.50, S));

  if (S > 0.5) {
    float a = PIXEL > 0.0 ? step(d, 0.0) : (1.0 - smoothstep(-uvPx, uvPx, d));
    // Crisp stepped water depth bands: deeper outer water band (c1) surrounding bright shallow water (c0).
    float midBand = step(r, rPool * 0.68);
    float innerBand = step(r, rPool * 0.38);
    vec3 flatCol = mix(c1 * 0.78, c0 * 0.78, midBand);
    flatCol = mix(flatCol, mix(c0, c2, 0.28), innerBand * 0.42);
    float glintBand = step(abs(r - rPool * 0.85), max(0.020, PIXEL * 0.8)) * step(0.42, sin(ang * 3.0 + ph));
    flatCol = mix(flatCol, c2, glintBand * 0.72);
    return vec4(inked(flatCol, d * 1.4), a);
  }

  float bodyA = fill(d);
  float softEdge = halo(max(d, 0.0), 0.065) * 0.30;
  float a = max(bodyA * 0.86, softEdge);
  vec3 outCol = mix(c1 * 0.42, col, bodyA);
  return vec4(outCol, clamp(a, 0.0, 1.0));
}`,
});

/** Ring of hand-hewn submerged stone slabs surrounding a central carved keystone (the `stones` object part). */
export const submergedRuneStones = defineShape({
  name: 'submerged-rune-stones',
  about:
    'A central carved keystone surrounded by a ring of submerged weathered stone tablets, shaded with c0 (stone body), c1 (chiseled bevel) and c2 (wet rim highlight).',
  params: {
    stones: 6,
    stoneSize: 1.0,
    phase: 0,
    waveAmp: 1.0,
    reveal: 1.0,
    solid: 0,
    recol: 0,
    seed: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  if (p_stoneSize < 0.05 || p_reveal < 0.005) return vec4(0.0);

  float uvPx = max(length(fwidth(uv)) * 0.65, 0.002);
  float N = clamp(floor(p_stones + 0.5), 4.0, 8.0);
  float spin = fract(p_seed * 7.13) * (TURN / N);
  float s1 = fract(p_seed * 17.3) * 9.0;
  float s2 = fract(p_seed * 31.1) * 9.0;
  float ph = p_phase * TURN;

  // Subtle underwater refraction bend over the submerged rock faces.
  vec2 wob = 0.011 * clamp(p_waveAmp, 0.2, 1.8) * vec2(sin(uv.y * 7.5 + ph), cos(uv.x * 7.5 - ph));
  vec2 q = rot2(-spin) * (uv + wob);
  float r = length(q);
  float ang = atan(q.y, q.x);

  // Clean whole-stone opening scale (central keystone rises first, outer stone ring emerges cleanly without sliced edges).
  float cOpen = clamp(p_reveal / 0.55, 0.0, 1.0);
  float oOpen = clamp((p_reveal - 0.28) / 0.72, 0.0, 1.0);
  float cEase = 1.0 - (1.0 - cOpen) * (1.0 - cOpen);
  float oEase = 1.0 - (1.0 - oOpen) * (1.0 - oOpen);

  // 1. Central carved octagonal-hewn keystone slab.
  float rC = 0.245 * clamp(p_stoneSize, 0.55, 1.4) * max(cEase, 0.001);
  float cFacet = 0.94 + 0.048 * cos(6.0 * ang + 0.4) + 0.035 * (vnoise(q * 6.5 + vec2(s1, s2)) - 0.5);
  float dCenter = cEase > 0.02 ? (r - rC * cFacet) : 10.0;

  // 2. Ring of N carved submerged stepping stones around ringR.
  float seg = TURN / N;
  float k = floor(ang / seg + 0.5);
  float ca = k * seg;
  float h = hash21(vec2(mod(k + 16.0, N) + 1.5, s1));
  vec2 rad = vec2(cos(ca), sin(ca));
  vec2 tanV = vec2(-rad.y, rad.x);

  float ringR = 0.585 + 0.025 * (h - 0.5);
  vec2 lp = vec2(dot(q, rad) - ringR, dot(q, tanV));
  // Rounded trapezoidal-rectangular carved stone tablet, scaled safely so adjacent stones keep water channels between them.
  float halfR = (0.148 + 0.016 * (h - 0.5)) * clamp(p_stoneSize, 0.55, 1.4) * oEase;
  float maxHalfT = ringR * sin(seg * 0.43);
  float halfT = min((0.158 + 0.018 * (0.5 - h)) * clamp(p_stoneSize, 0.55, 1.4), maxHalfT * 0.86) * oEase;
  // Slight natural rock taper and rough chiseled contour.
  float taper = 1.0 + 0.14 * clamp(lp.x / max(halfR, 0.05), -1.0, 1.0);
  vec2 b = vec2(halfR, halfT * taper);
  float cornerR = 0.036 * oEase;
  vec2 bq = abs(lp) - b + vec2(cornerR);
  float rockRough = (vnoise(lp * 14.0 + vec2(k * 2.7 + s1, s2)) - 0.5) * 0.018 * oEase;
  float dRing = oEase > 0.08 ? (length(max(bq, 0.0)) + min(max(bq.x, bq.y), 0.0) - cornerR + rockRough) : 10.0;

  float d = min(dCenter, dRing);
  float isCenter = step(dCenter, dRing);

  // Stone grain, chiseled bevel catch-light, recessed carved border groove, and wet rim specular.
  float grain = vnoise(q * 11.0 + vec2(s1, s2));
  float chisel = vnoise(q * vec2(17.0, 7.0) + vec2(s2, s1));
  float stoneTex = 0.55 * grain + 0.45 * chisel;
  float bevel = (1.0 - smoothstep(0.0, 0.068, max(-d, 0.0)));
  float innerGroove = (1.0 - smoothstep(0.0, 0.016, abs(d + 0.052)));
  float wetRim = (1.0 - smoothstep(0.0, 0.022, abs(d + 0.010)));
  float topLight = clamp(dot(normalize(uv + vec2(1e-4)), vec2(-0.5, 0.86)) * 0.5 + 0.5, 0.0, 1.0);

  float baseLift = mix(mix(0.34, 0.46, S), mix(0.56, 0.66, S), clamp(p_recol, 0.0, 1.0));
  vec3 slabCol = c0 * (baseLift + 0.16 * stoneTex + 0.05 * isCenter - 0.10 * innerGroove);
  vec3 bevelCol = mix(c0 * (baseLift + 0.24), c1 * 0.90, 0.45 + 0.45 * topLight);
  vec3 col = mix(slabCol, bevelCol, bevel * 0.90);
  col = mix(col, c2 * 0.94, wetRim * (0.55 + 0.30 * topLight));

  if (S > 0.5) {
    float a = PIXEL > 0.0 ? step(d, 0.0) : (1.0 - smoothstep(-uvPx, uvPx, d));
    return vec4(inked(col, d * 1.8), a);
  }

  float bodyA = fill(d);
  float dropShadow = halo(max(d, 0.0), 0.055) * 0.58;
  float a = max(bodyA * 0.96, dropShadow);
  vec3 outCol = mix(c0 * 0.12, col, bodyA);
  return vec4(outCol, clamp(a, 0.0, 1.0));
}`,
});

/** Luminous ancient runic glyphs carved into the submerged stones, refracted gently by water waves. */
export const submergedStoneRunes = defineShape({
  name: 'submerged-stone-runes',
  about:
    'Water-refracted glowing ancient runes carved on a central keystone and ring of submerged stones: c0 carved channel, c1 incandescent core, c2 water-scatter halo.',
  thin: 'width',
  params: {
    stones: 6,
    stoneSize: 1.0,
    width: 0.026,
    phase: 0,
    pulseRate: 1,
    waveAmp: 1.0,
    reveal: 1.0,
    solid: 0,
    seed: 0,
  },
  glsl: `${RUNE_HELPERS}
vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  if (p_width < 0.0015 || p_reveal < 0.005) return vec4(0.0);

  float uvPx = max(length(fwidth(uv)) * 0.6, 0.0018);
  float pxFloor = PIXEL > 0.0 ? 0.62 * PIXEL : 0.0;
  float w = max(p_width, pxFloor);

  float N = clamp(floor(p_stones + 0.5), 4.0, 8.0);
  float spin = fract(p_seed * 7.13) * (TURN / N);
  float ph = p_phase * TURN;
  float pulses = max(1.0, floor(p_pulseRate + 0.5));

  // Water surface refraction makes the submerged glowing runes shimmer and bend smoothly.
  float wAmp = clamp(p_waveAmp, 0.2, 1.8);
  vec2 refractOff = 0.017 * wAmp * vec2(
    sin(uv.y * 8.5 + ph * 2.0) + 0.4 * cos(uv.x * 6.0 - ph),
    cos(uv.x * 8.5 - ph * 2.0) + 0.4 * sin(uv.y * 6.0 + ph)
  );
  vec2 q = rot2(-spin) * (uv + refractOff);
  float r = length(q);
  float ang = atan(q.y, q.x);

  float gScale = 0.76 + 0.24 * clamp(p_stoneSize, 0.55, 1.4);
  float cOpen = clamp(p_reveal / 0.55, 0.0, 1.0);
  float oOpen = clamp((p_reveal - 0.28) / 0.72, 0.0, 1.0);
  float cEase = 1.0 - (1.0 - cOpen) * (1.0 - cOpen);
  float oEase = 1.0 - (1.0 - oOpen) * (1.0 - oOpen);

  // 1. Central carved bindrune inside the central keystone.
  float cSize = 0.175 * gScale * max(cEase, 0.001);
  float dCenter = cEase > 0.08 ? (wCenterRune(q / cSize) * cSize) : 10.0;

  // 2. Ring of N carved angular runes, one centered on each submerged stone slab.
  float seg = TURN / N;
  float k = floor(ang / seg + 0.5);
  float ca = k * seg;
  float s1 = fract(p_seed * 17.3) * 9.0;
  float h = hash21(vec2(mod(k + 16.0, N) + 1.5, s1));
  vec2 rad = vec2(cos(ca), sin(ca));
  vec2 tanV = vec2(-rad.y, rad.x);

  float ringR = 0.585 + 0.025 * (h - 0.5);
  vec2 lp = vec2(dot(q, rad) - ringR, dot(q, tanV));
  float gSize = min(0.106 * gScale, ringR * sin(seg * 0.40) * 0.76) * max(oEase, 0.001);
  // Orient glyph upright along the radial axis of its stone slab.
  vec2 gp = vec2(lp.y, lp.x) / max(gSize, 0.02);
  float glyphId = mod(mod(k + 16.0, N) + floor(fract(p_seed * 13.7) * 4.0), 4.0);
  float dOuter = oEase > 0.12 ? (wGlyph(gp, glyphId) * gSize) : 10.0;

  float dGlyph = min(dCenter, dOuter);
  float d = dGlyph;

  // Periodic luminous pulse sweeping radially outward from the center stone to the outer stones.
  float wavePulse = 0.74 + 0.26 * sin(ph * pulses - r * 5.2);

  if (S > 0.5) {
    float rimW = w * 1.45;
    float coreW = max(w * 0.48, pxFloor * 0.65);
    float rimMask = PIXEL > 0.0 ? step(d, rimW) : (1.0 - smoothstep(rimW - uvPx, rimW + uvPx, d));
    float chanMask = PIXEL > 0.0 ? step(d, w) : (1.0 - smoothstep(w - uvPx, w + uvPx, d));
    float coreMask = PIXEL > 0.0 ? step(dGlyph, coreW) : (1.0 - smoothstep(coreW - uvPx, coreW + uvPx, dGlyph));
    vec3 col = mix(c2, c0, chanMask);
    col = mix(col, c1, coreMask * (0.76 + 0.22 * wavePulse));
    float inkD = (d - rimW) * max(1.8, 0.20 / max(rimW * 2.0, 1e-4));
    return vec4(inked(col, inkD), rimMask);
  }

  float chan = fillw(d - w, w * 2.0);
  float core = fillw(dGlyph - w * 0.48, w);
  float scatter = halo(max(d - w * 0.85, 0.0), w * 3.0 + 0.026) * 0.76 * wavePulse;
  float outerBloom = halo(max(dGlyph - w, 0.0), w * 5.2 + 0.044) * 0.34 * wavePulse;

  float a = max(chan, max(scatter, outerBloom));
  vec3 col = mix(c2, c0, clamp(chan + 0.35 * scatter, 0.0, 1.0));
  col = mix(col, c1, core * (0.80 + 0.20 * wavePulse));
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});

/** Shimmering underwater caustic light web dancing over the submerged rune stones and water pool. */
export const waterCausticsWeb = defineShape({
  name: 'water-caustics-web',
  about:
    'Animated underwater caustic light ribbons dancing over the pool: c0 main caustic web, c1 bright caustic intersections, c2 deeper refracted shimmer.',
  params: {
    radius: 0.86,
    phase: 0,
    depth: 1.0,
    waveAmp: 1.0,
    solid: 0,
    seed: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  if (p_depth < 0.05) return vec4(0.0);

  float uvPx = max(length(fwidth(uv)) * 0.65, 0.002);
  float r = length(uv);
  float ph = p_phase * TURN;
  float s1 = fract(p_seed * 19.7) * 6.28;
  float wAmp = clamp(p_waveAmp, 0.25, 1.8);

  // Domain-warped periodic caustic interference field (integer multiples of ph ensure seamless loop).
  vec2 q = uv * 4.6;
  vec2 warp = 0.42 * wAmp * vec2(
    sin(q.y * 1.15 + ph + s1) + 0.5 * cos(q.x * 0.9 - ph * 2.0),
    cos(q.x * 1.15 - ph + s1) + 0.5 * sin(q.y * 0.9 + ph * 2.0)
  );
  vec2 p = q + warp;

  // Three rotated caustic wave planes produce authentic bright intersecting underwater light webs.
  float w1 = abs(sin(p.x * 1.35 + p.y * 0.55 + ph));
  float w2 = abs(sin(-p.x * 0.65 + p.y * 1.45 - ph));
  float w3 = abs(sin(p.x * 0.85 - p.y * 1.15 + ph * 2.0 + s1));

  float ridge1 = pow(1.0 - w1, 4.4);
  float ridge2 = pow(1.0 - w2, 4.4);
  float ridge3 = pow(1.0 - w3, 3.8);

  float web = clamp((ridge1 * ridge2 * 2.4 + max(ridge1, ridge2) * 0.46 + ridge3 * 0.32), 0.0, 1.0);
  float hotNodes = clamp(ridge1 * ridge2 * 3.6, 0.0, 1.0);

  // Confine caustics cleanly inside the water pool so nothing touches the quad border.
  float poolMask = smoothstep(p_radius, p_radius * 0.64, r);
  float strength = clamp(p_depth, 0.3, 1.7);

  if (S > 0.5) {
    float thresh = mix(0.62, 0.36, clamp((strength - 0.35) / 1.3, 0.0, 1.0));
    float field = web * step(r, p_radius * 0.92);
    float band = PIXEL > 0.0
      ? step(thresh, field)
      : smoothstep(thresh - uvPx * 1.5, thresh + uvPx * 1.5, field);
    float hot = step(thresh + 0.24, field + hotNodes * 0.28);
    vec3 col = mix(c2, c0, 0.72);
    col = mix(col, c1, hot * 0.82);
    return vec4(col, band);
  }

  float a = clamp(web * 0.56 * strength * poolMask, 0.0, 0.82);
  vec3 col = mix(c2, c0, smoothstep(0.15, 0.68, web));
  col = mix(col, c1, hotNodes * 0.85);
  return vec4(col, a);
}`,
});

/** Expanding concentric water surface ripples radiating outward from the glowing submerged stones. */
export const waterSurfaceRipples = defineShape({
  name: 'water-surface-ripples',
  about:
    'Expanding concentric water surface ripples with glistening wave crests: c0 ripple arc, c1 outer trough shimmer, c2 crest highlight.',
  thin: 'width',
  params: {
    radius: 0.90,
    width: 0.022,
    phase: 0,
    waveAmp: 1.0,
    solid: 0,
    seed: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  if (p_width < 0.001) return vec4(0.0);

  float uvPx = max(length(fwidth(uv)) * 0.6, 0.0018);
  float pxFloor = PIXEL > 0.0 ? 0.60 * PIXEL : 0.0;
  float w = max(p_width, pxFloor);

  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float ph = p_phase * TURN;
  float s1 = fract(p_seed * 13.1) * TURN;
  float wAmp = clamp(p_waveAmp, 0.25, 1.8);

  // Subtle organic wave wobble along the expanding ripple circles.
  float rw = r + 0.015 * wAmp * sin(4.0 * ang + ph + s1) + 0.008 * wAmp * cos(7.0 * ang - ph);

  // Two smoothly expanding concentric ripple waves (integer speed = 2.0 loops seamlessly over p_phase 0..1).
  float freq = 2.35;
  float wavePos = fract(rw * freq - p_phase * 2.0);
  float dRing = abs(wavePos - 0.5) / freq;

  // Fade ripples in smoothly near the central stone and taper them cleanly to zero before the pool rim.
  float env = smoothstep(0.14, 0.30, r) * smoothstep(p_radius, p_radius * 0.72, r);
  // Broken water-glint arc modulation so ripples read as natural glistening water rings, not mechanical bullseyes.
  float glintArc = 0.42 + 0.58 * sin(2.0 * ang + rw * 4.5 - ph + s1);
  float spec = pow(clamp(0.5 + 0.5 * cos(ang - 2.2 + 0.5 * sin(ph)), 0.0, 1.0), 3.0);

  if (S > 0.5) {
    float rwFlat = w * (0.85 + 0.25 * env);
    float arcCut = step(0.42, glintArc) * step(0.20, r) * step(r, p_radius * 0.92);
    float m = (PIXEL > 0.0 ? step(dRing, rwFlat) : (1.0 - smoothstep(rwFlat - uvPx, rwFlat + uvPx, dRing))) * arcCut;
    vec3 col = mix(c1, c0, 0.65);
    col = mix(col, c2, step(0.45, spec) * 0.85);
    return vec4(col, m);
  }

  float rwSoft = w * (0.75 + 0.45 * wAmp);
  float line = fillw(dRing - rwSoft, rwSoft * 2.2);
  float glowRing = halo(max(dRing - rwSoft, 0.0), rwSoft * 3.0 + 0.018) * 0.55;
  float a = max(line, glowRing) * env * (0.38 + 0.62 * glintArc);
  vec3 col = mix(c1, c0, clamp(line + 0.35 * glintArc, 0.0, 1.0));
  col = mix(col, c2, spec * line * 0.85);
  return vec4(col, clamp(a, 0.0, 0.92));
}`,
});
