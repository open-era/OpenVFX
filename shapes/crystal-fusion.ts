import { defineShape } from '../core/index.ts';

/** Six-sided cut ice crown rising from the floor weld seam. */
export const heartCrystal = {
  kind: 'lathe' as const,
  segments: 6,
  profile: [
    [0, 0.02],
    [0.52, 0.02],
    [0.56, 0.16],
    [0.36, 0.34],
    [0, 0.42],
  ] as readonly [number, number][],
};

// Fold the plane along six radial axes. Each loose prism becomes a spine of
// the final crystal; the two bevelled side shoots grow only after contact.
export const frostSpines = defineShape({
  name: 'frost-spines',
  about: 'Six pointed ice prisms with split facets and pairs of growing frost barbs.',
  params: { gap: 0.6, length: 0.2, breadth: 0.1, branching: 0, shine: 0 },
  glsl: `vec4 shape(vec2 uv) {
    float a = floor(atan(uv.y, uv.x) / 1.04719755 + 0.5) * 1.04719755;
    vec2 axis = vec2(cos(a), sin(a));
    vec2 q = vec2(dot(uv, axis) - p_gap, dot(uv, vec2(-axis.y, axis.x)));
    float x = q.x / p_length;
    float y = abs(q.y) / p_breadth;
    float cap = abs(x) + y * 0.45 - 1.0;
    float d = max((y - 1.0) * p_breadth, cap * p_length * 0.7);
    float keel = q.y / p_breadth + 0.16 * x;
    vec3 face = mix(c1, c0, step(0.0, keel));
    face = mix(face, c2, 0.74 * step(0.53, abs(x) + 0.16 * keel));
    face = mix(face, c2, 0.82 * fillw((abs(keel) - 0.09) * p_breadth, 0.04));
    face = mix(face, c0, 0.7 * step(0.77, y));
    vec2 b = vec2(q.x - p_length * 0.04, abs(q.y));
    float run = dot(b, vec2(0.6, 0.8));
    float side = dot(b, vec2(-0.8, 0.6));
    float reach = p_branching * p_length;
    float barb = max(abs(side) - 0.54 * p_breadth * sqrt(p_branching),
                     max(-run, run - reach + abs(side) * 1.55));
    if (p_branching > 0.001 && barb < d) {
      face = mix(c0, c2, step(0.0, side));
      d = barb;
    }
    float shine = fillw(abs(x + 0.3 * keel - p_shine) * p_length - 0.018, 0.07);
    face = mix(face, c2, shine * 0.9);
    return vec4(inked(face, d * 2.8), fillw(d, 0.14));
  }`,
});

export const frostSeal = defineShape({
  name: 'frost-seal',
  about: 'A hexagonal ice joint with six polished bevels around an inset star.',
  params: { cut: 0.62 },
  glsl: `vec4 shape(vec2 uv) {
    float a = floor(atan(uv.y, uv.x) / 1.04719755 + 0.5) * 1.04719755;
    vec2 axis = vec2(cos(a), sin(a));
    float x = dot(uv, axis);
    float y = dot(uv, vec2(-axis.y, axis.x));
    float d = x - 0.8;
    vec3 bevel = mix(c1, c0, 0.5 + 0.45 * axis.y);
    vec3 face = mix(c0, c2, 0.4 + 0.28 * sign(y));
    vec3 col = mix(bevel, face, fillw(x - p_cut, 0.3));
    col = mix(col, c2, stroke(x - p_cut, 0.054));
    col = mix(col, c2, fillw(abs(y) + 0.31 * x - 0.17, 0.12));
    return vec4(inked(col, d), fillw(d, 0.5));
  }`,
});
