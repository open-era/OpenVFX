import { defineShape } from '../core/define.ts';

// Shapes for a shimmering nail polish bead: a rounded dome of viscous polish drawn in side view as the flat
// fallback of the 3D dome mesh, the glossy highlight bands that sweep over it, and the wet contact ring lying
// on the surface beneath it. Both the dome and the sheen map uv.x to width over the bead radius and uv.y from the
// surface line (uv.y = -1) up to the crown (uv.y = 1), so the highlights line up with the dome in every host.

export const polishBead = defineShape({
  name: 'polish-bead',
  about: 'A rounded dome of viscous polish in side view: c0 on the lit body, c1 in the shade and c2 along the shoulder and rim.',
  params: { phase: 0, wobble: 0.5, gloss: 0.8 },
  glsl: `
vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = (uv.y + 1.0) * 0.5;
  float ph = p_phase * 6.2831853;
  // A soft viscous sway along the crown so the bead feels like a thick liquid drop, not a hard ball.
  float wob = 1.0 + 0.045 * p_wobble * sin(ph + y * 2.6 + x * 1.4);
  float rr = length(vec2(x / wob, y)) - 0.972;
  float d = max(rr * 0.62, (-0.982 - uv.y) * 1.8);
  float lit = clamp(0.55 - 0.52 * x + 0.48 * y, 0.0, 1.0);
  vec3 col = mix(c1, c0, smoothstep(0.08, 0.62, lit));
  // Deepen the foot where the bead pools against the surface.
  col = mix(col, c1, (1.0 - smoothstep(0.0, 0.32, y)) * 0.6);
  // Wet gloss catching light along the upper-left shoulder only.
  float sh = smoothstep(0.74, 0.9, length(vec2(x, y))) * smoothstep(0.05, 0.6, -x * 0.62 + y * 0.78 - 0.12);
  col = mix(col, c2, sh * (0.55 + 0.35 * p_gloss));
  // A steady soft gloss spot on the lit face so the bead reads wet even in a still frame.
  float spot = (1.0 - smoothstep(0.0, 0.5, length((vec2(x + 0.34, y - 0.5)) * vec2(1.0, 0.9))));
  col = mix(col, c2, spot * 0.35 * p_gloss);
  return vec4(inked(col, d), fill(d));
}`,
});

export const polishSheen = defineShape({
  name: 'polish-sheen',
  about: 'Moving glossy highlights across a polish bead: in band mode curved bands of c0 with a hot core of c1, and in glint mode a narrow hot band and a hopping glint of c0.',
  params: { sweep: 0.5, width: 0.28, glint: 0.08, turn: 0, rim: 0.8, bow: 1, mode: 0 },
  glsl: `
vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = (uv.y + 1.0) * 0.5;
  float r = length(vec2(x, y));
  // Keep every highlight inside the bead's silhouette, clear of its edge.
  float clipD = r - 0.94;
  // Curved band coordinate: the arcs bow around the shoulder of the dome.
  float c = x * 0.92 + 0.26 * y + 0.14 * y * y * p_bow;
  float pos = mix(-1.06, 1.06, p_sweep);
  float w = max(p_width, 0.05);
  if (p_mode < 0.5) {
    // Wide glossy sheen band, its hot core, a trailing echo and a rim crest.
    float d1 = max(abs(c - pos) - w * 0.5, clipD);
    float d1c = max(abs(c - pos) - w * 0.14, clipD);
    float d2 = max(abs(c - pos + w * 1.5) - w * 0.1, clipD);
    float covBand = fill(d1);
    float covCore = fill(d1c);
    float covTrail = fill(d2);
    float cov = max(max(covBand, covCore), covTrail);
    // Soft themes let the sheen glow through as light on the dome; flat themes draw it solid.
    float level = EDGE > 0.2 ? mix(0.42, 0.94, covCore) : 1.0;
    vec3 col = c0;
    col = mix(col, c1, covCore);
    col = mix(col, c2, covTrail * 0.4 * p_rim);
    return vec4(col, cov * level);
  }
  // Hot narrow band and a specular glint hopping near the lit shoulder.
  float hd = max(abs(c - pos) - w * 0.36, clipD);
  float ga = p_turn * 6.2831853;
  vec2 gp = vec2(-0.36 + 0.11 * cos(ga), 0.56 + 0.09 * sin(ga));
  float gd = length((vec2(x, y) - gp) * vec2(1.0, 0.9)) - p_glint;
  float covH = fill(hd);
  float covG = fill(gd);
  float cov = max(covH, covG);
  float level2 = EDGE > 0.2 ? mix(0.55, 0.96, covG) : 1.0;
  vec3 col2 = mix(c0, c1, max(covG, 0.35));
  return vec4(col2, cov * level2);
}`,
});

export const polishContact = defineShape({
  name: 'polish-contact',
  about: 'The wet contact pool under a polish bead: a dark c0 shadow on the surface shading back to c1, with a c2 reflected crescent along the front edge.',
  params: { wet: 0.8, phase: 0 },
  glsl: `
vec4 shape(vec2 uv) {
  float r = length(uv * vec2(1.0, 1.04));
  float d = r - 0.82;
  float a = max(fill(d), EDGE * 0.7 * halo(max(d, 0.0), 0.28));
  vec3 col = c0;
  // Wet sheen creeping back toward the body colour near the middle of the pool.
  col = mix(col, c1, (1.0 - smoothstep(0.1, 0.72, r)) * 0.22);
  // Bright reflected crescent along the viewer side of the bead.
  float front = (1.0 - smoothstep(-0.7, 0.1, uv.y));
  float arc = abs(r - 0.68) - 0.05;
  float xm = (1.0 - smoothstep(0.52, 0.78, abs(uv.x - 0.04 * sin(p_phase * 6.2831853))));
  col = mix(col, c2, fill(arc) * front * xm * p_wet);
  return vec4(col, a);
}`,
});
