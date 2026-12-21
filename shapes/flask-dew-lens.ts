import { defineShape } from '../core/define.ts';

export const dewLens = defineShape({
  name: 'flask-dew-lens',
  about: 'A convex water bead with a shaded upper rim, reflected foot and a pair of glints.',
  params: { tilt: 0, pull: 0 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 p = uv * 1.29;
    p.x *= 1.0 + p_pull * (p.y + 0.65);
    float d = length(p) - 0.87;
    float shade = smoothstep(-0.57, 0.62, p.y - p.x * p_tilt);
    vec3 body = mix(c0, c1, shade);
    body = mix(body, c1, smoothstep(0.61, 0.83, length(p)));
    float arc = stroke(length(p - vec2(-0.05, 0.1)) - 0.75, 0.11) * smoothstep(0.28, 0.58, -p.y);
    float spot = fillw(length(p - vec2(-0.29 + 0.12 * p_tilt, 0.34)) - 0.195, 0.2);
    float fleck = fillw(length(p - vec2(0.07, 0.47)) - 0.083, 0.1);
    return vec4(inked(mix(body, c2, max(arc, max(spot, fleck))), d), fill(d));
  }`,
});
