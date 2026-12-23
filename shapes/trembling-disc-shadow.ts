import { defineShape } from '../core/define.ts';

// The round shadow cast on the floor: a shivering rim around a dense umbra, shaded from the layer's role colour
// c0 (never a fixed dark), so a recolour tints the shadow everywhere. Play stays still across loop periods.
export const tremblingShadow = defineShape({
  name: 'trembling-shadow',
  about: 'A round cast shadow whose rim quivers. Shade c0 into a deep dusk; raise soft for a wide feathered penumbra.',
  params: { radius: 0.62, wobble: 0.06, lobes: 5, soft: 0.18, shade: 0.42, tint: 0.16, shiftx: 0, shifty: 0, deep: 0.62, flat: 0, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv - vec2(p_shiftx, p_shifty);
  float r = length(q);
  float ang = atan(q.y, q.x);
  // Three coupled harmonics turning at whole cycles per loop: the rim shivers without a seam.
  float w1 = sin(ang * p_lobes + 6.2831853 * 2.0 * U + p_phase + PLAY * 6.2831853);
  float w2 = sin(ang * (p_lobes + 2.0) - 6.2831853 * 3.0 * U + p_phase * 1.6 + 0.9);
  float w3 = sin(ang * 3.0 + 6.2831853 * 1.0 * U + p_phase * 2.3 + 2.1);
  float shiver = p_wobble * (0.5 * w1 + 0.32 * w2 + 0.18 * w3);
  float edge = p_radius * (1.0 + shiver);
  float d = r - edge;
  float body = mix(1.0 - smoothstep(-0.12 * p_soft, p_soft, d), fill(d), p_flat);
  float inner = r - edge * p_deep;
  float core = mix(1.0 - smoothstep(-0.1 * p_soft, p_soft * 0.75, inner), fill(inner), p_flat);
  float grey = dot(c0, vec3(0.333333));
  vec3 hue = mix(vec3(grey), c0, p_tint);
  vec3 rim = hue * (p_shade * 1.3);
  vec3 umbra = hue * p_shade;
  vec3 rgb = mix(rim, umbra, core);
  return vec4(rgb, body);
}`,
});

// A broken, quivering ring hugging the shadow rim; c0 is its bright crest and c1 the trailing edge.
export const shiverRing = defineShape({
  name: 'shiver-ring',
  about: 'A broken, quivering ring around a shadow rim: c0 is the bright crest and c1 the trailing edge.',
  params: { radius: 0.8, width: 0.07, wobble: 0.05, lobes: 7, gap: 0.45, phase: 0, flat: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float sh = sin(ang * p_lobes + 6.2831853 * 2.0 * U + p_phase + PLAY * 6.2831853) * 0.58
           + sin(ang * 4.0 - 6.2831853 * 3.0 * U + p_phase * 1.5 + 1.2) * 0.42;
  float ringR = p_radius + p_wobble * sh;
  float d = r - ringR;
  float halfW = max(p_width * 0.5, 1e-4);
  float band = stroke(d, halfW);
  float seg = sin(ang * 5.0 + 6.2831853 * 1.0 * U + p_phase + PLAY * 6.2831853) * 0.5 + 0.5;
  float keep = mix(smoothstep(p_gap - 0.26, p_gap + 0.3, seg), step(p_gap, seg), p_flat);
  float ridge = 1.0 - clamp(abs(d) / halfW, 0.0, 1.0);
  vec3 rgb = mix(c1, c0, smoothstep(0.0, 0.8, ridge));
  float glow = (1.0 - p_flat) * EDGE * 0.6 * halo(max(abs(d) - halfW, 0.0), p_width * 1.05);
  return vec4(rgb, max(band, glow) * keep);
}`,
});

// A hovering round plate seen slightly from above: beveled rim, stepped face, centre boss and a sweeping sheen.
// c0 is the lit face, c1 the shaded rim and recesses, c2 the accent bevel and sheen.
export const discBody = defineShape({
  name: 'hover-disc',
  about: 'A hovering round plate with a beveled rim, recessed face and centre boss. c0 face, c1 shade, c2 rim accent.',
  params: { radius: 0.84, rim: 0.2, squash: 0.76, boss: 0.34, groove: 0.58, shine: 0.75, turn: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x, uv.y / max(p_squash, 0.2));
  float r = length(q);
  float d = r - p_radius;
  float ang = atan(q.y, q.x);
  float lit = clamp(0.5 + 0.5 * dot(q / max(r, 1e-4), vec2(-0.5, 0.86)), 0.0, 1.0);
  vec3 rgb = mix(c1, c0, smoothstep(0.12, 0.86, lit));
  // Recessed inner web and its groove ring.
  float well = r - p_radius * p_groove;
  rgb = mix(rgb, c1, (1.0 - smoothstep(-0.014, 0.014, well)) * 0.42);
  rgb = mix(rgb, c0, stroke(r - p_radius * p_groove, 0.014) * 0.6 * p_shine);
  // Centre boss: raised medallion with a small accent hub.
  float hub = r - p_radius * p_boss;
  rgb = mix(rgb, c1, (1.0 - smoothstep(-0.02, 0.02, hub)) * 0.8);
  rgb = mix(rgb, c2, smoothstep(p_radius * p_boss * 0.62, p_radius * p_boss * 0.56, r) * (0.42 + 0.45 * lit));
  // Beveled rim: accent high-light on the lit side, shaded lip at the very edge.
  float rim = smoothstep(p_radius * (1.0 - p_rim), p_radius * (1.0 - p_rim * 0.3), r);
  rgb = mix(rgb, mix(c1, c2, 0.3 + 0.7 * lit), rim * 0.9);
  // Turned sheen: a bright arc sweeping round the bevel once per loop.
  float sweep = pow(max(0.0, cos(ang - (p_turn * 6.2831853 + 2.45))), 10.0);
  rgb = mix(rgb, c2, sweep * rim * 0.72 * p_shine);
  rgb = mix(rgb, c1, smoothstep(0.94, 1.0, r / max(p_radius, 0.01)) * 0.55);
  return vec4(inked(rgb, d), fillw(d, 0.95));
}`,
});

// A specular crescent and a four-point star gliding across the disc face; c0 is the hot glint, c1 its trail.
export const discGlint = defineShape({
  name: 'disc-glint',
  about: 'A specular crescent and four-point star gliding over a disc face: c0 the hot glint, c1 the crescent trail.',
  params: { radius: 0.54, width: 0.045, arc: 0.6, turn: 0, squash: 0.76, flat: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x, uv.y / max(p_squash, 0.2));
  float r = length(q);
  float ang = atan(q.y, q.x);
  float centre = -1.95 + p_turn * 6.2831853;
  float diff = atan(sin(ang - centre), cos(ang - centre));
  float arc = p_flat > 0.5 ? step(abs(diff), p_arc) : 1.0 - smoothstep(p_arc * 0.45, p_arc, abs(diff));
  float cov = stroke(r - p_radius, p_width * 0.5) * arc;
  float taper = 1.0 - smoothstep(p_arc * 0.3, p_arc * 0.95, abs(diff));
  vec2 sp = q - vec2(cos(centre - p_arc * 0.4), sin(centre - p_arc * 0.4)) * p_radius;
  float sr = length(sp);
  float sa = atan(sp.y, sp.x);
  float starR = 0.03 * (0.5 + 1.5 * pow(abs(cos(sa * 2.0 + 0.4)), 10.0));
  float star = fillw(sr - starR, 0.25);
  float glow = (1.0 - p_flat) * EDGE * 0.4 * halo(max(sr - starR, 0.0), 0.11);
  vec3 rgb = mix(c1, c0, max(taper, step(0.0, star - 0.001)));
  return vec4(rgb, max(max(cov, star), glow));
}`,
});
