// The screen shapes of the Earth's-shadow sky (ambient.atmosphere): the low haze, the shadow band, the pink rim above
// it and the dusk that takes them all. One shape each, so each is its own part with its own colours. uv is -1..1 across
// the whole screen, y up; the sky is everything above the horizon line `horizon`.
import { defineShape } from '../core/define.ts';

/**
 * Shared GLSL. `edgeY` is the shadow's upper edge: it stands `rise` above the horizon at the middle of the screen and
 * sags toward the sides by `arch`, with optional wave wobble (`wobble`). `cel` is 1 in a flat theme (hard edges, or
 * art pixels), where every gradient is drawn in a few solid steps instead of a smooth ramp.
 */
const SKY = `float edgeY(vec2 uv) {
  float x = uv.x * ASPECT * 0.5;
  float ph = 6.2831853 * (U + p_seed);
  float wob = p_wobble * (
    0.045 * sin(x * 4.0 + ph) +
    0.025 * sin(x * 8.5 - ph * 1.5 + 1.3)
  );
  return p_horizon + p_rise - p_arch * x * x + wob;
}
float cel() {
  return max(step(0.5, p_px), 1.0 - smoothstep(0.1, 0.4, EDGE));
}
float aboveHorizon(vec2 uv) {
  float a = uv.y - p_horizon;
  return mix(smoothstep(0.0, 0.03, a), step(0.0, a), cel());
}
float feather() {
  return 0.02 + 0.11 * p_soft;
}
`;

/** The shadow: the dark blue band standing on the horizon, optionally stratified into planetary atmosphere bands. */
export const earthShadow = defineShape({
  name: 'earth-shadow',
  about: 'The Earth\'s shadow on the sky: a dome of c0 standing on the horizon, deepening to c1 toward the ground, optionally stratified into waving planetary bands.',
  params: { horizon: -0.45, rise: 0.6, arch: 0.2, soft: 1, px: 0, bands: 1, wobble: 0, seed: 0 },
  glsl: `${SKY}
vec4 shape(vec2 uv) {
  float e = edgeY(uv);
  float d = e - uv.y;
  float f = feather();
  float inside = mix(smoothstep(-f, f, d), step(0.0, d), cel());
  float t = clamp(d / max(0.02, e - p_horizon), 0.0, 1.0);
  float steps = min(1.0, floor(t * 3.0) * 0.5);
  float k = mix(t, steps, cel());
  float bc = max(1.0, floor(p_bands + 0.5));
  if (bc > 1.5) {
    float x = uv.x * ASPECT * 0.5;
    float sway = p_wobble * 0.18 * sin(x * 5.0 + t * 9.0 + 6.2831853 * (U + p_seed));
    float stripe = 0.5 + 0.5 * sin((t * bc + sway) * 6.2831853);
    float bandTone = mix(stripe, step(0.5, stripe), cel());
    k = mix(k, clamp(k * 0.45 + bandTone * 0.55, 0.0, 1.0), 0.78);
  }
  vec3 colour = mix(c0, c1, k);
  return vec4(colour, inside * aboveHorizon(uv));
}`,
});

/**
 * The rim: the pink band just above the shadow's edge, hard against the shadow and fading upward. `width` is how far it
 * reaches, `wash` how far its colour has gone toward c1, the pale tone it loses itself in.
 */
export const skyRim = defineShape({
  name: 'sky-rim',
  about: 'The pink rim above the Earth\'s shadow: c0 right at the shadow\'s edge, going to c1 toward the top of the band and as `wash` rises from 0 to 1. `width` is its height in screen units.',
  params: { horizon: -0.45, rise: 0.6, arch: 0.2, width: 0.2, wash: 0, soft: 1, px: 0, bands: 1, wobble: 0, seed: 0 },
  glsl: `${SKY}
vec4 shape(vec2 uv) {
  float e = edgeY(uv);
  float h = uv.y - e;
  float t = h / max(0.01, p_width);
  float f = feather();
  // Against the shadow the edge is sharper than anywhere else: the band is lit from just there.
  float foot = mix(smoothstep(0.0, 0.5 * f, h), step(0.0, h), cel());
  float soft = foot * (1.0 - smoothstep(0.3, 1.0, t));
  float flat3 = step(0.0, h) * step(t, 1.0) * (1.0 - 0.5 * step(0.6, t));
  float body = mix(soft, flat3, cel());
  float bc = max(1.0, floor(p_bands + 0.5));
  if (bc > 1.5) {
    float rib = 0.5 + 0.5 * cos(t * bc * 3.14159265 + p_wobble * 2.4 * sin(uv.x * 4.0 + 6.2831853 * U));
    body *= mix(0.55 + 0.45 * rib, step(0.35, rib), cel() * 0.65);
  }
  float tone = clamp(t * 0.7 + p_wash, 0.0, 1.0);
  tone = mix(tone, step(0.5, tone), cel());
  return vec4(mix(c0, c1, tone), body * aboveHorizon(uv));
}`,
});

/** The haze: a low glow along the horizon. c0 at the ground, c1 where it thins. `depth` is its height in screen units. */
export const horizonHaze = defineShape({
  name: 'horizon-haze',
  about: 'A low haze along the horizon: c0 on the ground line, thinning to c1 and then to nothing `depth` above it.',
  params: { horizon: -0.45, depth: 0.4, soft: 1, px: 0 },
  glsl: `float cel() {
  return max(step(0.5, p_px), 1.0 - smoothstep(0.1, 0.4, EDGE));
}
vec4 shape(vec2 uv) {
  float a = uv.y - p_horizon;
  float t = a / max(0.02, p_depth);
  float soft = (1.0 - smoothstep(0.0, 1.0, t)) * smoothstep(0.0, 0.03, a);
  float flat2 = step(0.0, a) * step(t, 1.0) * (1.0 - 0.45 * step(0.5, t));
  float body = mix(soft, flat2, cel());
  float k = mix(clamp(t, 0.0, 1.0), step(0.5, t), cel());
  return vec4(mix(c0, c1, k), body);
}`,
});

/**
 * The dusk sky (`celestial: 0`, c0 high up warming to c1 along the horizon) or the celestial layer (`celestial: 1`:
 * moon/sun disc, 22-degree ice halo, tangent arcs/parhelia, eclipse corona and overhead aurora curtains using
 * c0 primary, c1 accent and c2 core).
 */
export const duskSky = defineShape({
  name: 'dusk-sky',
  about: 'The sky above the horizon in dusk colours (celestial 0) or celestial disc, halo, tangent arcs, eclipse corona and waving aurora curtains (celestial 1).',
  params: {
    horizon: -0.45,
    px: 0,
    celestial: 0,
    discX: 0,
    discY: 0.35,
    discSize: 0.08,
    haloRadius: 0.36,
    arcs: 0,
    aurora: 0,
    eclipse: 0,
    soft: 1,
    wobble: 0,
    seed: 0,
  },
  glsl: `float cel() {
  return max(step(0.5, p_px), 1.0 - smoothstep(0.1, 0.4, EDGE));
}
vec4 shape(vec2 uv) {
  float isFlat = cel();
  float a = uv.y - p_horizon;
  float above = mix(smoothstep(0.0, 0.03, a), step(0.0, a), isFlat);
  if (p_celestial < 0.5) {
    float t = clamp(a / max(0.1, 1.0 - p_horizon), 0.0, 1.0);
    float k = mix(1.0 - smoothstep(0.0, 0.85, t), min(1.0, floor((1.0 - t) * 3.0) * 0.5), isFlat);
    return vec4(mix(c0, c1, k), above);
  }
  if (above <= 0.001) return vec4(0.0);

  // Aspect-corrected coordinates centred on the celestial body.
  vec2 q = vec2((uv.x - p_discX) * ASPECT, uv.y - p_discY);
  float r = length(q);
  float ang = r > 1e-4 ? atan(q.y, q.x) : 0.0;
  float feath = 0.008 + 0.016 * clamp(p_soft, 0.2, 3.0);

  // 1. Celestial disc + soft atmospheric aura + optional eclipse occlusion and blazing diamond-ring corona.
  float discR = max(0.0, p_discSize);
  float discA = 0.0;
  float auraA = 0.0;
  float coronaA = 0.0;
  float occA = 0.0;
  float ecl = clamp(p_eclipse, 0.0, 1.0);
  if (discR > 0.004) {
    float edgeSoft = min(feath, discR * 0.35);
    discA = mix(1.0 - smoothstep(discR - edgeSoft, discR + edgeSoft, r), step(r, discR), isFlat);
    auraA = (1.0 - isFlat) * exp(-max(r - discR, 0.0) / max(0.05, discR * 1.6)) * 0.36 * (1.0 - 0.55 * ecl);
    if (ecl > 0.01) {
      // Occulting disc slides across from the upper-right to cover the disc at eclipse == 1.
      float slide = (1.0 - ecl) * discR * 1.95;
      vec2 occPos = vec2(slide * 0.85, slide * 0.45);
      float rOcc = length(q - occPos);
      float occR = discR * (0.94 + 0.08 * ecl);
      occA = mix(1.0 - smoothstep(occR - edgeSoft, occR + edgeSoft, rOcc), step(rOcc, occR), isFlat);
      // Corona flames out around the occulted limb; diamond glint peaks on one edge.
      float rayAng = ang * 10.0 + 6.2831853 * (U * 0.5 + p_seed);
      float rays = 0.65 + 0.35 * sin(rayAng) * cos(ang * 4.0 - 6.2831853 * p_seed);
      float cDist = abs(r - discR * 1.05);
      float cBand = discR * (0.35 + 0.65 * ecl) * rays;
      float cSoft = (1.0 - smoothstep(0.0, max(0.025, cBand), cDist)) * smoothstep(discR * 0.72, discR * 1.02, r);
      float cFlat = step(discR * 0.94, r) * step(r, discR * (1.14 + 0.22 * ecl * rays));
      float glint = exp(-length(q - vec2(discR * 0.95, discR * 0.25)) / max(0.02, discR * 0.42)) * ecl;
      coronaA = clamp((mix(cSoft * 0.85, cFlat, isFlat) + glint * (1.0 - isFlat * 0.4)) * ecl, 0.0, 1.0);
    }
  } else if (ecl > 0.05) {
    // Even if discSize is 0, eclipse darkens the celestial hub and flares a corona ring.
    float cR = 0.14;
    float dC = abs(r - cR);
    coronaA = mix(1.0 - smoothstep(0.0, 0.08, dC), step(dC, 0.025), isFlat) * ecl;
  }

  // 2. Atmospheric 22-degree ice halo ring around the celestial body (sharp inner edge, soft outer feather).
  float haloR = max(0.0, p_haloRadius);
  float haloA = 0.0;
  if (haloR > 0.01) {
    float hW = 0.016 + 0.014 * clamp(p_soft, 0.2, 3.0) * 0.4;
    float dr = r - haloR;
    float innerEdge = smoothstep(-hW * 0.9, 0.0, dr);
    float outerEdge = 1.0 - smoothstep(0.0, hW * 3.4, dr);
    float hSoft = innerEdge * outerEdge * 0.34;
    float hFlat = step(abs(dr), max(0.010, hW * 0.48));
    haloA = mix(hSoft, hFlat, isFlat);
  }

  // 3. Tangent halo arcs / parhelia (1..4: upper tangent, left/right sundogs, circumzenithal, lower tangent).
  float arcCount = floor(clamp(p_arcs, 0.0, 4.0) + 0.5);
  float arcA = 0.0;
  if (arcCount > 0.5) {
    float aR = max(haloR, discR + 0.20);
    float aW = 0.024 + 0.012 * clamp(p_soft, 0.2, 2.0);
    // Arc 1: upper tangent arc (curving upward from top of halo)
    vec2 qUp = vec2(q.x, q.y - aR * 1.04 - 0.18 * q.x * q.x / max(0.15, aR));
    float dUp = length(vec2(qUp.x * 0.42, qUp.y));
    float a1 = mix(1.0 - smoothstep(0.0, aW * 2.2, dUp), step(dUp, aW * 0.85), isFlat) * (1.0 - smoothstep(aR * 0.35, aR * 0.78, abs(q.x)));
    arcA = max(arcA, a1);
    if (arcCount > 1.5) {
      // Arc 2: twin left & right sundog (parhelion) luminous flares sitting on the halo sides and tapering outward.
      vec2 qDog = vec2(abs(q.x) - aR * 1.02, q.y);
      float dDog = length(vec2(qDog.x * 0.55, qDog.y * 1.35));
      float dogSoft = (1.0 - smoothstep(0.0, max(0.04, aR * 0.20), dDog)) * 0.85;
      float dogFlat = step(dDog, max(0.025, aW * 1.35));
      float tail = exp(-max(0.0, abs(q.x) - aR) / max(0.04, aR * 0.28)) * step(aR * 0.92, abs(q.x)) * (1.0 - smoothstep(0.0, aW * 1.6, abs(q.y))) * 0.55;
      float a2 = clamp(mix(dogSoft + tail, dogFlat, isFlat), 0.0, 1.0);
      arcA = max(arcA, a2);
    }
    if (arcCount > 2.5) {
      // Arc 3: circumzenithal upper rainbow arc higher above the halo
      float dZen = abs(length(vec2(q.x, q.y - aR * 1.65)) - aR * 0.52);
      float zMask = step(q.y, aR * 1.45) * (1.0 - smoothstep(aR * 0.25, aR * 0.65, abs(q.x)));
      float a3 = mix(1.0 - smoothstep(0.0, aW * 2.0, dZen), step(dZen, aW * 0.75), isFlat) * zMask;
      arcA = max(arcA, a3);
    }
    if (arcCount > 3.5) {
      // Arc 4: lower tangent arc beneath the halo
      vec2 qLo = vec2(q.x, q.y + aR * 1.04 + 0.18 * q.x * q.x / max(0.15, aR));
      float dLo = length(vec2(qLo.x * 0.44, qLo.y));
      float a4 = mix(1.0 - smoothstep(0.0, aW * 2.2, dLo), step(dLo, aW * 0.85), isFlat) * (1.0 - smoothstep(aR * 0.32, aR * 0.72, abs(q.x)));
      arcA = max(arcA, a4);
    }
  }

  // 4. Shimmering vertical aurora curtains rippling across the upper sky.
  float aurAmt = clamp(p_aurora, 0.0, 1.0);
  float aurA = 0.0;
  float aurGrad = 0.0;
  if (aurAmt > 0.01) {
    float x = uv.x * ASPECT * 0.65;
    float tShift = 6.2831853 * (U * 1.0 + p_seed);
    float wave1 = sin(x * 2.6 + tShift) * 0.14 + sin(x * 5.2 - tShift * 1.2 + 1.1) * 0.06;
    float wave2 = sin(x * 3.4 - tShift * 0.8 + 2.3) * 0.12 + sin(x * 6.8 + tShift) * 0.05;
    float base1 = p_horizon + 0.42 + wave1 * (1.0 + 0.4 * p_wobble);
    float base2 = p_horizon + 0.68 + wave2 * (1.0 + 0.4 * p_wobble);
    float h1 = uv.y - base1;
    float h2 = uv.y - base2;
    float ray1 = 0.55 + 0.45 * sin(x * 16.0 + wave1 * 14.0 + tShift * 2.0);
    float ray2 = 0.55 + 0.45 * sin(x * 21.0 - wave2 * 12.0 - tShift * 1.5);
    float c1Soft = smoothstep(0.0, 0.07, h1) * (1.0 - smoothstep(0.08, 0.52, h1)) * ray1;
    float c2Soft = smoothstep(0.0, 0.06, h2) * (1.0 - smoothstep(0.06, 0.44, h2)) * ray2 * 0.75;
    float c1Flat = step(0.0, h1) * step(h1, 0.34) * step(0.38, ray1);
    float c2Flat = step(0.0, h2) * step(h2, 0.26) * step(0.45, ray2);
    aurA = clamp(max(mix(c1Soft, c1Flat, isFlat), mix(c2Soft, c2Flat, isFlat)) * (0.45 + 0.55 * aurAmt), 0.0, 1.0);
    aurGrad = clamp(max(h1, h2) * 2.2, 0.0, 1.0);
  }

  // Composite with colour roles: c0 primary (halo/aurora base), c1 accent (arcs/aurora crest), c2 core (disc/corona).
  vec3 aurCol = mix(c0, c1, mix(aurGrad, step(0.45, aurGrad), isFlat));
  vec3 haloCol = mix(c0, c2, 0.32);
  vec3 arcCol = mix(c1, c2, 0.42);
  vec3 discCol = mix(c2, c0, 0.22);
  vec3 occCol = c1 * 0.14;
  vec3 corCol = mix(c0, c2, 0.72);

  float cover = 0.0;
  vec3 col = c0;
  if (aurA > 0.001) {
    col = aurCol;
    cover = aurA;
  }
  if (auraA > 0.001) {
    col = mix(col, haloCol, clamp(auraA / max(auraA + cover * 0.5, 1e-4), 0.0, 1.0));
    cover = max(cover, auraA);
  }
  if (haloA > 0.001) {
    col = mix(col, haloCol, clamp(haloA / max(haloA + cover * 0.5, 1e-4), 0.0, 1.0));
    cover = max(cover, haloA);
  }
  if (arcA > 0.001) {
    col = mix(col, arcCol, clamp(arcA / max(arcA + cover * 0.4, 1e-4), 0.0, 1.0));
    cover = max(cover, arcA);
  }
  if (coronaA > 0.001) {
    col = mix(col, corCol, clamp(coronaA / max(coronaA + cover * 0.3, 1e-4), 0.0, 1.0));
    cover = max(cover, coronaA);
  }
  if (discA > 0.001) {
    vec3 bodyCol = mix(discCol, occCol, occA * ecl);
    col = mix(col, bodyCol, clamp(discA / max(discA + cover * 0.2, 1e-4), 0.0, 1.0));
    cover = max(cover, discA);
  }
  return vec4(col, clamp(cover, 0.0, 1.0) * above);
}`,
});
