// Shapes for ice.ice-shelf-heat-pillars: a floating faceted ice shelf glowing from below, and rising glassy heat pillars.
// Every animated term reads U (layer time 0..1) with integer cycle counts per period, so sustained loops close seamlessly.
import { defineShape } from '../core/define.ts';

/**
 * Floating ice shelf slab with faceted glacial ridges and an underside warmed by drifting plumes.
 * c0: main ice slab body (secondary); c1: warm underside glow (primary); c2: crystalline facets & ridges (accent).
 */
export const iceShelfSlab = defineShape({
  name: 'ice-shelf-slab',
  about:
    'A faceted floating ice shelf lit from underneath by drifting warm plumes: c0 ice body, c1 underside glow, c2 crystal facets.',
  params: {
    /** How deeply warm underside light penetrates upward into the shelf (0.1..1). */
    depth: 0.6,
    /** Number of warm plumes pressing against the underside (1..6, rounded). */
    count: 3,
    /** Integer cycles plumes drift sideways per period (-3..3, rounded). */
    drift: 1,
    /** Constant per-play phase offset 0..1. */
    phase: 0,
    /** 1 for flat/opaque styles (fx.look.solid > 0), 0 for soft translucent glow. */
    solid: 0,
    /** Vertical thickness scale for solid opening and closing (0..1) so flat styles vanish cleanly with no ink splinters. */
    open: 1,
    /** Brightness pulse strength (0..1). */
    pulse: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  float op = clamp(p_open, 0.0, 1.0);
  if (op <= mix(0.02, 0.18, S)) return vec4(0.0);

  float count = clamp(floor(p_count + 0.5), 1.0, 6.0);
  float drift = floor(p_drift + 0.5);
  float ph = fract(p_phase);
  float breath = 0.88 + 0.12 * p_pulse * cos(TURN * U);

  // Accumulate heat from each drifting plume pressing upward against the shelf underside.
  float plumeHeat = 0.0;
  float driftBias = clamp(drift, -3.0, 3.0) * 0.045;
  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    if (fi < count) {
      float t = fract((fi + 0.5) / count + U * drift + ph);
      float env = smoothstep(0.0, 0.15, t) * (1.0 - smoothstep(0.85, 1.0, t));
      float px = (t - 0.5) * 1.62;
      float dx = (uv.x - px) / (0.25 + 0.08 / count);
      float wake = clamp((uv.x - px) * driftBias * 4.0, -0.35, 0.35);
      float h = env * exp(-dx * dx * (2.0 - wake));
      plumeHeat += h;
    }
  }
  float heat = clamp(plumeHeat, 0.0, 1.4);

  // Sculptural floating glacial shelf: stepped crystalline peaks on top, bevelled cliff ends, warm scalloped ceiling below.
  // Scales cleanly from full width while thickening/thinning vertically so pillars stay tucked beneath it.
  float xScale = mix(0.55, 1.0, smoothstep(0.0, 0.55, op));
  float halfW = (0.88 - 0.11 * clamp((0.15 - uv.y) * 0.72, 0.0, 1.0)) * xScale;
  float xNorm = uv.x / max(halfW, 0.05);
  float edgeTaper = smoothstep(0.62, 1.02, abs(xNorm));
  float peakA = abs(fract(uv.x * 1.45 + ph * 0.5) - 0.5) * 2.0;
  float peakB = abs(fract(uv.x * 2.85 + 0.31) - 0.5) * 2.0;
  float ridge = 0.18 * (1.0 - peakA) + 0.09 * (1.0 - peakB) - 0.08;
  float yTop = (0.58 + ridge - 0.34 * edgeTaper) * op;
  float scallop = 0.04 * sin(uv.x * 6.2 + ph * TURN) + 0.10 * clamp(heat, 0.0, 1.0);
  float yBot = (-0.54 + scallop + 0.14 * edgeTaper) * op;

  float dX = abs(uv.x) - halfW;
  float dY = max(uv.y - yTop, yBot - uv.y);
  vec2 qOut = max(vec2(dX, dY), vec2(0.0));
  float d = length(qOut) + min(max(dX, dY), 0.0);

  float body = fill(d);
  float v = clamp((uv.y - yBot) / max(yTop - yBot, 0.12), 0.0, 1.0);

  // Bold crystalline cleavage facets & glacial ridges in c0 (secondary) and c2 (accent).
  float f1 = sin(uv.x * 7.2 + uv.y * 4.8 + ph * TURN);
  float f2 = sin(uv.x * 12.0 - uv.y * 5.6 + 1.3);
  float rawFacet = f1 * 0.6 + f2 * 0.4;
  float facet = mix(smoothstep(-0.18, 0.32, rawFacet), step(0.10, rawFacet), S);
  float topRim = mix(smoothstep(0.64, 0.90, v), step(0.70, v), S);
  float fracture = 1.0 - smoothstep(0.0, mix(0.08, 0.055, S), abs(sin(uv.x * 5.4 - uv.y * 3.4 + ph * 4.0)));
  float accentMix = clamp(0.32 * facet + 0.66 * topRim + 0.34 * fracture * step(0.28, v), 0.0, 1.0);
  vec3 iceCol = mix(c0, c2, accentMix);

  // Warm underside glow spreading upward into the shelf by p_depth, brightest directly above rising plumes.
  float reach = clamp(p_depth, 0.1, 1.0) * (0.36 + 0.74 * clamp(heat, 0.0, 1.2));
  float warmRaw = clamp(1.0 - v / max(reach, 0.08), 0.0, 1.0) * breath;
  float warmBand = mix(pow(warmRaw, 1.0), floor(warmRaw * 3.0 + 0.35) / 3.0, S);
  float lipHot = clamp((1.0 - smoothstep(0.0, 0.20 + 0.18 * clamp(p_depth, 0.1, 1.0), v)) * (0.45 + 0.65 * heat), 0.0, 1.0);
  vec3 warmCol = mix(c1, mix(c1, c2, 0.35), lipHot * 0.5);
  vec3 slabRgb = mix(iceCol, warmCol, clamp(warmBand * (0.68 + 0.42 * clamp(heat, 0.0, 1.0)), 0.0, 1.0));

  // Soft themes add an ambient subsurface glow halo under the warm shelf lip; flat themes stay strictly solid.
  float boxMask = 1.0 - smoothstep(0.84, 0.99, max(abs(uv.x), abs(uv.y)));
  float underMask = (1.0 - smoothstep(-0.45, 0.22, uv.y));
  float glowA = (1.0 - S) * EDGE * 0.60 * halo(max(d, 0.0), 0.25) * underMask * boxMask * (0.38 + 0.62 * clamp(heat, 0.0, 1.0)) * breath * op;

  float cover = max(body, glowA);
  vec3 bodyInked = inked(slabRgb, d);
  vec3 finalRgb = mix(c1, bodyInked, clamp(body / max(cover, 1e-4), 0.0, 1.0));
  return vec4(finalRgb, cover);
}`,
});

/**
 * Rising glassy pillars of warm water climbing from thermal bases toward the ice shelf underside.
 * Upward-bowed convective ripples and flared buoyant roots keep them reading clearly as rising plumes, never icicles.
 * c0: warm pillar body (primary); c1: hot central core & convective crests (core); c2: deep outer sleeve & base (secondary).
 */
export const heatPillars = defineShape({
  name: 'heat-pillars',
  about:
    'Glassy columns of warm water rising from buoyant bases toward an ice shelf: c0 pillar body, c1 hot inner core, c2 outer sleeve.',
  params: {
    /** Number of pillars (1..6, rounded). */
    count: 3,
    /** Integer cycles pillars drift sideways per period (-3..3, rounded). */
    drift: 1,
    /** Base pillar half-width in uv units. */
    width: 0.115,
    /** Constant per-play phase offset 0..1. */
    phase: 0,
    /** 1 for flat/opaque styles (fx.look.solid > 0), 0 for soft translucent glow. */
    solid: 0,
    /** Vertical climb progress 0..1 (for opening without alpha ghosts). */
    rise: 1,
    /** Calm mode (1 freezes wavy convection for reduced motion). */
    calm: 0,
  },
  thin: 'width',
  glsl: `vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  float rise = clamp(p_rise, 0.0, 1.0);
  float baseW = p_width;
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  // Cut off cleanly once a pillar thins to a hairline in flat styles, while staying well below active column widths even at 96px pixel art.
  float minW = mix(0.005, max(0.030, 0.55 * px), S);
  if (rise <= mix(0.03, 0.14, S) || baseW <= minW) return vec4(0.0);

  float count = clamp(floor(p_count + 0.5), 1.0, 6.0);
  float drift = floor(p_drift + 0.5);
  float ph = fract(p_phase);
  float live = 1.0 - clamp(p_calm, 0.0, 1.0);

  float yTopLimit = mix(-0.55, 0.90, rise);
  float yBotLimit = -0.88;
  float h = clamp((uv.y - yBotLimit) / max(yTopLimit - yBotLimit, 0.12), 0.0, 1.0);

  float dMin = 10.0;
  float bestCore = 0.0;
  float bestWave = 0.0;
  float bestEnv = 0.0;
  float bestCap = 0.0;
  float bestFoot = 0.0;

  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    if (fi < count) {
      float t = fract((fi + 0.5) / count + U * drift + ph);
      float env = smoothstep(0.0, 0.15, t) * (1.0 - smoothstep(0.85, 1.0, t));
      float colVar = 0.88 + 0.20 * sin(fi * 2.7 + ph * 5.0);
      float nominalW = baseW * env * colVar;
      // Skip edge-wrapping pillars once they thin below minW so flat styles never draw a 1-pixel ink hair.
      if (nominalW > minW) {
        float topX = (t - 0.5) * 1.62;
        float lean = clamp(drift, -3.0, 3.0) * 0.07 * (1.0 - h);
        float sway = live * 0.026 * sin(h * TURN * 1.5 - U * TURN * 2.0 + fi * 2.1) * (1.0 - 0.35 * h);
        float cx = topX - lean + sway;

        float footFlare = 1.0 + 0.52 * exp(-h * h * 24.0);
        float shaftPulse = 1.0 + live * 0.11 * sin(h * TURN * 2.0 - U * TURN * 2.0 + fi * 1.9);
        float capFlare = 1.0 + 0.44 * smoothstep(0.74, 1.0, h);
        float footRound = sqrt(clamp(1.0 - pow(max(0.0, (0.09 - h) / 0.09), 2.0), 0.04, 1.0));
        float w = nominalW * footFlare * footRound * shaftPulse * capFlare;

        float dX = abs(uv.x - cx) - w;
        float dY = max(uv.y - yTopLimit, yBotLimit - uv.y);
        float dk = length(max(vec2(dX, dY), vec2(0.0))) + min(max(dX, dY), 0.0);

        if (dk < dMin) {
          dMin = dk;
          float relX = abs(uv.x - cx) / max(w, 0.004);
          bestCore = clamp(1.0 - relX / 0.54, 0.0, 1.0);
          bestWave = 0.5 + 0.5 * sin((h - relX * 0.22) * TURN * 3.0 - live * U * TURN * 2.0 + fi * 1.7);
          bestEnv = env;
          bestCap = smoothstep(0.70, 0.99, h) * clamp(1.0 - relX * 0.6, 0.0, 1.0);
          bestFoot = exp(-h * h * 20.0) * clamp(1.0 - relX * 0.7, 0.0, 1.0);
        }
      }
    }
  }

  if (dMin > 5.0) return vec4(0.0);

  float body = fill(dMin);
  float softDepthFade = mix(smoothstep(0.0, 0.18, h), 1.0, S);
  float bodyA = body * softDepthFade * step(0.05, bestEnv);

  // Shading: c2 (secondary) cool sea-floor sleeve, c0 (primary) rising warm column, c1 (core) hot central convection & cap.
  float sleeveT = mix(smoothstep(0.06, 0.55, h), step(0.28, h), S);
  vec3 col = mix(c2, c0, sleeveT);
  float spineMask = mix(bestCore * (0.48 + 0.52 * h), step(0.38, bestCore) * step(0.14, h), S);
  float waveBand = mix(bestWave * 0.42 * bestCore, step(0.68, bestWave) * step(0.22, bestCore) * 0.62, S);
  float hotMask = clamp(spineMask * 0.68 + bestCap * 0.80 + waveBand + bestFoot * 0.32, 0.0, 1.0);
  col = mix(col, c1, hotMask);

  // Soft themes add luminous thermal aura around rising pillars; flat themes remain opaque with crisp ink outline.
  float boxMask = 1.0 - smoothstep(0.86, 0.99, max(abs(uv.x), abs(uv.y)));
  float haloA = (1.0 - S) * EDGE * 0.50 * halo(max(dMin, 0.0), 0.15) * softDepthFade * boxMask * step(0.05, bestEnv);

  float cover = max(bodyA, haloA);
  float inkD = dMin * max(1.0, 0.085 / max(baseW, 0.02));
  vec3 bodyInked = inked(col, inkD);
  vec3 finalRgb = mix(c0, bodyInked, clamp(bodyA / max(cover, 1e-4), 0.0, 1.0));
  return vec4(finalRgb, cover);
}`,
});
