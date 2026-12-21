import { defineShape } from '../core/define.ts';

// Shapes for liquid.yolk-rejoin: the glossy yolk dome (2D side-view fallback of the 3D dome meshes), the thin
// albumen pool lying on the ground beneath the blobs, and the wet gleam that glints on the merged dome.

/**
 * A glossy rounded egg-yolk dome standing on the ground line: lit from the upper left (c0) into deep shade (c1),
 * with a translucent warm rim, a broad wet sheen and a crisp catch-light (c2). Drawn nearly full in a quad whose
 * half-width is 1.11 R and half-height 0.58 R, a hemisphere of radius R used as the mesh fallback.
 */
export const yolkDome = defineShape({
  name: 'yolk-dome',
  about: 'A glossy yolk dome on the ground: c0 lit body, c1 deep shade, c2 wet highlight and warm rim.',
  params: { wobble: 0.2, gloss: 1, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float ph = p_phase * 6.2831853;
  // Isotropic dome coordinates: the quad is 1.11 R wide and 0.58 R half-tall, so x is stretched 1.914x.
  vec2 q = vec2(uv.x * 1.914, uv.y);
  float h = (q.y + 0.86) / 1.78;
  float hh = max(h, 0.0);
  float x = q.x / 1.72;
  // Organic lopsided swell around the outline, pinned flat at the foot so it sits on the ground.
  float swell = 1.0 + p_wobble * (0.12 * sin(x * 2.7 + ph) + 0.07 * sin(x * 5.1 - ph * 1.7)) * smoothstep(0.0, 0.55, hh);
  float rr = pow(pow(abs(x) / swell, 2.35) + pow(hh / swell, 2.35), 0.4255);
  float d = (rr - 1.0) * 1.02;
  d = max(d, (-0.885 - uv.y) * 3.0);
  // Rounded body lit from the upper left: c0 on the lit face, c1 deep in the lower-right shade.
  vec2 nrm = normalize(vec2(x * 0.95, hh * 0.85 + 0.12));
  float lit = dot(nrm, normalize(vec2(-0.58, 0.81)));
  float body = smoothstep(-0.55, 0.72, lit);
  vec3 col = mix(c1, c0, 0.2 + 0.8 * body);
  // Translucent warm bounce around the rim, stronger toward the crown.
  float rim = smoothstep(0.66, 1.0, rr);
  col = mix(col, c2, rim * (0.14 + 0.22 * smoothstep(-0.15, 0.55, hh)) * (0.5 + 0.5 * body));
  // Broad wet sheen and a crisp catch-light on the upper-left shoulder.
  float gs = max(0.055, 0.11 * p_gloss);
  float sheen = 1.0 - smoothstep(gs * 0.4, gs * 2.0, length((q - vec2(-0.62, 0.30)) * vec2(0.9, 1.3)));
  float catchR = max(0.03, max(gs * 0.42, PIXEL * 1.15));
  float catch_ = 1.0 - smoothstep(catchR * 0.35, catchR, length(q - vec2(-0.44, 0.50)));
  col = mix(col, c2, clamp(sheen * 0.6 + catch_ * 0.95, 0.0, 1.0));
  return vec4(inked(col, d), fillw(d, 0.18));
}`,
});

/**
 * A thin albumen pool lying on the ground: a soft irregular puddle shading from c0 through c1 to a wet rim and
 * glossy patch of c2, with concentric ripples that travel out as the blobs wiggle and fuse.
 */
export const yolkPool = defineShape({
  name: 'yolk-pool',
  about: 'A thin wet albumen puddle on the ground: c0 centre, c1 rim and ripples, c2 wet meniscus and gloss.',
  params: { ripple: 0, phase: 0, wet: 1, gloss: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float a = atan(uv.y, uv.x);
  float ph = p_phase * 6.2831853;
  float lobe = 0.86 + 0.05 * sin(3.0 * a + ph) + 0.032 * sin(5.0 * a - ph * 1.7) + 0.022 * sin(2.0 * a + 1.3 - ph * 0.6);
  float r = length(uv) / lobe;
  float d = (r - 1.0) * 0.9;
  vec3 col = mix(c0, c1, smoothstep(0.12, 0.9, r) * 0.85);
  float band = 0.5 + 0.5 * sin(r * 10.5 - p_ripple * 10.05 + ph * 0.7);
  col = mix(col, c2, band * 0.24 * smoothstep(0.18, 0.8, r) * p_wet);
  float men = smoothstep(0.8, 0.98, r) * p_wet;
  float side = smoothstep(-0.25, 0.7, uv.y * 0.7 - uv.x * 0.5);
  col = mix(col, c2, men * (0.28 + 0.34 * side));
  float gl = 1.0 - smoothstep(0.02, max(0.055, 0.15 * p_gloss), length((uv - vec2(-0.32, 0.26)) * vec2(1.0, 1.15)));
  col = mix(col, c2, gl * 0.6);
  return vec4(inked(col, d), fillw(d, 0.2));
}`,
});

/** A crisp four-point wet gleam with a round bright core: the specular glint on the dome's crown. */
export const yolkGleam = defineShape({
  name: 'yolk-gleam',
  about: 'A four-point wet star glint with a bright round core: c0 hot core and c1 softer rays.',
  params: { grow: 0.8, spin: 0, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float c = cos(p_spin);
  float s = sin(p_spin);
  vec2 q = vec2(uv.x * c - uv.y * s, uv.x * s + uv.y * c);
  vec2 aq = abs(q);
  float g = max(p_grow, 0.05);
  float star = aq.x + aq.y + aq.x * aq.y * 8.0 - g * 0.82;
  float core = length(q) - g * 0.34;
  float d = min(star, core);
  float ray = clamp(1.0 - (aq.x + aq.y) / max(g, 1e-3), 0.0, 1.0);
  float hot = clamp(1.0 - length(q) / max(g * 0.36, 1e-3), 0.0, 1.0);
  vec3 col = mix(c1, c0, clamp(max(ray * ray, hot), 0.0, 1.0));
  float a = max(fillw(d, 0.28), EDGE * 0.24 * halo(max(d, 0.0), 0.07));
  return vec4(col, a);
}`,
});
