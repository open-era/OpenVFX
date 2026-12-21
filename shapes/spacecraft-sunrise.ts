import { defineShape } from '../core/define.ts';
import type { Vec2 } from '../core/types.ts';

export const orbitalProbe = defineShape({
  name: 'orbital-probe',
  about: 'A faceted satellite bus with a dish, two cell arrays and a reflection running across the glass.',
  params: { sun: 0, sweep: -1, cells: 3 },
  glsl: `vec4 shape(vec2 coord) {
    vec2 uv = coord * 1.23;
    vec2 q = vec2(abs(uv.x), uv.y);
    vec2 panel = abs(q - vec2(0.61, 0.0)) - vec2(0.32, 0.215);
    float wing = max(panel.x, panel.y);
    float spar = max(q.x - 0.38, abs(q.y) - 0.047);
    float hull = max(max(q.x - 0.203, abs(q.y) - 0.31), q.x + abs(q.y) - 0.44);
    float nozzle = max(q.x - 0.157 - 0.32 * (-q.y - 0.31), abs(q.y + 0.37) - 0.066);
    float mast = max(q.x - max(0.044, PIXEL * 0.64), abs(q.y - 0.49) - 0.22);
    float dish = max(length(vec2(q.x, (q.y - 0.59) * 1.62)) - 0.31, q.y - 0.555);
    float tip = length(q - vec2(0.0, 0.714)) - 0.055;
    float d = min(min(wing, spar), min(min(hull, nozzle), min(mast, min(tip, dish))));
    float stripe = 1.0 - smoothstep(0.03, 0.24, abs(uv.x + 0.35 * uv.y - p_sweep));
    float grid = abs(fract((q.x - 0.29) * p_cells / 0.64) - 0.5);
    float seam = max(smoothstep(0.39, 0.47, grid), 1.0 - smoothstep(0.009, 0.023, abs(q.y)));
    vec3 glass = mix(c0, c1, 0.16 + 0.64 * p_sun + 0.15 * q.y);
    glass = mix(glass, c2, 0.92 * stripe);
    glass = mix(glass, c0 * 0.55, 0.76 * seam);
    vec3 metal = mix(c1, c2, 0.18 + 0.76 * p_sun);
    vec3 paint = mix(metal, glass, 1.0 - smoothstep(-0.039, -0.022, wing));
    float facet = smoothstep(-0.12, -0.099, uv.x) * (1.0 - smoothstep(0.085, 0.11, uv.x));
    vec3 body = mix(c0, metal, 0.26 + 0.65 * facet);
    body = mix(body, c0 * 0.47, fillw(length(uv - vec2(0.0, 0.09)) - 0.098, 0.12));
    paint = mix(paint, body, fillw(hull, 0.23));
    paint = mix(paint, c2, fillw(tip, 0.06));
    return vec4(inked(paint, d), fillw(d, 0.22));
  }`,
});

export const bandedWorld = defineShape({
  name: 'banded-orbit-world',
  about: 'A shaded gas planet with tapering cloud belts and a sunlit limb.',
  params: { drift: 0 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 q = uv / 0.91;
    float z = sqrt(max(0.0, 1.0 - dot(q, q)));
    float h = q.y + 0.16 * z + 0.042 * sin(6.5 * q.x + p_drift + q.y * 4.0);
    float belt = smoothstep(0.31, 0.5, sin(14.0 * h + 0.55 * sin(11.0 * h)));
    float sun = smoothstep(-0.16, 0.36, 0.83 * q.x + 0.55 * q.y - 0.42 * z);
    float limb = 1.0 - smoothstep(0.16, 0.48, z);
    vec3 night = c0 * (0.36 + 0.25 * belt + 0.24 * limb);
    vec3 day = mix(c1, c2, 0.17 + 0.34 * belt + 0.46 * limb);
    vec3 paint = mix(night, day, sun);
    float d = length(uv) - 0.91;
    return vec4(inked(paint, d), fillw(d, 0.32));
  }`,
});

export const solarCross = defineShape({
  name: 'solar-cross-glint',
  about: 'A white-hot reflection pinched to four long points.',
  params: { waist: 0.16 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 q = abs(uv);
    float d = min(q.x, q.y) - p_waist * pow(max(0.0, 1.0 - max(q.x, q.y)), 2.4);
    d = max(d, max(q.x, q.y) - 0.92);
    return vec4(mix(c0, c1, smoothstep(0.13, 0.68, length(q))), fillw(d, 0.085));
  }`,
});

// ---- Solids for the 3D build, in the drawing's own art coordinates (x right, z up from the cell centre, away depth).
// Each outline or profile sits inside the opaque core of the painted probe above at every roll and parameter, so
// flat 2D hosts show the painted probe unchanged while three.js draws real solids behind it.
const PROBE_HULL_OUTLINE: readonly Vec2[] = [
  [-0.135, -0.395], [0.135, -0.395], [0.095, -0.25], [0.155, -0.19], [0.155, -0.03], [0.35, -0.03],
  [0.35, 0.03], [0.155, 0.03], [0.155, 0.19], [0.095, 0.245], [-0.095, 0.245], [-0.155, 0.19],
  [-0.155, 0.03], [-0.35, 0.03], [-0.35, -0.03], [-0.155, -0.03], [-0.155, -0.19], [-0.095, -0.25],
];
const WING_OUTLINE: readonly Vec2[] = [[0.34, -0.12], [0.86, -0.12], [0.86, 0.12], [0.34, 0.12]];
const PROBE_MAST_PROFILE: readonly Vec2[] = [
  [0.018, 0.26], [0.018, 0.66], [0.02, 0.675], [0.02, 0.7], [0, 0.715],
];
const PROBE_DISH_PROFILE: readonly Vec2[] = [[0.03, 0.475], [0.215, 0.535]];

/** Faceted satellite bus with the spar and flared nozzle cut from one outline. */
export const probeHull = { kind: 'extrude' as const, outline: PROBE_HULL_OUTLINE, depth: 0.24, bevel: 0.012 };
/** One solar wing panel: a thin solid plate with a bevel. */
export const probeWing = (side: 1 | -1) => ({
  kind: 'extrude' as const,
  outline: WING_OUTLINE.map(([x, y]) => [x * side, y] as Vec2),
  depth: 0.07,
  bevel: 0.012,
});
/** Antenna mast turned to a small ball tip. */
export const probeMast = { kind: 'lathe' as const, profile: PROBE_MAST_PROFILE, segments: 8 };
/** Shallow dish antenna turned as a short cone. */
export const probeDish = { kind: 'lathe' as const, profile: PROBE_DISH_PROFILE, segments: 8 };

const SPHERE_STEPS = 10;
/** The banded world as a turned sphere solid. */
export const worldSolid = {
  kind: 'lathe' as const,
  segments: 16,
  profile: Array.from({ length: SPHERE_STEPS + 1 }, (_, i) => {
    const a = -Math.PI / 2 + (i * Math.PI) / SPHERE_STEPS;
    return [Number(Math.cos(a).toFixed(4)), Number(Math.sin(a).toFixed(4))] as Vec2;
  }),
};
