// Shapes for `earth.burrow-ridge`:
// 1. `burrowMound`: the travelling ridge of sand pushed up by a hidden burrower, with transverse ripple bands,
//    a lit upper flank, a shaded lee flank and a granular speckle.
// 2. `burrowTrack`: the flattened wake of rippled sand left behind the ridge as it tunnels across the ground.
import { defineShape } from '../core/define.ts';

/** Raised sand ridge travelling across the ground, with arched ripple bands and lit/shaded flanks. */
export const burrowMound = defineShape({
  name: 'burrow-mound',
  about: 'A rounded ridge of sand moving along a path, its surface banded with transverse ripples and shaded on the lee side.',
  params: {
    /** Front (leading head) of the ridge along ground x, in effect units. */
    head: 0.0,
    /** Length of the raised ridge behind the head, in effect units. */
    length: 1.45,
    /** Half width of the ridge, in effect units. */
    width: 0.38,
    /** Ripple frequency along the track, in radians per effect unit. */
    freq: 11.0,
    /** Depth/contrast of the ripple bands (0..1). */
    depth: 0.7,
    /** Height and fullness of the hump (0.4..1.6). */
    hump: 1.0,
    /** Sideways weave of the path, in effect units. */
    bend: 0.2,
    /** Envelope: 1 is a full ridge, 0 flattens it into the sand. */
    fade: 1.0,
    /** Phase of the ripple bands, in radians. */
    phase: 0.0,
    /** Phase of the path weave, in radians. */
    wave: 0.0,
  },
  glsl: `vec4 shape(vec2 uv) {
  if (abs(uv.x) > 0.985 || abs(uv.y) > 0.985) return vec4(0.0);
  vec2 q = uv * SIZE;
  float yc = p_bend * sin(q.x * 2.35 + p_wave);
  float dy = q.y - yc;
  float d = p_head - q.x;
  float lead = p_width * 0.55;
  float frontEdge = smoothstep(-lead, lead * 0.35, d);
  float tailEdge = 1.0 - smoothstep(p_length * 0.55, p_length, d);
  float sw = p_width * mix(1.10, 0.62, smoothstep(0.05, max(p_length, 0.01), d));
  float uy = dy / max(sw * 1.45, 0.02);
  float cross = exp(-uy * uy * 2.4);

  float wob = vnoise(q * 2.6 + vec2(PLAY * 3.1, p_phase * 0.27)) - 0.5;
  float ripArg = (q.x + 0.70 * dy * dy) * p_freq + p_phase + 0.55 * wob;
  float rip = sin(ripArg);
  float ripH = 0.5 + 0.5 * rip;
  float env = frontEdge * tailEdge * cross;
  // Ripple crests rise and troughs dip, so the ridge edge and its relief both carry the bands.
  float body = env * p_fade * p_hump * (0.84 + 0.32 * p_depth * (ripH - 0.35));
  float cut = 0.16;
  float dSil = (cut - body) * 1.25;
  float a = fill(dSil);
  if (a < 0.004) return vec4(0.0);

  float crestLine = smoothstep(0.72, 0.98, rip);
  float crestBand = smoothstep(0.35, 0.90, rip);
  float troughBand = smoothstep(0.25, 0.85, -rip);
  float across = clamp(dy / max(sw * 1.1, 0.02), -1.2, 1.2);
  float lit = smoothstep(0.35, 1.0, across);
  float lee = smoothstep(0.30, 1.0, -across);

  vec2 sOff = vec2(PLAY * 11.7, fract(PLAY * 3.71) * 9.0 + SEED * 7.1);
  float grain = vnoise(q * 13.0 + sOff) * 0.6 + vnoise(q * 31.0 - sOff * 1.4) * 0.4;
  float sparkle = smoothstep(0.68, 0.94, vnoise(q * 43.0 + sOff * 2.1));

  vec3 col = c0;
  col = mix(col, c2, 0.42 * lit);
  col = mix(col, c1, 0.55 * lee);
  col = mix(col, c1, 0.78 * troughBand * p_depth);
  col = mix(col, c2, 0.62 * crestBand * p_depth);
  col = mix(col, c2, 0.55 * crestLine * p_depth);
  col *= 0.88 + 0.24 * grain;
  col = mix(col, c2, 0.45 * sparkle * crestLine * (0.35 + 0.65 * lit));
  col = inked(col, dSil);
  return vec4(col, a);
}`,
});

/** Flattened wake of rippled sand trailing behind the moving ridge. */
export const burrowTrack = defineShape({
  name: 'burrow-track',
  about: 'A low wake of disturbed, rippled sand trailing behind a burrow ridge and flattening as it settles.',
  params: {
    /** Front of the ridge the wake follows, along ground x in effect units. */
    head: 0.0,
    /** Length of the raised ridge ahead of the wake, in effect units. */
    length: 1.45,
    /** Half width of the ridge and wake, in effect units. */
    width: 0.38,
    /** Ripple frequency along the track, in radians per effect unit. */
    freq: 11.0,
    /** Depth/contrast of the ripple bands (0..1). */
    depth: 0.7,
    /** Sideways weave of the path, in effect units. */
    bend: 0.2,
    /** Envelope: 1 leaves the wake at full strength, 0 settles it flat into the sand. */
    fade: 1.0,
    /** Phase of the ripple bands, in radians. */
    phase: 0.0,
    /** Phase of the path weave, in radians. */
    wave: 0.0,
    /** How quickly the ripples thin out with distance behind the ridge. */
    decay: 1.0,
  },
  glsl: `vec4 shape(vec2 uv) {
  if (abs(uv.x) > 0.985 || abs(uv.y) > 0.985) return vec4(0.0);
  vec2 q = uv * SIZE;
  float sx = max(SIZE.x, 0.001);
  float yc = p_bend * sin(q.x * 2.35 + p_wave);
  float dy = q.y - yc;
  float d = p_head - q.x;
  float sw = p_width * 0.55;
  float uy = dy / max(sw * 1.45, 0.02);
  float cross = exp(-uy * uy * 2.4);
  float wake = smoothstep(p_length * 0.70, p_length * 0.98, d);
  float startEdge = smoothstep(-sx * 0.96, -sx * 0.96 + 1.0, q.x);
  float decay = exp(-max(d - p_length, 0.0) * p_decay);
  float env = cross * wake * startEdge * p_fade * (0.40 + 0.60 * decay);
  float ragged = vnoise(q * 8.0 + vec2(p_phase * 0.13, PLAY * 5.0));
  float cut = 0.13 + 0.07 * ragged;
  float dSil = (cut - env) * 1.25;
  float a = fill(dSil);
  if (a < 0.004) return vec4(0.0);

  float wob = vnoise(q * 2.6 + vec2(PLAY * 3.1, p_phase * 0.27)) - 0.5;
  float ripArg = (q.x + 0.70 * dy * dy) * p_freq + p_phase + 0.55 * wob;
  float rip = sin(ripArg);
  float crestLine = smoothstep(0.72, 0.98, rip);
  float crestBand = smoothstep(0.35, 0.90, rip);
  float troughBand = smoothstep(0.25, 0.85, -rip);
  float across = clamp(dy / max(sw * 1.1, 0.02), -1.2, 1.2);
  float lit = smoothstep(0.35, 1.0, across);
  float lee = smoothstep(0.30, 1.0, -across);
  float grain = vnoise(q * 12.0 + vec2(PLAY * 7.3, p_phase * 0.21)) * 0.6
              + vnoise(q * 29.0 - vec2(PLAY * 4.1, p_phase * 0.17)) * 0.4;
  vec3 col = mix(c0, c1, 0.30);
  col = mix(col, c2, 0.18 * lit);
  col = mix(col, c1, 0.30 * lee);
  col = mix(col, c1, 0.62 * troughBand * p_depth);
  col = mix(col, c2, 0.56 * crestBand * p_depth);
  col = mix(col, c2, 0.40 * crestLine * p_depth);
  col *= 0.88 + 0.22 * grain;
  return vec4(col, a);
}`,
});
