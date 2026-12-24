import { defineShape } from '../core/define.ts';

/** Rising groundwater filling an upright shaft: deep shade, drifting sheen and a bright wavy meniscus. */
export const shaftWater = defineShape({
  name: 'shaft-water',
  about: 'Water filling an upright shaft: deep shade, drifting sheen bands and a bright wavy meniscus.',
  params: { level: 0.4, wave: 0.4, phase: 0, foam: 0.5, sheen: 0.6 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv / 0.94;
  float lvl = clamp(p_level, 0.0, 1.0);
  float top = -1.0 + 2.0 * lvl;
  float ph = p_phase * 6.2831853;
  float amp = p_wave * 0.10 * smoothstep(0.0, 0.16, lvl);
  float wv = sin(q.x * 3.4 + ph) * 0.55 + sin(q.x * 6.7 - ph * 1.6 + 1.2) * 0.3 + sin(q.x * 12.0 + ph * 0.7 + 0.4) * 0.15;
  float surf = top + amp * wv;
  float body = max(max(q.y - surf, -0.995 - q.y), abs(q.x) - 0.99);
  float deep = clamp((surf - q.y) / 1.9, 0.0, 1.0);
  vec3 col = mix(c0, c2, smoothstep(0.05, 0.78, deep));
  float band = sin(q.y * 14.0 + q.x * 2.4 + ph * 1.3 + sin(q.x * 4.5 - ph) * 0.9);
  float shine = smoothstep(0.62, 0.97, band) * smoothstep(0.68, 0.10, deep);
  col = mix(col, c1, shine * p_sheen * 0.78);
  col = mix(col, c2, smoothstep(0.52, 1.0, abs(q.x)) * 0.5);
  float on = step(0.002, lvl);
  float rim = stroke(q.y - surf, 0.052) * smoothstep(0.985, 0.94, abs(q.x)) * step(0.01, lvl);
  float foamS = 0.5 + 0.5 * sin(q.x * 17.0 - ph * 2.0 + 0.7);
  float dash = stroke(q.y - surf - 0.012, 0.014) * step(1.01 - p_foam * 0.55, foamS) * smoothstep(0.985, 0.94, abs(q.x)) * on;
  vec3 water = mix(col, c1, clamp(rim * 0.9 + dash * 0.8, 0.0, 1.0));
  float a = max(fillw(body, 0.5), max(rim, dash) * on);
  return vec4(water, a);
}`,
});

/** A horizontal ellipse of ripples on a water surface or a damp patch on the floor. */
export const shaftRipple = defineShape({
  name: 'shaft-ripple',
  about: 'An elliptical water surface or damp patch with moving concentric ripple rings and glints.',
  params: { rings: 4, phase: 0, strength: 0.6 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv / 0.88;
  float r = length(q);
  float d = r - 0.97;
  float ph = p_phase * 6.2831853;
  float ang = atan(q.y, q.x + 0.0001);
  vec3 col = mix(c2, c0, 0.5 + 0.42 * smoothstep(0.95, 0.12, r));
  float rip = abs(sin(r * (p_rings * 3.14159) - ph * 2.0 + 0.4 * sin(ang * 3.0 + ph)));
  float line = smoothstep(0.88, 0.995, rip) * smoothstep(0.98, 0.62, r) * smoothstep(0.06, 0.2, r);
  col = mix(col, c1, line * p_strength);
  float gl = smoothstep(0.84, 0.98, sin(ang * 5.0 + ph + r * 4.0)) * smoothstep(0.62, 0.18, r);
  col = mix(col, c1, gl * p_strength * 0.45);
  float edge = smoothstep(0.09, 0.0, abs(r - 0.92));
  col = mix(col, c1, edge * p_strength * 0.5);
  return vec4(inked(col, d), fillw(d, 0.2));
}`,
});

/** Staggered stone blocks lining the shaft wall, with a coping course at the rim. */
export const shaftMasonry = defineShape({
  name: 'shaft-masonry',
  about: 'Staggered stone courses inside a vertical shaft wall, with bevelled blocks, dark joints and a top coping band.',
  params: { courses: 6, blocks: 2, turn: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv / 0.86;
  float y = clamp(q.y * 0.5 + 0.5, 0.0, 1.0);
  float xo = q.x * 0.5 + 0.5;
  float edge = max(abs(q.x) - 0.996, abs(q.y) - 0.996);
  float rows = max(1.0, p_courses);
  float row = floor(y * rows);
  float fy = fract(y * rows);
  float bx = xo * p_blocks + mod(row, 2.0) * 0.5;
  float colI = floor(bx);
  float fx = fract(bx);
  float asp = SIZE.x / max(SIZE.y, 0.0001);
  float dY = min(fy, 1.0 - fy) * (2.0 / rows);
  float dX = min(fx, 1.0 - fx) * (2.0 / p_blocks);
  float jd = min(dY, dX * asp);
  float tone = hash21(vec2(mod(colI + p_turn * 7.0, 7.0), mod(row, 13.0) + 1.0));
  vec3 col = mix(c0, c1, 0.08 + 0.26 * tone);
  float bevel = smoothstep(0.3, 0.0, jd);
  col = mix(col, c2, bevel * 0.5);
  col *= 0.72 + 0.28 * smoothstep(0.0, 0.55, y);
  float joint = 1.0 - smoothstep(0.05, 0.11, jd);
  col = mix(col, c0 * 0.32, joint * 0.9);
  float cap = smoothstep(0.86, 0.88, y);
  col = mix(col, mix(c1, c2, 0.25), cap * 0.9);
  float capLine = stroke(q.y - 0.72, 0.06);
  col = mix(col, c2, capLine * 0.6);
  return vec4(inked(col, edge), fillw(edge, 0.12));
}`,
});
