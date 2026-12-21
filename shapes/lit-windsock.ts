// Shapes for a lit windsock: a banded cloth cone that sways and flutters on the end of a mast, and a plain soft/full
// halo used behind it (a glowing light in soft themes, a crisp flat disc in flat themes) and for its ground pool.
import { defineShape } from '../core/define.ts';

/**
 * A lit wind cone anchored on its mouth at the left (uv.x = -0.76) and streaming toward +x to an open narrower tail
 * (uv.x = +0.74). Its centreline sags from `sag` and sways on a travelling wave from `amp` and `phase`; alternating
 * fabric bands run along its length in c0 (main) and c1 (pale band), shaded down to c2 underneath.
 */
export const windsock = defineShape({
  name: 'lit-windsock',
  about:
    'A tapering banded wind cone anchored at the left: sways and ripples in a travelling wave, lit through the middle ' +
    'in c0 and c1 with a c2 underside.',
  params: {
    /** Mouth half-height in quad height units; the quad must leave room for sag, sway and this radius. */
    thick: 0.3,
    /** Radius of the open tail as a share of the mouth radius. */
    taper: 0.52,
    /** Downward sag of the tail in quad height units. */
    sag: 0.2,
    /** Up-and-down sway amplitude of the tail in quad height units. */
    amp: 0.35,
    /** Wave phase in radians; advance over time so the undulation travels out toward the tail. */
    phase: 0,
    /** Spatial wave number along the cone, radians across its length. */
    freq: 4.2,
    /** Number of alternating fabric bands (whole number). */
    stripes: 5,
    /** How brightly the fabric is lit through: low values deepen the c2 shade, high values brighten the bands. */
    lit: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float A = max(ASPECT, 0.05);
  vec2 q = vec2(uv.x * A, uv.y);
  float t = clamp((uv.x + 0.76) / 1.5, 0.0, 1.0);
  // The mouth is pinned to the mast; the bend and sway grow toward the open tail.
  float pin = t * t * (3.0 - 2.0 * t);
  float cy = -p_sag * t * t + p_amp * pin * (0.74 * sin(p_freq * t - p_phase) + 0.26 * t * sin(2.1 * p_freq * t - 2.0 * p_phase + 1.15));
  float r = p_thick * mix(1.0, p_taper, t);
  float dy = q.y - cy;
  float lateral = abs(dy) - r;
  float x0 = q.x + 0.76 * A;
  float x1 = 0.74 * A - q.x;
  float d = max(lateral, max(-x0, -x1));

  // Alternating fabric bands, with a narrow soft seam on soft themes.
  float bandPos = t * max(p_stripes, 1.0);
  float cell = floor(bandPos);
  float fracB = bandPos - cell;
  float edgeD = min(fracB, 1.0 - fracB);
  float aa = 0.02 + EDGE * 0.05;
  float alt = mix(mod(cell + 1.0, 2.0), mod(cell, 2.0), smoothstep(0.0, aa, edgeD));
  vec3 bandCol = mix(c0, c1, alt);

  float v = clamp(dy / max(r, 0.0001), -1.0, 1.0);
  float across = sqrt(max(0.0, 1.0 - v * v));
  float topLight = smoothstep(-0.1, 0.9, v);
  float isSoft = smoothstep(0.2, 0.22, EDGE);

  // Soft themes: a lit tube, bright through the middle and top, cooling to c2 underneath.
  float bright = clamp((0.28 + 0.62 * across + 0.28 * topLight) * p_lit, 0.0, 1.0);
  vec3 softCol = mix(c2, bandCol, bright);
  softCol = mix(softCol, c1, 0.18 * smoothstep(0.72, 0.98, v));

  // Flat themes: crisp stripes with a hard top highlight and a c2 underside.
  vec3 flatCol = mix(bandCol, c2, fillw(v + 0.42, 0.25));
  flatCol = mix(flatCol, c1, 0.55 * fillw(0.6 - v, 0.22));

  vec3 col = mix(flatCol, softCol, isSoft);

  float bodyA = fillw(d, max(0.3, p_thick * 2.0));
  float glowA = EDGE * 0.4 * halo(max(d, 0.0), max(0.04, p_thick * 0.35));
  float a = clamp(max(bodyA, glowA), 0.0, 1.0);
  float minDim = max(0.05, min(p_thick * 2.0, 0.85));
  float inkD = d * max(1.0, 0.14 / minDim);
  return vec4(inked(col, inkD), a);
}`,
});

/**
 * A round halo: a soft glowing light in soft themes (c0 rim to c1 centre), or a solid flat disc of c0 in flat themes
 * with no ink outline so it sits quietly behind the lit prop.
 */
export const windsockHalo = defineShape({
  name: 'lit-windsock-halo',
  about: 'A soft warm halo in soft themes and a crisp solid disc in flat themes.',
  params: {
    /** Radius of the visible circle as a share of the quad half-size (flat themes). */
    radius: 1,
    /** Soft-theme falloff power; higher concentrates the light. */
    power: 2,
  },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv) / max(p_radius, 0.001);
  float x = clamp(1.0 - r, 0.0, 1.0);
  float isSoft = smoothstep(0.2, 0.22, EDGE);
  float a = mix(fillw(r - 0.68, 0.4), pow(x, p_power), isSoft);
  vec3 col = mix(c0, c1, isSoft * x * x);
  return vec4(col, a);
}`,
});
