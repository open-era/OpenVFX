// Shapes for impact.heel-stomp-floor-tremor: pale hardwood dojo floorboards whose wood grain bends radially
// under an expanding stomp shockwave and settles flat with a faint lingering glow inside every plank seam.
import { defineShape } from '../core/define.ts';

/** Circular patch of pale hardwood dojo floorboards with live radial grain bending and glowing plank seams. */
export const stompDojoPlanks = defineShape({
  name: 'stomp-dojo-planks',
  about: 'Hardwood dojo floorboards whose grain lines bow outward as a shockwave passes, leaving glowing seams.',
  params: {
    waveR: 0.0,
    bend: 1.0,
    seamGlow: 1.0,
    planks: 7.0,
  },
  glsl: `
vec4 shape(vec2 uv) {
  float r = length(uv);
  float plateR = 0.90;
  float dPlate = r - plateR;
  float mask = fillw(dPlate, 0.36);
  if (mask <= 0.001 && EDGE < 0.2) return vec4(0.0);

  // Radial displacement wave: bows wood grain and plank lines outward right at the passing shockwave front (p_waveR).
  float wr = clamp(p_waveR, 0.0, 1.25);
  float waveBand = exp(-pow(abs((r - wr) / 0.15), 2.0));
  float waveDecay = 1.0 - smoothstep(0.68, 1.15, wr);
  float dispAmp = 0.135 * clamp(p_bend, 0.2, 2.0) * waveBand * waveDecay * smoothstep(0.02, 0.14, r);
  vec2 dir = r > 1e-4 ? (uv / r) : vec2(0.0);
  // Warped board coordinates (pushed radially away from the impact point as the tremor passes, settling flat behind it).
  vec2 wp = uv - dir * dispAmp;

  // Long parallel hardwood dojo floorboards with sparse staggered end-joints (reads as wood planks, never bricks).
  float nPlanks = max(4.0, floor(p_planks + 0.5));
  float py = (wp.y + 1.0) * 0.5 * nPlanks;
  float plankIdx = floor(py);
  float plankLocalY = fract(py);
  float seamY = min(plankLocalY, 1.0 - plankLocalY);
  float seamLineY = 1.0 - smoothstep(0.018, 0.068, seamY);

  // Sparse end-joints: crisp hairline width matching the horizontal plank seams.
  float rowOff = fract(plankIdx * 0.61 + 0.23);
  float px = fract(wp.x * 0.26 + rowOff);
  float seamX = min(px, 1.0 - px);
  float seamLineX = (1.0 - smoothstep(0.002, 0.008, seamX)) * 0.72;
  float seamMask = clamp(max(seamLineY, seamLineX), 0.0, 1.0) * mask;

  // Flowing pale wood grain lines running lengthwise along each board, visibly bent by the shockwave in ALL themes!
  float boardVar = hash21(vec2(plankIdx, floor(fract(PLAY * 19.0) * 17.0)));
  float grainNoise = vnoise(vec2(wp.x * 3.2 + boardVar * 4.0, wp.y * 14.0));
  float grainLines = 0.5 + 0.5 * sin(wp.y * nPlanks * 11.0 + grainNoise * 3.6 + boardVar * 6.28);
  float grainPeak = smoothstep(0.52, 0.90, grainLines);
  float grainStreak = smoothstep(0.68, 0.94, grainLines) * (1.0 - seamMask);

  // Radial vignette so the floor patch AND its glowing seams melt smoothly into the ground around the stance plate.
  float radialFade = 1.0 - smoothstep(plateR * 0.62, plateR, r);
  float edgeSoft = EDGE < 0.2 ? mask : (mask * radialFade);

  // Seams ignite behind the passing shockwave front and hold a calm luminous glow as the boards settle back flat!
  float passed = smoothstep(wr + 0.08, wr - 0.12, r);
  float sg = clamp(p_seamGlow, 0.0, 2.0);
  float seamFade = EDGE < 0.2 ? 1.0 : radialFade;
  float litSeam = seamMask * passed * seamFade * clamp(0.42 + 0.58 * sg, 0.0, 1.5);

  // Vivid hardwood boards in c0 (secondary), glowing seams & wave-bent grain in c1 (accent), impact crest sheen in c2 (core).
  float boardTone = 0.66 + 0.16 * boardVar + 0.18 * grainPeak;
  vec3 woodCol = c0 * boardTone;
  woodCol = mix(woodCol, mix(c0, c1, 0.30), grainStreak * 0.35);
  // Highlight the bowed wood grain right on the crest of the shockwave ring.
  woodCol = mix(woodCol, mix(c0, c1, 0.58), waveBand * waveDecay * (0.42 + 0.38 * grainPeak));
  // Faint seam recess when unlit, luminous glow in c1/c2 once the shockwave wakes each seam!
  vec3 seamCol = mix(c0 * 0.44, mix(c1, c2, 0.42), clamp(passed * (0.55 + 0.45 * sg), 0.0, 1.0));
  vec3 col = mix(woodCol, seamCol, seamMask * 0.90);
  // Subtle bright crest line right on the passing wave front.
  col = mix(col, c2, waveBand * waveDecay * 0.34);

  if (EDGE < 0.2) {
    // Crisp stylised wood-grain streaks + glowing seams in toon & pixel so boards clearly read as hardwood planks!
    vec3 flatWood = c0 * (0.72 + 0.14 * step(0.5, boardVar) + 0.14 * step(0.62, grainLines));
    flatWood = mix(flatWood, c0 * 0.60, step(0.84, 1.0 - grainLines) * 0.32);
    col = mix(flatWood, mix(c1, c2, 0.38), step(0.42, seamMask));
    col = mix(col, c2, step(0.52, waveBand * waveDecay) * 0.55);
    col = inked(col, dPlate);
  }

  float seamHalo = EDGE * 0.28 * sg * litSeam * radialFade;
  float a = max(edgeSoft * 0.88, clamp(litSeam * 0.94 + seamHalo, 0.0, 1.0));
  if (EDGE < 0.2) a = mask;
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});

/** Crisp expanding shockwave ring of light radiating outward across the hardwood boards. */
export const stompShockRing = defineShape({
  name: 'stomp-shock-ring',
  about: 'An expanding floor shockwave ring with a bright leading edge and subtle grain-ripple flare.',
  params: {
    radius: 0.5,
    width: 0.10,
    fade: 1.0,
    glow: 1.0,
  },
  glsl: `
vec4 shape(vec2 uv) {
  float fd = clamp(p_fade, 0.0, 1.0);
  float w = clamp(p_width, 0.0, 0.24);
  if (fd <= 0.01 || w <= 0.004) return vec4(0.0);

  float r = length(uv);
  float rad = clamp(p_radius, 0.04, 0.90);
  // Subtle organic tremor whisper around the true circular expanding ring front.
  float ang = atan(uv.y, uv.x);
  float ripple = 0.006 * sin(ang * 8.0 + rad * 10.0);
  float d = abs(r - (rad + ripple)) - w * 0.5;
  float body = fillw(d, 0.28);

  // Leading outer lip is hotter (c1 core), trailing wake shifts cleanly through c0 (primary) to c2 (accent).
  float trail = clamp((rad - r) / max(w * 1.1, 0.02) + 0.5, 0.0, 1.0);
  vec3 col = mix(c1, mix(c0, c2, 0.35 * trail), smoothstep(0.15, 0.85, trail));

  float gl = clamp(p_glow, 0.25, 1.85);
  float quadFade = 1.0 - smoothstep(0.84, 0.99, r);
  float haloA = EDGE * 0.48 * gl * halo(max(d, 0.0), w * 2.2 + 0.04) * quadFade;
  float a = max(body * quadFade, haloA) * (EDGE < 0.2 ? step(0.18, fd) : fd);

  if (EDGE < 0.2) {
    col = mix(c1, c0, step(0.45, trail));
  }
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});

/** Crisp heel-stomp contact impact burst right at the stance-plate center on touchdown. */
export const stompImpactCore = defineShape({
  name: 'stomp-impact-core',
  about: 'A short sharp floor-contact impact flash and radial pressure star at the moment the heel lands.',
  params: {
    rays: 8.0,
  },
  glsl: `
vec4 shape(vec2 uv) {
  float r = length(uv);
  if (r > 0.98) return vec4(0.0);

  float ang = atan(uv.y, uv.x);
  float spike = pow(0.5 + 0.5 * cos(ang * floor(p_rays + 0.5)), 2.2);
  float edge = mix(0.36, 0.84, spike);
  float d = r - edge;
  float body = fillw(d, 0.28);

  float haloA = EDGE * 0.50 * halo(max(d, 0.0), 0.16) * (1.0 - smoothstep(0.82, 0.99, r));
  vec3 col = mix(c0, mix(c1, c2, smoothstep(0.28, 0.82, r)), smoothstep(0.12, 0.62, r));
  if (EDGE < 0.2) {
    col = mix(c0, c1, step(0.32, r));
    col = inked(col, d);
  }
  return vec4(col, clamp(max(body, haloA), 0.0, 1.0));
}`,
});
