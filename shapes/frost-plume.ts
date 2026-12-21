// Shapes for ice.rising-frost-plume: an upright column of frost climbing from a vent, the billowing cap that flattens
// into a wide anvil at its crown, and the ragged rime spreading flat across the floor beneath it.
import { defineShape } from '../core/define.ts';

/**
 * The upright stem of the plume. It fills its quad from bottom to top: c0 is the frosted body, c1 the deep shade at
 * the rim and foot, c2 the bright crystal veins and crown. curl bends and ripples the stem, flare widens its top
 * where the cap grows, lean tips the whole column and phase turns the billows.
 */
export const frostColumn = defineShape({
  name: 'frost-column',
  about: 'An upright column of luminous frost: c0 body, c1 deep shade, c2 bright crystal veins and crown.',
  params: { curl: 0.35, flare: 0.2, lean: 0, phase: 0, rim: 0.6, solid: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float flatLook = step(0.5, p_solid);
  float t = clamp(uv.y * 0.5 + 0.5, 0.0, 1.0);
  float ph = p_phase * 6.2831853;
  // A gently leaning, S-curved spine whose sway strengthens toward the crown.
  float cx = p_lean * uv.y + p_curl * 0.20 * sin(uv.y * 2.6 + ph) * (0.35 + 0.65 * t);
  // Broad at the vent, slimmer in the trunk and flaring under the cap as flare rises.
  float w = mix(0.58, 0.34, smoothstep(0.0, 0.55, t));
  w = mix(w, 0.34 + p_flare * 0.50, smoothstep(0.60, 1.0, t));
  // Slow billows crawl up the stem's edges.
  float billow = fbm(vec2(uv.x * 2.2 + ph * 1.7, uv.y * 3.1 - T * 0.65 + PLAY * 4.0)) - 0.5;
  w += p_curl * 0.26 * billow * (0.2 + 0.8 * t);
  w = max(w, 0.09);
  // Rounded column body inside the quad.
  vec2 q = abs(vec2(uv.x - cx, uv.y)) - vec2(w, 0.88);
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.05;
  float border = (1.0 - smoothstep(0.86, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.86, 0.98, abs(uv.y)));
  float vis = mix(border, 1.0, flatLook);
  // Shade from the deep rim toward the lit core, with bright frost veins climbing the stem.
  float across = clamp(abs(uv.x - cx) / w, 0.0, 1.3);
  float depth = smoothstep(0.08, 1.05, across);
  float vein = vnoise(vec2((uv.x - cx) * 8.5 + ph * 2.0, uv.y * 4.6 - T * 1.25 + PLAY * 6.0));
  float crystal = smoothstep(0.50, 0.80, vein) * (1.0 - 0.35 * depth);
  vec3 col = mix(c0, c1, depth * 0.78);
  col = mix(col, c2, clamp((1.0 - depth) * 0.32 * smoothstep(0.1, 0.85, t) + crystal * 0.86, 0.0, 0.94));
  // Bright crown where the column meets the spreading cap.
  float crown = smoothstep(0.74, 0.98, t) * (1.0 - smoothstep(0.0, 0.5, abs(uv.y - 0.82) + depth * 0.3));
  col = mix(col, c2, clamp(crown * 0.62 * p_rim, 0.0, 0.88));
  vec3 rgb = inked(col, d);
  float body = fillw(d, 0.24) * vis;
  float glow = (1.0 - flatLook) * EDGE * 0.5 * halo(max(d, 0.0), 0.16) * border;
  return vec4(rgb, max(body, glow));
}`,
});

/**
 * The billowing crown above the stem. c0 is the main frosted body, c1 the deep underbelly, c2 the lit billows,
 * crest and rim. grow widens the cap across its quad; open flattens its underside into an anvil shelf; billow
 * ruffles the silhouette and pushes rolling humps up the crown; phase turns the lobes.
 */
export const frostCap = defineShape({
  name: 'frost-cap',
  about: 'A billowing cloud of frost flattening into a wide anvil: c0 body, c1 underbelly, c2 lit billows and rim.',
  params: { grow: 0.2, open: 0, billow: 0.5, phase: 0, solid: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float flatLook = step(0.5, p_solid);
  float ph = p_phase * 6.2831853;
  float open = clamp(p_open, 0.0, 1.0);
  // Work in square coordinates so billows and lumps are round in real units.
  float asp = max(ASPECT, 0.1);
  vec2 pv = vec2(uv.x * asp, uv.y);
  // The cap widens across the quad as grow rises; opening flattens its underside into a shelf.
  float rx = mix(0.30, 0.76, clamp(p_grow, 0.0, 1.0)) * asp;
  float ry = mix(0.78, 0.62, open);
  float lower = 1.0 - smoothstep(-0.85, 0.35, pv.y / max(ry, 0.05));
  // Rolling humps along the crown push the top edge up and down.
  float hump = fbm(vec2(pv.x * 1.9 + ph * 2.0 + PLAY * 5.0, PLAY * 3.0 - ph)) - 0.44;
  float sy = ry * (1.0 + 0.45 * p_billow * hump) * mix(1.0, 0.62, open * mix(0.28, 1.0, lower));
  sy = min(sy, 0.70);
  // Rolling cloud billows and a slow five-lobed ripple around the rim.
  float swirl = fbm(vec2(pv.x * 2.4 + ph * 2.0 + PLAY * 5.0, pv.y * 2.6 - ph + PLAY * 3.0)) - 0.5;
  vec2 q = vec2(pv.x / max(rx, 0.05), pv.y / max(sy, 0.05));
  float rr = length(q);
  float ang = atan(q.y, q.x + 1e-6);
  float lobes = 0.07 * cos(ang * 7.0 + ph) + 0.05 * cos(ang * 12.0 - ph * 1.5) + 0.03 * cos(ang * 4.0 + ph * 0.5);
  float d = (rr - 1.0 - swirl * 0.34 * p_billow - lobes * p_billow) * min(rx, sy);
  // Lit billows collect on the upper dome and crown; deep shade holds the flat underside.
  float up = pv.y / max(sy, 0.05);
  float lit = smoothstep(0.22, 0.86, 0.52 + 0.58 * up + swirl * 1.15);
  float shade = smoothstep(0.16, 0.92, 0.58 - 0.78 * up + swirl * 0.9);
  float crest = smoothstep(-0.05, 0.80, up) * smoothstep(0.30, 0.80, fbm(vec2(pv.x * 3.4 + ph * 1.5, pv.y * 3.0 - PLAY * 4.0)));
  float veins = smoothstep(0.56, 0.84, vnoise(vec2(pv.x * 6.5 + ph * 3.0, pv.y * 5.5 + T * 0.9 + PLAY * 7.0)));
  vec3 col = mix(c0, c1, clamp(shade * 0.85, 0.0, 1.0));
  col = mix(col, c2, clamp(lit * 0.80 + crest * 0.45 + veins * 0.30 * smoothstep(-0.25, 0.30, up), 0.0, 0.94));
  // A crisp bright shelf line where the anvil flattens out.
  float rim = 1.0 - smoothstep(0.0, 0.12, abs(d + 0.055));
  col = mix(col, c2, clamp(rim * (0.32 + 0.42 * open), 0.0, 0.86));
  vec3 rgb = inked(col, d);
  float border = (1.0 - smoothstep(0.88, 0.99, abs(uv.x))) * (1.0 - smoothstep(0.88, 0.99, abs(uv.y)));
  float vis = mix(border, 1.0, flatLook);
  float body = fillw(d, 0.22) * vis;
  float glow = (1.0 - flatLook) * EDGE * 0.5 * halo(max(d, 0.0), 0.15) * border;
  return vec4(rgb, max(body, glow));
}`,
});

/**
 * A flat patch of ragged rime spreading across the ground from the vent. c0 is the deeper rime base, c1 the frosted
 * sheet, c2 the bright crystal cracks and torn rim. grow widens the patch, jag roughens its torn edge and phase
 * turns the notches and cracks.
 */
export const frostRime = defineShape({
  name: 'frost-rime',
  about: 'A flat patch of ragged rime spreading on the ground: c0 deeper rime, c1 frosted sheet, c2 crystal cracks and rim.',
  params: { grow: 0.2, jag: 0.5, phase: 0, solid: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float flatLook = step(0.5, p_solid);
  float ph = p_phase * 6.2831853;
  float r = length(uv);
  float ang = atan(uv.y, uv.x + 1e-6);
  float R = mix(0.08, 0.92, clamp(p_grow, 0.0, 1.0));
  // Sharp crystalline sheet: a saw-toothed rim with uneven ice points and torn nicks.
  float saw = abs(fract((ang + ph) / 6.2831853 * 8.0) - 0.5) * 2.0;
  float spike = pow(1.0 - saw, 1.8);
  float vary = 0.72 + 0.28 * sin(ang * 2.0 + ph * 3.0);
  float pointed = 0.58 + 0.44 * spike * vary;
  float rough = fbm(vec2(uv.x * 4.0 + ph * 2.0 + PLAY * 5.0, uv.y * 4.0 - ph + PLAY * 2.0)) - 0.5;
  float edge = R * clamp(mix(0.82, pointed, p_jag) + p_jag * 0.34 * rough, 0.30, 1.04);
  edge = clamp(edge, 0.02, 0.95);
  float d = r - edge;
  // Branching crystal cracks across the sheet and a bright band inside the rim.
  float crackField = fbm(vec2(uv.x * 3.8 + ph * 1.3, uv.y * 3.8 - ph * 0.8) + PLAY * 6.0);
  float cracks = smoothstep(0.84, 0.98, 1.0 - abs(crackField - 0.5) * 2.0);
  float fineField = vnoise(vec2(uv.x * 9.0 + ph * 4.0, uv.y * 9.0 - PLAY * 3.0));
  float fine = smoothstep(0.90, 0.995, 1.0 - abs(fineField - 0.5) * 2.0);
  float band = 1.0 - smoothstep(0.0, 0.055 * max(R, 0.05), abs(r - edge * 0.62));
  // Sharp crystalline facets: flat patches of frosted sheet over the deeper rime.
  float cells = vnoise(vec2(uv.x * 6.5 + ph * 2.5, uv.y * 6.5 - ph * 1.5));
  float grain = fbm(vec2(uv.x * 3.4 + ph, uv.y * 3.4 + PLAY * 4.0));
  vec3 col = mix(c0, c1, smoothstep(0.36, 0.68, cells * 0.72 + grain * 0.28));
  col = mix(col, c2, clamp(cracks * 0.64 + fine * 0.30 + band * 0.58 + (1.0 - smoothstep(0.0, 0.09, abs(d))) * 0.42, 0.0, 0.95));
  vec3 rgb = inked(col, d);
  float border = (1.0 - smoothstep(0.90, 0.99, abs(uv.x))) * (1.0 - smoothstep(0.90, 0.99, abs(uv.y)));
  float vis = mix(border, 1.0, flatLook);
  float body = fillw(d, 0.30) * vis;
  float glow = (1.0 - flatLook) * EDGE * 0.4 * halo(max(d, 0.0), 0.14) * border;
  return vec4(rgb, max(body, glow));
}`,
});
