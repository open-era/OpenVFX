// Pit-apron oil slick shapes: an organically seeping puddle with marbled thin-film iridescent bands
// painted purely from c0, c1, c2 (so every theme, element and recolour produces a true multi-band sheen),
// plus meandering capillary seep veins and satellite beads creeping along asphalt cracks.
import { defineShape } from '../core/define.ts';

/**
 * An organic seeping puddle whose surface shimmers with marbled cyclic thin-film colour bands.
 * c0, c1, c2 cycle smoothly across fluid-warped thickness contours so any 3-colour list makes a rich oil rainbow.
 */
export const oilSlick = defineShape({
  name: 'oil-slick',
  about: 'An organic seeping puddle with marbled thin-film interference bands and wet floodlight sheen.',
  params: {
    /** Base puddle radius in uv units (leave margin for irregular lobes and glow). */
    radius: 0.64,
    /** Irregularity of the creeping puddle outline (0.15..1.2). */
    jitter: 0.65,
    /** Density of thin-film interference colour bands across the slick (0.35..2). */
    bands: 1,
    /** Integer phase cycles per layer period (read from U so the loop is seamless). */
    cycles: 2,
    /** Wet floodlight sheen contrast (0.3..1.9). */
    sheen: 1,
    /** 0 normal, 1 reduced-motion (still marbled bands, no flow). */
    calm: 0,
  },
  thin: '',
  glsl: `vec3 oilSpectrum(float t, vec3 a, vec3 b, vec3 c, float soft) {
  float x = fract(t) * 3.0;
  float k1 = smoothstep(0.0 + soft, 1.0 - soft, clamp(x, 0.0, 1.0));
  float k2 = smoothstep(0.0 + soft, 1.0 - soft, clamp(x - 1.0, 0.0, 1.0));
  float k3 = smoothstep(0.0 + soft, 1.0 - soft, clamp(x - 2.0, 0.0, 1.0));
  vec3 ab = mix(a, b, k1);
  vec3 bc = mix(ab, c, k2);
  return mix(bc, a, k3);
}

vec4 shape(vec2 uv) {
  float seedA = fract(PLAY * 17.3) * 6.2831853;
  // Slight pit-apron camber elongation so the slick looks like a real spilled puddle, not a regular polygon.
  vec2 p = vec2(uv.x * 0.92, uv.y * 1.08);
  float ang = atan(p.y, p.x);
  float r = length(p);

  float wobble = 0.11 * sin(ang * 2.0 + seedA) + 0.075 * cos(ang * 3.0 - seedA * 1.6) + 0.04 * sin(ang * 4.0 + seedA * 0.8);
  float edgeNoise = (fbm(uv * 2.7 + vec2(fract(PLAY * 5.1) * 4.0, 2.3)) - 0.5) * 0.15;
  float edgeR = p_radius + (wobble + edgeNoise) * clamp(p_jitter, 0.1, 1.3);
  float d = r - edgeR;

  // Domain-warped fluid thickness field for marbled oil-slick ribbons (not a bullseye target).
  vec2 flowUv = uv * 2.1 + vec2(fract(PLAY * 7.7) * 3.0, 1.4);
  vec2 warp = vec2(fbm(flowUv + vec2(2.1, -1.7)), fbm(flowUv + vec2(-1.3, 2.6)));
  float swirl = fbm(flowUv + 0.72 * (warp - 0.5));
  float radial = clamp(1.0 - r / max(edgeR, 0.1), 0.0, 1.0);
  float cycles = max(1.0, floor(p_cycles + 0.5));
  float flow = mix(U * cycles, 0.0, clamp(p_calm, 0.0, 1.0));

  // Cyclic thin-film interference bands across c0 -> c1 -> c2 -> c0 (zero hardcoded colours).
  float bandFreq = 0.7 + 1.05 * clamp(p_bands, 0.3, 2.2);
  float phase = radial * bandFreq * 0.65 + swirl * 2.15 - flow;
  float sharpStep = mix(0.24, 0.02, smoothstep(0.08, 0.35, EDGE));
  vec3 irid = oilSpectrum(phase, c0, c1, c2, sharpStep);

  // Subtle wet floodlight reflection gliding across the glossy oil skin without blowing out to white.
  float lightAxis = dot(uv, vec2(-0.55, 0.83)) + 0.32 * (swirl - 0.5);
  float sheenWave = 0.5 + 0.5 * sin(flow * 6.2831853);
  float specBand = exp(-pow(abs((lightAxis - (0.08 + 0.14 * sheenWave)) * 5.5), 2.0));
  float rimGloss = smoothstep(-0.14, -0.02, d) * (1.0 - smoothstep(-0.02, 0.03, d));
  float glossAmt = clamp((specBand * 0.34 + rimGloss * 0.28) * clamp(p_sheen, 0.25, 2.0), 0.0, 0.52);

  vec3 col = mix(irid, mix(c2, c0, 0.5), glossAmt * 0.55);
  col *= 0.80 + 0.22 * clamp(p_sheen * 0.55, 0.3, 1.15) * (0.45 + 0.55 * radial);

  float body = fill(d);
  float outerHalo = EDGE * 0.34 * clamp(p_sheen * 0.6, 0.25, 1.1) * halo(max(d, 0.0), 0.13) * (1.0 - smoothstep(0.84, 0.99, length(uv)));
  float cover = max(body, outerHalo);
  vec3 finalRgb = mix(c1, inked(col, d), clamp(body / max(cover, 1e-4), 0.0, 1.0));
  return vec4(finalRgb, cover);
}`,
});

/**
 * Meandering capillary seep veins and tiny satellite oil beads creeping along asphalt cracks outside the slick.
 * c0 paints the glossy crack sheen, c1 the highlight crest, and c2 the deeper oil channel.
 */
export const seepVeins = defineShape({
  name: 'seep-veins',
  about: 'Meandering capillary oil channels and satellite beads creeping outward along pit-apron asphalt cracks.',
  params: {
    /** Radial reach of the crack channels inside the quad (0.35..0.9). */
    reach: 0.82,
    /** Line thickness in uv units. */
    width: 0.032,
    /** Integer sheen pulse cycles per layer period (read from U so the loop is seamless). */
    cycles: 2,
    /** 0 normal, 1 reduced-motion. */
    calm: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float r = length(uv);
  float baseSeed = fract(PLAY * 11.1) * 6.2831853;

  // Three asymmetric meandering tapered tarmac fissures creeping outward from the slick (no lollipop tip beads).
  float dMin = 10.0;
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    float a0 = baseSeed + fi * 2.18 + (hash21(vec2(fi + 3.1, floor(fract(PLAY) * 73.0))) - 0.5) * 0.72;
    vec2 dir = vec2(cos(a0), sin(a0));
    vec2 nrm = vec2(-dir.y, dir.x);
    float along = dot(uv, dir);
    float across = dot(uv, nrm);
    float len = p_reach * (0.72 + 0.25 * hash21(vec2(fi + 7.4, floor(fract(PLAY) * 59.0))));
    float bend = sin(along * 7.2 + fi * 2.5) * 0.08 + (vnoise(vec2(along * 6.5, fi * 4.1)) - 0.5) * 0.09;
    float tAlong = clamp((along - 0.30) / max(len - 0.30, 0.1), 0.0, 1.0);
    // Broad capillary channel at the puddle edge tapering cleanly to a fine hairline fissure tip.
    float w = max(p_width * (1.35 * (1.0 - 0.85 * tAlong)), 0.75 * PIXEL);
    float dSeg = max(abs(across - bend) - w * 0.5, max(0.28 - along, along - len));
    dMin = min(dMin, dSeg);
  }

  float solidCov = fill(dMin) * step(0.75 * px, max(p_width, PIXEL));
  float softCov = max(fill(dMin), EDGE * 0.5 * halo(max(dMin, 0.0), p_width * 1.6 + 0.02)) * (1.0 - smoothstep(0.84, 0.99, r));
  float a = mix(solidCov, softCov, smoothstep(0.08, 0.28, EDGE));

  float cycles = max(1.0, floor(p_cycles + 0.5));
  float wave = 0.5 + 0.5 * sin(r * 9.0 - mix(U * cycles * 6.2831853, 0.0, clamp(p_calm, 0.0, 1.0)));
  vec3 rgb = mix(c2, c0, 0.55 + 0.45 * wave);
  rgb = mix(rgb, c1, clamp(wave * 0.42, 0.0, 0.5));
  float inkD = dMin * max(1.0, 0.14 / max(p_width, 1e-4));
  return vec4(inked(rgb, inkD), a);
}`,
});
