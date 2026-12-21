import { defineShape } from '../core/define.ts';

// Orthographic projection of a column at the flat host's thirty degree elevation.
export const pusherTin = defineShape({
  name: 'pusher-tin',
  about: 'Rolled metal cylinder with a recessed lid, bright seams and a rotating stripe.',
  params: { phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 q = vec2(uv.x * 1.12, uv.y * 2.62);
    float end = 1.97;
    float d = length(vec2(q.x, 2.0 * max(0.0, abs(q.y) - end))) - 1.0;
    float lid = length(vec2(q.x, 2.0 * (q.y - end)));
    float edge = q.y + 0.5 * sqrt(max(0.0, 1.0 - q.x*q.x));
    float seam = abs(abs(edge) - 1.84) - 0.085;
    float a = asin(clamp(q.x, -1.0, 1.0)) - p_phase;
    vec3 paint = mix(c1, c0, 0.84 - 0.7 * abs(q.x + 0.16));
    paint = mix(paint, c2, 0.72 * fillw(0.65 - cos(a*3.0), 0.14));
    paint = mix(paint, c2, fillw(seam, 0.12));
    paint = mix(paint, mix(c0, c2, 0.32), fillw(lid - 1.0, 0.18));
    paint = mix(paint, c1, stroke(lid - 0.69, 0.12));
    return vec4(inked(paint, d * 0.55), fillw(d, 0.24));
  }`,
});
