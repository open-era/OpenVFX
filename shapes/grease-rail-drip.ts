// Shapes for thick grease dripping off a horizontal steel rail: the flat side-view fallback of the rail solid,
// the fat viscid drop with its tapering neck, the glossy floor puddle that receives it, and the slow thick
// impact ring spreading over the floor.
import { defineShape } from '../core/define.ts';

/** The steel rail in side view, as the flat hosts draw it in place of the solid mesh: flanges, web, bolts and a wet sheen. */
export const railBar = defineShape({
  name: 'grease-rail-bar',
  about: 'A horizontal steel rail in side view: top and bottom flanges, a recessed web with stiffeners and bolts, and a running gloss along the top.',
  params: { gloss: 1 },
  glsl: `vec4 shape(vec2 uv) {
  // Measure across the bar in units of its half-height, so edges and ink stay even along a long quad.
  vec2 p = uv * vec2(ASPECT, 1.0);
  float ax = abs(p.x);
  vec2 q = vec2(ax - (ASPECT - 0.17), abs(p.y) - 0.79);
  float d = length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - 0.17;
  float y = p.y;
  vec3 col = c0;
  // The recessed web sits a shade darker between the two flanges.
  float web = 1.0 - smoothstep(0.34, 0.46, abs(y));
  col = mix(col, c1, 0.42 * web);
  // Top flange catches light; the bottom flange drops into shadow.
  col = mix(col, c2, 0.32 * smoothstep(0.42, 0.79, y));
  col = mix(col, c1, 0.55 * (1.0 - smoothstep(-0.79, -0.34, y)));
  // Seams where the web joins each flange.
  float seam = abs(abs(y) - 0.40);
  col = mix(col, c1, 0.72 * (1.0 - smoothstep(0.012, 0.06, seam)));
  // Running gloss highlight along the upper flange.
  float gl = 1.0 - smoothstep(0.0, 0.075, abs(y - 0.60 - 0.022 * sin(p.x * 1.7 + 0.8)));
  col = mix(col, c2, gl * clamp(0.48 + 0.44 * p_gloss, 0.0, 1.0));
  // Stiffener ribs across the web, each with a bolt head at its middle.
  float cell = fract(p.x * 0.27 + 0.25) - 0.5;
  float rib = 1.0 - smoothstep(0.014, 0.055, abs(cell));
  col = mix(col, c1, 0.46 * rib * web);
  float bolt = 1.0 - smoothstep(0.075, 0.14, length(vec2(cell * 3.6, y)));
  col = mix(col, c2, 0.54 * bolt * clamp(p_gloss, 0.0, 1.0));
  // Darkened rounded ends with a small lip.
  col = mix(col, c1, 0.44 * smoothstep(ASPECT - 0.42, ASPECT - 0.13, ax));
  float lip = (1.0 - smoothstep(0.045, 0.10, abs(ax - (ASPECT - 0.15)))) * (1.0 - smoothstep(0.76, 0.84, abs(y)));
  col = mix(col, c2, 0.20 * lip);
  return vec4(inked(col, d), fillw(d, 0.7));
}`,
});

/** A thick blob of grease: a rounded belly with a tapering neck above it whose length is set by p_tail. */
export const greaseDrip = defineShape({
  name: 'grease-drip',
  about: 'A thick glossy grease blob: a fat shaded belly blending up into an optional tapering neck, with a wide wet highlight and pin glint.',
  params: { tail: 0.5, gloss: 0.9, wob: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  // A round belly with a tapered neck rising from it: short and stubby for a falling drop, long and thick for sagging grease.
  vec2 q = uv;
  q.x += p_wob * 0.06 * sin(q.y * 3.0 + 1.1);
  float cbY = mix(-0.10, -0.34, p_tail);
  float rb = mix(0.73, 0.58, p_tail);
  float db = length(q - vec2(0.0, cbY)) - rb;
  float rtop = mix(0.46, 0.20, p_tail);
  float topY = 0.93 - rtop;
  float cy = clamp(q.y, cbY, topY);
  float kn = (cy - cbY) / max(topY - cbY, 1e-3);
  float rn = mix(rb * 0.94, rtop, kn);
  float dn = length(vec2(q.x, q.y - cy)) - rn;
  float k = 0.10;
  float h = clamp(0.5 + 0.5 * (dn - db) / k, 0.0, 1.0);
  float d = mix(dn, db, h) - k * h * (1.0 - h);

  // Shade the belly: lit from the upper left, deepening toward the lower right and underside.
  vec2 n = (q - vec2(0.0, cbY)) / max(rb, 1e-3);
  float lit = clamp(0.52 + 0.42 * n.y - 0.26 * n.x, 0.0, 1.0);
  vec3 col = mix(c1, c0, smoothstep(0.04, 0.72, lit));
  float under = 1.0 - smoothstep(-0.90, -0.16, n.y);
  col = mix(col, c1, 0.46 * under);
  // Broad wet highlight on the upper-left shoulder of the belly.
  float sheen = 1.0 - smoothstep(0.32, 1.0, length((n - vec2(-0.33, 0.35)) / vec2(0.27, 0.34)));
  col = mix(col, c2, sheen * clamp(0.42 + 0.46 * p_gloss, 0.0, 1.0));
  // Small pin glint low on the right of the belly.
  float pin = 1.0 - smoothstep(0.40, 0.95, length((n - vec2(0.33, -0.26)) / 0.16));
  col = mix(col, c2, 0.52 * pin * clamp(p_gloss, 0.0, 1.2));
  // A thin edge light runs up the neck.
  float neck = smoothstep(0.14, 0.52, q.y) * (1.0 - smoothstep(0.10, 0.36, abs(q.x)));
  col = mix(col, c2, 0.28 * neck * clamp(p_gloss, 0.0, 1.0));
  // Darken the rim of the silhouette.
  col = mix(col, c1, 0.32 * smoothstep(-0.14, 0.0, d));
  return vec4(inked(col, d), fillw(d, 0.6));
}`,
});

/** A thick floor puddle of grease: a lobed shoreline, a raised lip, drifting sheen and a wet catchlight. */
export const greasePool = defineShape({
  name: 'grease-pool',
  about: 'A glossy floor puddle of thick grease: a lobed breathing shoreline, a raised wet lip and a soft sheen drifting across the surface.',
  params: { seed: 1.2, gloss: 0.9, sheen: 0.5, wob: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  float ang = atan(uv.y, uv.x);
  // Lobed shoreline that swells and settles slowly over the loop.
  float R = 0.80
    + 0.052 * sin(2.0 * ang + p_seed)
    + 0.038 * sin(3.0 * ang - 1.4 * p_seed + 0.7)
    + 0.026 * sin(5.0 * ang + 0.8 * p_seed + 1.9)
    + 0.014 * p_wob * sin(7.0 * ang + 0.4 * p_seed);
  R += 0.011 * p_wob * sin(p_seed * 2.0 - p_sheen * 6.2831853 + ang * 2.0);
  float rad = length(uv);
  float d = rad - R;
  float inner = rad / max(R, 1e-3);

  // Pool surface: lighter in the middle, deeper toward the thick rim.
  vec3 col = mix(c0, c1, 0.10 + 0.56 * smoothstep(0.18, 1.0, inner));
  // The thick raised lip just inside the shoreline.
  float lip = smoothstep(0.68, 0.85, inner) * (1.0 - smoothstep(0.90, 1.0, inner));
  col = mix(col, c1, 0.34 * lip);
  // Soft shadow across the front half.
  float front = 1.0 - smoothstep(-0.95, 0.18, uv.y);
  col = mix(col, c1, 0.22 * front * smoothstep(0.15, 0.85, inner));

  // A soft glossy sheen band drifting across the surface.
  float sweep = mix(-1.25, 1.25, p_sheen);
  float band = uv.x * 0.70 + uv.y * 0.55;
  float sheen = 1.0 - smoothstep(0.15, 0.56, abs(band - sweep));
  sheen *= 1.0 - smoothstep(0.78, 0.95, inner);
  col = mix(col, c2, sheen * clamp(0.34 + 0.46 * p_gloss, 0.0, 1.0));

  // Wet catchlight on the upper-left shoulder.
  vec2 gp = (uv - vec2(-0.34, 0.16)) / vec2(0.26, 0.15);
  float glint = 1.0 - smoothstep(0.42, 1.0, length(gp));
  glint *= 1.0 - smoothstep(0.70, 0.92, inner);
  col = mix(col, c2, 0.62 * glint * clamp(p_gloss, 0.0, 1.2));

  // Bright lip along the upper back rim.
  float rimArc = 1.0 - smoothstep(0.0, 1.25, abs(ang - 2.2));
  float rimBand = smoothstep(0.82, 0.93, inner) * (1.0 - smoothstep(0.955, 1.0, inner));
  col = mix(col, c2, 0.44 * rimArc * rimBand * clamp(p_gloss, 0.0, 1.0));

  return vec4(inked(col, d), fillw(d, 0.6));
}`,
});

/** The slow thick ring of displaced grease spreading over the floor after an impact. */
export const greaseRipple = defineShape({
  name: 'grease-ripple',
  about: 'A thick viscid ring of displaced grease spreading across the floor from an impact, lit along its upper lip with a shaded inner slope.',
  params: { radius: 0.7, width: 0.14, seed: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  float ang = atan(uv.y, uv.x);
  float wob = 1.0 + 0.055 * sin(2.0 * ang + p_seed) + 0.036 * sin(3.0 * ang - 1.6 * p_seed);
  float r = length(uv) / max(wob, 1e-3);
  float d = abs(r - p_radius) - p_width * 0.5;
  // Cross-section across the lip: 0 on the inner slope, 1 on the outer face.
  float t = clamp((r - (p_radius - p_width * 0.5)) / max(p_width, 1e-4), 0.0, 1.0);
  vec3 col = mix(c1, c0, smoothstep(0.0, 0.55, t));
  // Upper arc catches light along the crest.
  float up = 1.0 - smoothstep(0.35, 1.18, abs(ang - 2.25));
  col = mix(col, c2, 0.62 * up * (1.0 - 0.45 * t));
  // Shade the inner slope.
  col = mix(col, c1, 0.42 * (1.0 - smoothstep(0.0, 0.55, t)));
  // Keep a thin ring's ink a sliver of the band, as a flat theme thins a fading ring.
  float inkD = d * max(1.0, 0.12 / max(p_width, 1e-4));
  float a = max(fillw(d, 0.35), EDGE * 0.32 * halo(max(d, 0.0), p_width * 0.7 + 0.02));
  return vec4(inked(col, inkD), a);
}`,
});
