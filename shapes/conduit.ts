// Power conduit shapes: a faintly glowing carrier cable between two terminals, hot travelling energy packets with
// tapering trails, and pulsing terminal sockets at both ends.
import { defineShape } from '../core/define.ts';

/**
 * The faintly glowing conduit line spanning from -halfSpan to +halfSpan along the quad's x axis (in effect units,
 * read from SIZE). Uses `c0` (`primary`) for the inner filament, `c1` (`secondary`) for the darker casing, and
 * `c2` (`core`) for subtle carrier shimmer. Setting `width` to 0 thins the cable cleanly to nothing without pulling
 * its ends away from the terminals.
 */
export const conduitCable = defineShape({
  name: 'conduit-cable',
  about: 'A thin faintly glowing conduit cable with subtle casing edges and a calm carrier shimmer.',
  params: {
    /** Half the distance between origin and target, in effect units. */
    halfSpan: 1.8,
    /** Full thickness of the glowing cable in effect units; 0 draws nothing. */
    width: 0.07,
    /** Share of the span drawn from origin toward target, 0..1 (for the opening zip-in). */
    reach: 1,
    /** Flow direction: +1 origin to target, -1 target to origin, 0 bidirectional from centre. */
    dir: 1,
    /** Whole pulses per loop period (drives a subtle seamless carrier shimmer). */
    pulses: 3,
    /** Constant per-play phase offset, 0..1. */
    phase: 0,
    /** 1 in reduced motion (steady carrier line), 0 normally. */
    calm: 0,
    /** 1 on flat themes (crisp solid line), 0 on soft themes (soft outer glow). */
    flat: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  if (p_width < 0.015) return vec4(0.0);
  vec2 p = uv * SIZE;
  float span = max(p_halfSpan, 0.05);
  float sy = max(SIZE.y, 1e-4);

  // Segment runs from x0 (-span) to x1 (-span + 2*span*reach), keeping endpoints locked to the terminals.
  float rch = clamp(p_reach, 0.01, 1.0);
  float x0 = -span;
  float x1 = mix(-span, span, rch);
  float dx = max(x0 - p.x, max(p.x - x1, 0.0));
  float dLine = length(vec2(dx, p.y));
  float dUv = dLine / sy;
  float hw = max((p_width * 0.5) / sy, PIXEL * 0.55);

  // Subtle travelling shimmer along the faint carrier line (seamless for any whole p_pulses).
  float t = clamp((p.x + span) / (2.0 * span), 0.0, 1.0);
  float s = abs(p_dir) < 0.5 ? abs(t - 0.5) * 2.0 : (p_dir > 0.0 ? t : 1.0 - t);
  float n = max(1.0, floor(p_pulses + 0.5));
  float wave = p_calm > 0.5
    ? 0.5 + 0.5 * cos(U * 6.2831853)
    : 0.5 + 0.5 * cos((s * (1.2 + 0.4 * n) - U * n + p_phase) * 6.2831853);

  // Restrained outer casing (c1) and calm inner filament (c0) so travelling packets clearly pop off the line.
  float sheathA = stroke(dUv, hw * 1.15);
  float coreA = stroke(dUv, hw * 0.48);
  float glowA = EDGE * (0.16 + 0.1 * wave) * halo(max(dUv - hw * 0.5, 0.0), hw * 3.4 + 0.09)
    * (1.0 - smoothstep(0.84, 1.0, abs(uv.y))) * (1.0 - smoothstep(0.92, 1.0, abs(uv.x)));

  float bodyA = max(sheathA * mix(0.55, 1.0, p_flat), coreA * mix(0.75, 1.0, p_flat));
  float cover = max(bodyA, glowA);

  vec3 lineCol = mix(c1, c0, clamp(coreA * 0.85 + 0.18 * wave, 0.0, 1.0));
  lineCol = mix(lineCol, c2, coreA * (0.08 + 0.14 * wave));
  vec3 rgb = mix(c1, inked(lineCol, dUv - hw * 1.15), clamp(bodyA / max(cover, 1e-4), 0.0, 1.0));

  return vec4(rgb, clamp(cover, 0.0, 1.0));
}`,
});

/**
 * Bright energy packets travelling along the conduit from origin to target (or reversed / bidirectional).
 * Each packet is a short hot dash (`c0` core leading tip, `c1` primary body) with a tapering `c2` secondary trail.
 * Evaluates the two nearest packet slots so glow halos blend seamlessly with zero cell-boundary seams.
 */
export const conduitPackets = defineShape({
  name: 'conduit-packets',
  about: 'Short hot travelling energy dashes with tapering trails gliding smoothly along a conduit span.',
  params: {
    /** Half the distance between origin and target, in effect units. */
    halfSpan: 1.8,
    /** Whole packets per loop period (3 is one every 0.67 s on a 2 s loop). */
    pulses: 3,
    /** Flow direction: +1 origin to target, -1 target to origin, 0 bidirectional outward from centre. */
    dir: 1,
    /** Length of each dash and its trail, as a share of the conduit span. */
    dashLen: 0.24,
    /** Full thickness of each hot packet head, in effect units; 0 draws nothing. */
    dashWidth: 0.2,
    /** Constant per-play launch phase, 0..1. */
    phase: 0,
    /** 1 in reduced motion (pulses breathe gently in place), 0 normally. */
    calm: 0,
    /** 1 on flat themes, 0 on soft themes. */
    flat: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  if (p_dashWidth < 0.002) return vec4(0.0);
  vec2 p = uv * SIZE;
  float span = max(p_halfSpan, 0.05);
  float fullSpan = 2.0 * span;
  float sy = max(SIZE.y, 1e-4);

  // Normalized coordinate along the span, 0 at origin .. 1 at target.
  float t = (p.x + span) / fullSpan;
  float bodyClip = p_flat > 0.5 ? step(0.0, t) * step(t, 1.0) : smoothstep(-0.01, 0.025, t) * (1.0 - smoothstep(0.975, 1.01, t));
  // Soft glow tapers gently into the terminals so no vertical glow edge appears at the sockets.
  float glowClip = smoothstep(-0.02, 0.08, t) * (1.0 - smoothstep(0.92, 1.02, t));

  // Flow coordinate s: 0 at launch end, 1 at receive end.
  float bidir = step(abs(p_dir), 0.5);
  float s = bidir > 0.5 ? abs(t - 0.5) * 2.0 : (p_dir > 0.0 ? t : 1.0 - t);

  float n = max(1.0, floor(p_pulses + 0.5));
  float slots = 0.52 * n + 0.32;
  float flowU = p_calm > 0.5 ? 0.0 : U * n;
  float breathe = p_calm > 0.5 ? (0.62 + 0.38 * (0.5 - 0.5 * cos(U * 6.2831853))) : 1.0;

  float L = clamp(p_dashLen * (bidir > 0.5 ? 1.5 : 1.0), 0.04, 0.82 / slots);
  float scaleX = fullSpan * (bidir > 0.5 ? 0.5 : 1.0);
  float baseW = fract(flowU - s * slots - p_phase + 0.5) - 0.5;

  // Evaluate nearest packet slot and its neighbor (2 steps) so glow halos never clip at a slot boundary.
  float bestD = 1e5;
  float bestTail = 1.0;
  float bestHalfW = 0.0;
  float bloomA = 0.0;
  float bloomR = (p_dashWidth / sy) * 1.15 + 0.09;

  for (int j = 0; j < 2; j++) {
    float w = j == 0 ? baseW : (baseW > 0.0 ? baseW - 1.0 : baseW + 1.0);
    float along = w / slots;
    float uTail = clamp(along / max(L, 0.01), 0.0, 1.0);
    float dx = max(max(-along, 0.0), max(along - L, 0.0)) * scaleX;
    float taper = (1.0 - 0.78 * pow(uTail, 0.85)) * (1.0 - smoothstep(0.86, 1.0, uTail));
    float halfW = (p_dashWidth * 0.5 * breathe * taper) / sy;
    float dUv = (length(vec2(dx, p.y)) / sy) - halfW;
    if (dUv < bestD) {
      bestD = dUv;
      bestTail = uTail;
      bestHalfW = halfW;
    }
    // Natural isotropic 2D halo from the rounded dash distance, stronger near the hot nose.
    float h = EDGE * (0.68 * (1.0 - 0.55 * uTail)) * halo(max(dUv, 0.0), bloomR)
      * (1.0 - smoothstep(0.84, 1.0, abs(uv.y)));
    bloomA = max(bloomA, h);
  }

  float dashA = fillw(bestD, 0.35) * step(0.002, bestHalfW) * bodyClip;
  bloomA *= glowClip;
  float cover = max(dashA, bloomA);

  // White-hot leading tip (c0) -> bright primary dash (c1) -> deeper secondary trailing tip (c2).
  float hotHead = (1.0 - smoothstep(0.0, 0.48, bestTail)) * smoothstep(max(bestHalfW * 1.15, 0.02), 0.0, abs(p.y) / sy);
  vec3 bodyCol = mix(c1, c2, smoothstep(0.42, 0.96, bestTail));
  bodyCol = mix(bodyCol, c0, clamp(hotHead * 0.95, 0.0, 1.0));
  vec3 rgb = mix(mix(c1, c0, hotHead * 0.5), inked(bodyCol, bestD), clamp(dashA / max(cover, 1e-4), 0.0, 1.0));

  return vec4(rgb, clamp(cover, 0.0, 1.0));
}`,
});

/**
 * A crisp terminal socket at either end of the conduit: outer ring (c0 primary) and inner core (c1 core) over
 * a darker collar (c2 secondary) that pulses subtly as packets pass through.
 */
export const conduitNode = defineShape({
  name: 'conduit-node',
  about: 'A glowing terminal socket at the origin or target end of a power conduit.',
  params: {
    radius: 0.68,
    /** Arrival/launch pulse strength, 0..1. */
    pulse: 0,
    /** 1 on flat themes, 0 on soft themes. */
    flat: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float rad = p_radius * (0.94 + 0.14 * p_pulse);
  float dRing = abs(r - rad) - 0.11;
  float dCore = r - rad * (0.44 + 0.14 * p_pulse);
  float dBack = r - (rad + 0.06);

  float backA = fill(dBack) * mix(0.42, 0.94, p_flat);
  float ringA = fillw(dRing, 0.4);
  float coreA = fillw(dCore, 0.35);
  float haloA = EDGE * (0.38 + 0.42 * p_pulse) * halo(max(dBack, 0.0), 0.32) * (1.0 - smoothstep(0.88, 1.0, r));

  float solidA = max(backA, max(ringA, coreA));
  float cover = max(solidA, haloA);

  vec3 col = mix(c2, c0, clamp(ringA + 0.35 * p_pulse, 0.0, 1.0));
  col = mix(col, c1, clamp(coreA * (0.78 + 0.22 * p_pulse), 0.0, 1.0));
  vec3 rgb = mix(c0, inked(col, dBack), clamp(solidA / max(cover, 1e-4), 0.0, 1.0));

  return vec4(rgb, clamp(cover, 0.0, 1.0));
}`,
});
