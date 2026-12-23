// A kettle lid and the ring of light that laps it. Both read U (layer time 0..1) and repeat a whole number of times
// per layer period, never T or SEED, so a looping effect shows no jump at the seam.
import { defineShape } from '../core/define.ts';

/** A round pot lid seen from above: a domed face, a rim band, a groove, a knob, and a sheen that glides across it. */
export const kettleLid = defineShape({
  name: 'kettle-lid',
  about:
    'A pot lid from above: c0 the face, c1 sheen, rim gleam and knob, c2 the shaded edge, groove and knob ring. ' +
    'radius is the lid as a fraction of the quad half-size.',
  params: {
    radius: 0.8,
    /** Knob size as a share of the lid, 0 for none. */
    knob: 0.2,
    /** Passes of the sheen across the lid per period (rounded), 0 for none. */
    shine: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float len = length(uv);
  float R = p_radius;
  float d = len - R;
  float k = len / R;
  vec2 q = uv / R;
  // Face: lighter toward the upper left, shaded toward the rim.
  vec3 col = mix(c0, c2, smoothstep(0.3, 1.0, k) * 0.85);
  col = mix(col, c1, 0.18 * (1.0 - smoothstep(0.0, 0.9, length(q - vec2(-0.3, 0.35)))));
  // A groove and a gleaming rim band.
  col = mix(col, c2, stroke(len - 0.72 * R, 0.014 * R) * 0.9);
  col = mix(col, c2, stroke(len - 0.45 * R, 0.01 * R) * 0.6);
  col = mix(col, c1, stroke(len - 0.93 * R, 0.035 * R) * 0.55);
  // A sheen gliding across the face, a whole number of times per period.
  float passes = floor(p_shine + 0.5);
  float at = mix(-1.7, 1.7, fract(U * max(passes, 1.0)));
  float band = (1.0 - smoothstep(0.0, 0.32, abs(dot(q, vec2(0.7071, 0.7071)) - at))) * step(0.5, passes);
  col = mix(col, c1, band * 0.4 * step(k, 0.97));
  // The knob in the middle.
  float kr = p_knob * R;
  float kd = len - kr;
  col = mix(col, c2, stroke(kd - 0.02 * R, 0.025 * R) * step(0.001, p_knob));
  col = mix(col, mix(c1, c0, 0.25), fill(kd) * step(0.001, p_knob));
  return vec4(inked(col, d), fill(d));
}`,
});

/**
 * A ring of light that laps: a bright arc with a hot head, and behind it a dimmer trace that thins away before the
 * head comes round again. In flat styles the trace is a thinner line, never see-through paint.
 */
export const lapRing = defineShape({
  name: 'lap-ring',
  about:
    'A ring with a bright arc chasing round it: c0 the arc, c1 its hot head, c2 the dim trace left behind. radius and ' +
    'width are fractions of the quad half-size.',
  params: {
    radius: 0.7,
    width: 0.09,
    /** Length of the bright arc, in turns of the ring. */
    arc: 0.22,
    /** Strength of the trace behind the arc, 0 for none. */
    trace: 1,
    /** Laps per period (rounded); negative runs the other way, 0 holds the head still. */
    spin: 2,
    /** Where the head starts, in turns. */
    phase: 0,
    /** 1 draws with no see-through paint, for flat styles. */
    solid: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  float len = length(uv);
  float laps = floor(abs(p_spin) + 0.5);
  float s = p_spin < 0.0 ? -1.0 : 1.0;
  float head = TURN * (p_phase + s * laps * U);
  float behind = mod(s * (head - atan(uv.y, uv.x)), TURN) / TURN;   // turns behind the head, 0..1
  float arc = max(p_arc, 0.02);
  // The bright arc, brightest at the head; then the trace, dimmer, gone before the head returns.
  float bright = 1.0 - smoothstep(arc * 0.3, arc, behind);
  float tail = p_trace * 0.55 * (1.0 - smoothstep(arc * 0.8, 0.94, behind)) * step(0.0, p_trace);
  float I = clamp(max(bright, tail), 0.0, 1.0);
  float hot = (1.0 - smoothstep(0.0, arc * 0.35, behind)) * bright;
  float w = p_width;
  float dr = abs(len - p_radius) - 0.5 * w;
  float inkD = dr * max(1.0, 0.12 / max(0.5 * w, 1e-4));
  vec3 col = mix(mix(c2, c0, smoothstep(0.0, 0.5, bright)), c1, hot);
  // Soft styles: the ring's coverage times its strength, a glow round it, and a bead of light at the head.
  vec2 hp = p_radius * vec2(cos(head), sin(head));
  float dh = length(uv - hp) - w * 0.8;
  float bead = max(fill(dh), EDGE * halo(max(dh, 0.0), 0.16));
  float aSoft = max(fill(dr) * I + EDGE * 0.5 * halo(max(dr, 0.0), w * 2.0) * bright, bead);
  vec3 colSoft = mix(col, c1, bead);
  // Flat styles: a solid line whose width follows its strength, at least a pixel and a half wide, then gone.
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float wS = w * (0.4 + 0.6 * smoothstep(0.08, 0.5, I)) * step(0.06, I);
  float dS = abs(len - p_radius) - 0.5 * wS;
  float aSolid = max(stroke(dS, max(0.5 * wS, 0.75 * PIXEL)) * step(0.75 * px, wS), step(dh, 0.0) * step(0.001, bright));
  vec3 colFlat = mix(col, c1, step(dh, 0.0));
  float inkS = dS * max(1.0, 0.12 / max(0.5 * wS, 1e-4));
  return vec4(inked(mix(colSoft, colFlat, S), mix(inkD, inkS, S)), mix(aSoft, aSolid, S));
}`,
});
