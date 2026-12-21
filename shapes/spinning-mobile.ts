import { defineShape } from '../core/define.ts';

// A patch of skylight on the floor makes the travelling silhouettes legible even at night.
export const mobileLight = defineShape({
  name: 'mobile-light',
  about: 'An oval of reflected light with a narrow bright lip on the far side.',
  params: { power: 1 },
  glsl: `vec4 shape(vec2 uv) {
    float r = length(uv);
    float edge = r - 0.91;
    float wash = smoothstep(0.0, 0.9, r);
    vec3 body = mix(c0, c1, 0.1 + 0.85 * wash);
    float reflection = smoothstep(0.23, 0.67, length(uv + vec2(0.33, 0.18)) - 0.13 * r);
    body = mix(body, c2, 0.78 * (1.0 - reflection));
    float lip = stroke(r - 0.855, 0.018) * smoothstep(-0.35, 0.65, uv.y);
    body = mix(body, c2, 0.55 * lip);
    float a = mix(0.69, 0.35, wash) * p_power + 0.21 * lip;
    if (EDGE < 0.2) a = 1.0;
    return vec4(inked(body, edge), fill(edge) * a);
  }`,
});

export const mobileShade = defineShape({
  name: 'mobile-shade',
  about: 'Oblique shadows of a punched star, round medallion or diamond, with a soft penumbra.',
  params: { cut: 0 },
  glsl: `vec4 shape(vec2 uv) {
    float d = length(uv) - 0.74;
    if (p_cut < 0.5) {
      vec2 q = abs(uv);
      q = vec2(min(q.x, q.y), max(q.x, q.y));
      vec2 side = vec2(0.27, -0.56);
      vec2 off = q - vec2(0.0, 0.83);
      d = length(off - side * clamp(dot(off, side) / dot(side, side), 0.0, 1.0));
      d *= sign(dot(off, vec2(0.56, 0.27)));
    } else if (p_cut > 1.5) {
      d = (abs(uv.x) + abs(uv.y) - 0.84) * 0.7071;
    }
    float fringe = smoothstep(-0.18, 0.18, d);
    float a = EDGE < 0.2 ? fill(d) : 0.85 * (1.0 - fringe);
    return vec4(mix(c0, c1, 0.32 * fringe), a);
  }`,
});
