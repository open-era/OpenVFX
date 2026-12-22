// Shapes for a wet stone archway that drips: the front face of the arch (voussoirs and pier courses),
// the wet film with rivulets streaming down that face, a hanging and falling water drop, the shallow puddle
// on the floor under the arch, and the thin ripple ring of a landing drop.
import { defineShape } from '../core/define.ts';

// The arch band in normalised card coordinates: y is up from the arch's ground line, (0, y0) is the
// centre of the semicircular ring and rout/rin are its outer and inner radii.
const ARCH_SDF = `float archOuter(vec2 a, float rout, float y0) {
  vec2 bp = a - vec2(0.0, y0 * 0.5);
  vec2 bq = abs(bp) - vec2(rout, y0 * 0.5);
  float box = length(max(bq, vec2(0.0))) + min(max(bq.x, bq.y), 0.0);
  float disc = length(vec2(a.x, a.y - y0)) - rout;
  return max(min(box, disc), -a.y);
}
float archInner(vec2 a, float rin, float y0) {
  vec2 bp = a - vec2(0.0, y0 * 0.5);
  vec2 bq = abs(bp) - vec2(rin, y0 * 0.5);
  float box = length(max(bq, vec2(0.0))) + min(max(bq.x, bq.y), 0.0);
  float disc = length(vec2(a.x, a.y - y0)) - rin;
  return min(box, disc);
}`;

/** The front face of the stone arch: voussoirs on the ring, staggered courses on the piers, bevel light and damp shade. */
export const archFace = defineShape({
  name: 'wet-arch-face',
  about: 'The front face of a stone arch: wedge stones around the curved ring, coursed blocks on the piers, bevel shading and damp darkening.',
  params: { aspect: 1.252, yc: 0.953, rout: 1.181, rin: 0.709, y0: 0.724, grow: 1, seed: 0.3, rows: 5, voussoirs: 9, gloss: 1 },
  glsl: `${ARCH_SDF}
vec4 shape(vec2 uv) {
  vec2 a = vec2(uv.x * p_aspect, uv.y + p_yc) / max(p_grow, 1e-4);
  float o = archOuter(a, p_rout, p_y0);
  float i = archInner(a, p_rin, p_y0);
  float d = max(o, -i);
  // Masonry: radial voussoirs on the arch ring, staggered courses down the piers.
  float ring = smoothstep(p_y0 - 0.025, p_y0 + 0.025, a.y);
  float ang = atan(a.y - p_y0, a.x) / 3.14159265;
  float vc = ang * p_voussoirs;
  float vj = abs(fract(vc) - 0.5);
  float jointR = smoothstep(0.44, 0.495, vj);
  float vid = floor(vc);
  float rowF = (p_y0 - a.y) / max(p_y0 / p_rows, 1e-3);
  float rid = floor(rowF);
  float rowShift = hash21(vec2(rid, 9.0 + p_seed));
  float colF = abs(a.x) / max(p_rout * 0.25, 1e-3) + rowShift;
  float cid = floor(colF);
  float cj = abs(fract(colF) - 0.5);
  float jointP = smoothstep(0.43, 0.495, max(cj, abs(fract(rowF) - 0.5)));
  float joint = mix(jointR, jointP, 1.0 - ring);
  float tone = mix(hash21(vec2(cid, rid + 5.0 + p_seed)), hash21(vec2(vid, 3.0 + p_seed)), ring);
  float grain = vnoise(a * 17.0 + vec2(p_seed * 9.0, 3.0)) * 0.6 + vnoise(a * 41.0) * 0.4;
  // Key light from the upper left; the face deepens toward the lower right.
  float lit = clamp(0.52 + 0.26 * a.y - 0.20 * a.x / max(p_rout, 1e-3), 0.0, 1.0);
  vec3 col = mix(c1, c0, clamp(0.18 + 0.52 * lit + 0.26 * tone + 0.12 * (grain - 0.5), 0.0, 1.0));
  col = mix(col, c1, 0.86 * joint);
  // Shadow hugging the opening, damp darkening near the ground.
  float inner = 1.0 - smoothstep(0.0, 0.10, i);
  col = mix(col, c1, 0.44 * inner);
  float damp = 1.0 - smoothstep(0.0, p_y0 * 0.85, a.y);
  col = mix(col, c1, 0.34 * damp);
  // Bevel light just inside the outer rim and along the crown.
  float rim = 1.0 - smoothstep(0.0, 0.055, -o);
  col = mix(col, c2, 0.50 * rim * clamp(p_gloss, 0.0, 1.2));
  return vec4(inked(col, d), fillw(d, 0.9));
}`,
});

/** The wet film creeping down the arch face: a wavy front lip, streaming rivulets, rolling beads and a drifting sheen. */
export const wetFilm = defineShape({
  name: 'wet-arch-film',
  about: 'A glossy wet film over an arch face: a wavy wet front dipping into tongues, rivulets streaming down the curve and piers, rolling beads and a wet lip highlight.',
  params: { aspect: 1.252, yc: 0.953, rout: 1.181, rin: 0.709, y0: 0.724, grow: 1, cover: 0.82, streams: 6, flow: 1, seed: 0.6, gloss: 1 },
  glsl: `${ARCH_SDF}
vec4 shape(vec2 uv) {
  vec2 a = vec2(uv.x * p_aspect, uv.y + p_yc) / max(p_grow, 1e-4);
  float o = archOuter(a, p_rout, p_y0);
  float i = archInner(a, p_rin, p_y0);
  float dArch = max(o, -i);
  // Where we are on the band: across its thickness and down its route (crown, curve, pier).
  float ax = abs(a.x);
  float ring = step(p_y0, a.y);
  float rad = length(vec2(ax, a.y - p_y0));
  float theta = atan(a.y - p_y0, max(ax, 1e-4));
  float bw = max(p_rout - p_rin, 1e-4);
  float across = clamp((ring > 0.5 ? rad - p_rin : ax - p_rin) / bw, -0.2, 1.4);
  float along = ring > 0.5 ? (1.5707963 - theta) : (1.5707963 + (p_y0 - a.y));
  // Rivulet lanes across the band, each with its own drift and brightness.
  float lane = across * p_streams;
  float cell = floor(lane);
  float lh = hash21(vec2(cell, 1.7 + p_seed * 7.0));
  float lx = fract(lane) - 0.5 - (lh - 0.5) * 0.42;
  float stream = 1.0 - smoothstep(0.0, 0.30, abs(lx));
  // Downstream phase in seconds: the water runs from the crown around the curve and down the piers.
  float run = along * 4.4 - T * (0.62 * p_flow) * (0.65 + 0.7 * lh);
  // The wet front creeps down from the crown, dipping into tongues on the stream lanes.
  float top = p_y0 + p_rout;
  float front = mix(top, -0.05, p_cover);
  float wave = 0.05 * sin(a.x * 6.1 + p_seed * 6.283 + T * 0.35 * p_flow);
  float tongue = stream * 0.18 * (0.55 + 0.45 * sin(run * 0.8 + lh * 9.0));
  float dFront = (front + wave - tongue) - a.y;
  float dWet = max(dArch, dFront);
  // Paint the film: deep wet stone under a bright running sheet.
  float n = vnoise(vec2(a.x * 8.0, a.y * 8.0 + T * 0.5 * p_flow));
  vec3 col = mix(c0, c1, 0.05 + 0.14 * n + 0.10 * (1.0 - across));
  // Darker where the film has only just soaked down, brighter higher in the sheet.
  col = mix(col, c0, 0.34 * (1.0 - smoothstep(0.0, 0.32, -dFront)));
  float streak = stream * (0.55 + 0.45 * sin(run * 2.4 + lh * 5.0));
  col = mix(col, c1, 0.66 * streak);
  // Beads riding each stream.
  float bead = pow(0.5 + 0.5 * sin(run * 4.5 + lh * 13.0), 6.0);
  col = mix(col, c2, 0.85 * bead * stream * clamp(p_gloss, 0.0, 1.2));
  // Meniscus: the wet lip along the front edge catches the light.
  float lip = (1.0 - smoothstep(0.0, 0.06, max(-dFront, 0.0))) * step(dFront, 0.0);
  col = mix(col, c2, 0.75 * lip * clamp(p_gloss, 0.0, 1.2));
  // Wet highlight along the outer rim of the arch ring.
  float rim = 1.0 - smoothstep(0.0, 0.05, -o);
  col = mix(col, c2, 0.5 * rim * clamp(p_gloss, 0.0, 1.2));
  // Soft diagonal sheen across the sheet.
  float hl = 1.0 - smoothstep(0.04, 0.22, abs(a.x * 0.62 + a.y * 0.78 - 0.95 - 0.18 * sin(p_seed * 5.0)));
  col = mix(col, c2, 0.24 * hl * clamp(p_gloss, 0.0, 1.0));
  return vec4(inked(col, dWet), fill(dWet));
}`,
});

/** A hanging, falling or landing water drop: a round belly whose neck stretches by p_tail, with wet highlights. */
export const waterDrop = defineShape({
  name: 'wet-arch-drop',
  about: 'A glossy water drop: a round belly blending into an optional tapering neck above it, lit from the upper left with a broad wet highlight and a small pin glint.',
  params: { tail: 0.5, gloss: 0.9, wob: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv;
  p.x += p_wob * 0.05 * sin(p.y * 3.4 + 1.3);
  // Round belly low, neck rising to the top; p_tail stretches it into a long sagging thread.
  float cbY = mix(-0.06, -0.28, p_tail);
  float rb = mix(0.72, 0.56, p_tail);
  float db = length(p - vec2(0.0, cbY)) - rb;
  float rTop = mix(0.30, 0.14, p_tail);
  float topY = 0.62;
  float cy = clamp(p.y, cbY, topY);
  float k = clamp((cy - cbY) / max(topY - cbY, 1e-3), 0.0, 1.0);
  float rn = mix(rb * 0.92, rTop, k);
  float dn = length(vec2(p.x, p.y - cy)) - rn;
  float h = clamp(0.5 + 0.5 * (dn - db) / 0.10, 0.0, 1.0);
  float d = mix(dn, db, h) - 0.10 * h * (1.0 - h);
  // Shade from the upper left, deepening toward the lower right and underside.
  vec2 n = (p - vec2(0.0, cbY)) / max(rb, 1e-3);
  float lit = clamp(0.52 + 0.42 * n.y - 0.28 * n.x, 0.0, 1.0);
  vec3 col = mix(c1, c0, smoothstep(0.05, 0.75, lit));
  col = mix(col, c1, 0.45 * (1.0 - smoothstep(-0.9, -0.1, n.y)));
  // Broad wet highlight on the upper-left shoulder.
  float sheen = 1.0 - smoothstep(0.30, 0.95, length((n - vec2(-0.32, 0.34)) / vec2(0.26, 0.33)));
  col = mix(col, c2, sheen * clamp(0.45 + 0.45 * p_gloss, 0.0, 1.0));
  // Pin glint low on the right.
  float pin = 1.0 - smoothstep(0.38, 0.95, length((n - vec2(0.30, -0.22)) / 0.15));
  col = mix(col, c2, 0.55 * pin * clamp(p_gloss, 0.0, 1.2));
  // Edge light up the neck.
  float neck = smoothstep(0.10, 0.50, p.y) * (1.0 - smoothstep(0.10, 0.34, abs(p.x)));
  col = mix(col, c2, 0.30 * neck * clamp(p_gloss, 0.0, 1.0));
  // Darken the rim of the silhouette.
  col = mix(col, c1, 0.30 * smoothstep(-0.14, 0.0, d));
  return vec4(inked(col, d), fillw(d, 0.6));
}`,
});

/** The shallow puddle on the floor under the arch: lobed wet shoreline, drifting sheen and ripple rings. */
export const archPuddle = defineShape({
  name: 'wet-arch-puddle',
  about: 'A shallow puddle on the floor: a lobed breathing shoreline, a darker wet rim, drifting sheen bands, small ripple rings and bright catchlights.',
  params: { seed: 1.2, gloss: 0.9, sheen: 0.5, wob: 0.6 },
  glsl: `vec4 shape(vec2 uv) {
  float ang = atan(uv.y, uv.x);
  float R = 0.80
    + 0.055 * sin(2.0 * ang + p_seed)
    + 0.040 * sin(3.0 * ang - 1.3 * p_seed + 0.6)
    + 0.024 * sin(5.0 * ang + 0.9 * p_seed + 1.7)
    + 0.012 * p_wob * sin(7.0 * ang + 0.4 * p_seed);
  R += 0.012 * p_wob * sin(p_seed * 2.0 - p_sheen * 6.2831853 + ang * 2.0);
  float rad = length(uv);
  float d = rad - R;
  float inner = rad / max(R, 1e-3);
  vec3 col = mix(c0, c1, 0.12 + 0.54 * smoothstep(0.18, 1.0, inner));
  // Wet rim just inside the shoreline.
  float lip = smoothstep(0.68, 0.86, inner) * (1.0 - smoothstep(0.92, 1.0, inner));
  col = mix(col, c1, 0.36 * lip);
  // Drifting sheen band.
  float sweep = mix(-1.3, 1.3, p_sheen);
  float band = uv.x * 0.72 + uv.y * 0.52;
  float sheen = 1.0 - smoothstep(0.14, 0.55, abs(band - sweep));
  sheen *= 1.0 - smoothstep(0.78, 0.96, inner);
  col = mix(col, c2, sheen * clamp(0.32 + 0.46 * p_gloss, 0.0, 1.0));
  // Bright catchlight on the upper-left shoulder.
  vec2 gp = (uv - vec2(-0.32, 0.15)) / vec2(0.27, 0.15);
  float glint = 1.0 - smoothstep(0.40, 1.0, length(gp));
  glint *= 1.0 - smoothstep(0.70, 0.93, inner);
  col = mix(col, c2, 0.66 * glint * clamp(p_gloss, 0.0, 1.2));
  // Small ripple rings across the surface.
  float waves = 0.5 + 0.5 * sin(rad * 21.0 - p_sheen * 6.2831853 + p_seed * 3.0);
  col = mix(col, c0, 0.16 * waves * (1.0 - smoothstep(0.62, 0.92, inner)));
  return vec4(inked(col, d), fillw(d, 0.6));
}`,
});

/** A thin water ripple ring spreading across the floor from a landing drop. */
export const archRipple = defineShape({
  name: 'wet-arch-ripple',
  about: 'A thin water ripple ring spreading over the floor: a wobbling bright crest on the upper arc, a shaded inner slope and a feathered outer edge.',
  params: { radius: 0.7, width: 0.14, seed: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  float ang = atan(uv.y, uv.x);
  float wob = 1.0 + 0.05 * sin(2.0 * ang + p_seed) + 0.032 * sin(3.0 * ang - 1.5 * p_seed);
  float r = length(uv) / max(wob, 1e-3);
  float d = abs(r - p_radius) - p_width * 0.5;
  float t = clamp((r - (p_radius - p_width * 0.5)) / max(p_width, 1e-4), 0.0, 1.0);
  vec3 col = mix(c1, c0, smoothstep(0.0, 0.55, t));
  float up = 1.0 - smoothstep(0.35, 1.2, abs(ang - 2.2));
  col = mix(col, c2, 0.62 * up * (1.0 - 0.4 * t));
  col = mix(col, c1, 0.40 * (1.0 - smoothstep(0.0, 0.55, t)));
  float inkD = d * max(1.0, 0.12 / max(p_width, 1e-4));
  float a = max(fillw(d, 0.35), EDGE * 0.32 * halo(max(d, 0.0), p_width * 0.7 + 0.02));
  return vec4(inked(col, inkD), a);
}`,
});
