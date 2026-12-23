// Shapes for tech.blinking-robot-head: the 2D front projection of the robot head prop (drawn wherever the solid
// meshes are replaced by their flat fallback), and the pair of glowing optic lenses drawn over them.
// The fallback shapes work in the prop's own base units (headSize 1), normalised into their quads, so the effect's
// size and placement curves put them exactly where the solid parts are. c0 is the lit face, c1 the shade, c2 trim.
import { defineShape } from '../core/define.ts';

/** Twin glowing optic lenses: an iris ring, a hot pupil and a halo around each, squashed vertically by `open`. */
export const robotEyeLights = defineShape({
  name: 'robot-eye-lights',
  about:
    'Twin glowing optic lenses: an iris ring, a hot pupil and a halo around each, squashed vertically by open from a full round lens down to a thin shut slit. c0 lens body, c1 hot core, c2 iris ring.',
  params: {
    /** Half-distance between the two lens centres, in quad half-height units. */
    sep: 0.8,
    /** Lens radius in quad half-height units. */
    rad: 0.6,
    /** 1 for a fully open round lens, 0.07 for a shut slit. */
    open: 1,
    /** Pupil radius as a share of the lens radius. */
    pupil: 0.34,
    /** Strength of the soft halo (soft styles only). */
    glow: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  // Isotropic coordinates in quad half-height units, mirrored left and right for the two lenses.
  vec2 q = vec2(uv.x * ASPECT, uv.y);
  vec2 c = vec2(abs(q.x) - p_sep, q.y);
  float oy = clamp(p_open, 0.07, 1.0);
  // The lens opening squashes vertically and pulls in from the sides as the blink closes it.
  vec2 sc = vec2(mix(0.58, 1.0, oy), oy);
  vec2 e = c / sc;
  float rr = length(e);
  float d = rr - p_rad;
  float lens = fillw(d, p_rad * 0.5);
  float hot = clamp(1.0 - rr / max(p_rad, 1e-4), 0.0, 1.0);
  vec3 col = mix(c0, c1, 0.75 * hot * hot);
  // Iris ring and hot pupil inside the lens.
  float ring = fillw(abs(rr - p_rad * 0.60) - p_rad * 0.085, p_rad * 0.22);
  col = mix(col, c2, ring * 0.9);
  float pupil = fillw(rr - p_rad * p_pupil, p_rad * 0.28);
  col = mix(col, c1, pupil);
  // A bright thin line keeps a shut eye readable as a slit.
  float slit = fillw(max(abs(c.y) - p_rad * 0.10 * oy, abs(c.x) - p_rad * 0.90 * sc.x), p_rad * 0.2);
  float shut = (1.0 - smoothstep(0.12, 0.55, oy));
  col = mix(col, c1, slit * shut);
  float a = max(lens, slit * shut);
  // Soft halo for the edge styles; flat styles draw the crisp lens alone.
  if (EDGE > 0.02) {
    float hd = max(length(vec2(c.x, c.y / 0.9)) - p_rad * 0.82, 0.0);
    float haloA = EDGE * p_glow * 0.35 * halo(hd, p_rad * (0.55 + 0.35 * oy)) * (0.25 + 0.75 * oy);
    a = max(a, haloA);
  }
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});

/** The chamfered robot head casing: a cranium tapering to a squared jaw, with a bevel rim, panel grooves and cheek vents. */
export const robotHeadPlate = defineShape({
  name: 'robot-head-plate',
  about:
    'A chamfered robot head casing, wide across the cranium and tapering to a squared jaw, with a bright bevel rim, a forehead groove, a jaw seam and two cheek vents. c0 lit plate, c1 shade, c2 trim.',
  params: {
    /** Strength of the bevel rim highlight. */
    rim: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  // Head casing in prop units (half-width 0.82, half-height 0.68).
  vec2 p = uv * vec2(0.82, 0.68);
  vec2 q = p - vec2(0.0, -0.01);
  float dBox = length(max(abs(q) - vec2(0.72, 0.56) + 0.12, 0.0)) - 0.12;
  // Below the cheeks the jaw narrows from 0.72 to 0.42 half-width.
  float tap = mix(0.72, 0.42, clamp((-0.10 - p.y) / 0.50, 0.0, 1.0));
  float dJaw = max(abs(p.x) - tap, p.y + 0.10);
  float d = mix(dBox, max(dBox, dJaw), step(p.y, -0.10));
  float a = fillw(d, 0.25);
  float lit = clamp(0.5 + 0.65 * p.y, 0.0, 1.0);
  vec3 col = mix(c1 * 0.72, c0, lit);
  // Raised bevel rim inside the silhouette.
  float rim = fillw(abs(d + 0.06) - 0.03, 0.14) * step(d, 0.0);
  col = mix(col, mix(c0, c2, 0.55), rim * p_rim * 0.8);
  // Forehead panel groove and jaw seam.
  float groove = fillw(max(abs(p.y - 0.40) - 0.014, abs(p.x) - 0.44), 0.08);
  col = mix(col, c1 * 0.5, groove * 0.65);
  float seam = fillw(max(abs(p.y + 0.30) - 0.014, abs(p.x) - 0.40), 0.08);
  col = mix(col, c1 * 0.5, seam * 0.6);
  // Cheek vents.
  float vent = fillw(max(abs(abs(p.x) - 0.52) - 0.05, abs(p.y + 0.02) - 0.012), 0.05);
  col = mix(col, c2, vent * 0.8);
  return vec4(col, a);
}`,
});

/** The chamfered brow shutter plate that slams down over the top of a lens. */
export const robotBrowPlate = defineShape({
  name: 'robot-brow-plate',
  about: 'A chunky chamfered brow shutter plate with a top-lit face and a bevel rim. c0 lit face, c1 shade, c2 trim.',
  params: {
    /** Strength of the bevel rim highlight. */
    rim: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  // Brow plate in prop units (quad half-width 0.36, half-height 0.17).
  vec2 p = uv * vec2(0.36, 0.17);
  vec2 q = p - vec2(0.005, -0.005);
  float d = length(max(abs(q) - vec2(0.28, 0.07) + 0.035, 0.0)) - 0.035;
  float lit = clamp(0.5 + 0.9 * p.y, 0.0, 1.0);
  vec3 col = mix(c1 * 0.65, c0, lit);
  float rim = fillw(abs(d + 0.03) - 0.016, 0.1) * step(d, 0.0);
  col = mix(col, mix(c0, c2, 0.5), rim * p_rim * 0.7);
  return vec4(col, fillw(d, 0.16));
}`,
});

/** A round optic lens socket: bevelled disc with an edge ring. */
export const robotLensDisc = defineShape({
  name: 'robot-lens-disc',
  about: 'A round optic lens socket disc with a bevelled edge ring and a shaded face. c0 lens, c1 inner shade, c2 edge ring.',
  params: {
    /** Strength of the edge ring highlight. */
    rim: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  // Lens disc in prop units (radius 0.225 inside a 0.25 quad).
  vec2 p = uv * 0.25;
  float r = length(p);
  float d = r - 0.225;
  float a = fillw(d, 0.12);
  vec3 col = mix(c0, c1, clamp(r / 0.225, 0.0, 1.0) * 0.7);
  float rim = fillw(abs(r - 0.196) - 0.02, 0.1);
  col = mix(col, mix(c0, c2, 0.6), rim * p_rim * 0.8);
  return vec4(col, a);
}`,
});

/** The lathed neck pedestal: flanged base, slim column, waist ring and collar. */
export const robotNeckPost = defineShape({
  name: 'robot-neck-post',
  about: 'A robot neck pedestal: flanged base, slim column, waist ring and top collar, side-lit. c0 lit metal, c1 shade, c2 trim.',
  params: {
    /** Strength of the bevel rim highlight. */
    rim: 1,
  },
  glsl: `float box2(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  // Neck pedestal in prop units: quad half-width 0.36, half-height 0.45, centred at height 0.43.
  vec2 p = vec2(uv.x * 0.36, uv.y * 0.45 + 0.43);
  float dBase = box2(p - vec2(0.0, 0.045), vec2(0.34, 0.045), 0.02);
  float dCol = box2(p - vec2(0.0, 0.32), vec2(0.15, 0.17), 0.02);
  float dWaist = box2(p - vec2(0.0, 0.56), vec2(0.185, 0.07), 0.02);
  float dCollar = box2(p - vec2(0.0, 0.82), vec2(0.215, 0.04), 0.015);
  float d = min(min(dBase, dCol), min(dWaist, dCollar));
  float lit = clamp(0.5 + 1.1 * p.x / 0.34, 0.0, 1.0);
  vec3 col = mix(c1 * 0.7, c0, lit);
  float rim = fillw(abs(d + 0.03) - 0.016, 0.1) * step(d, 0.0);
  col = mix(col, mix(c0, c2, 0.55), rim * p_rim * 0.75);
  return vec4(col, fillw(d, 0.18));
}`,
});

/** The antenna whip: a tapered stem topped by a ball. */
export const robotAntennaWhip = defineShape({
  name: 'robot-antenna-whip',
  about: 'An antenna whip: a tapered stem rising to a ball tip, with a bevel highlight. c0 lit metal, c1 shade, c2 highlight.',
  params: {
    /** Strength of the bevel rim highlight. */
    rim: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  // Antenna in prop units: quad half-width 0.12, half-height 0.40, base at height 0.
  vec2 p = vec2(uv.x * 0.12, uv.y * 0.40 + 0.40);
  float w = mix(0.075, 0.026, clamp(p.y / 0.56, 0.0, 1.0));
  float dStem = max(abs(p.x) - w, abs(p.y - 0.28) - 0.28);
  float dBall = length(p - vec2(0.0, 0.66)) - 0.078;
  float d = min(dStem, dBall);
  float lit = clamp(0.5 + 3.0 * p.x, 0.0, 1.0);
  vec3 col = mix(c1 * 0.7, c0, lit);
  float rim = fillw(abs(d + 0.022) - 0.012, 0.08) * step(d, 0.0);
  col = mix(col, mix(c0, c2, 0.55), rim * p_rim * 0.75);
  return vec4(col, fillw(d, 0.12));
}`,
});
