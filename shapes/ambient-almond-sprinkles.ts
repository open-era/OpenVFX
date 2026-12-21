import { defineShape } from '../core/define.ts';

export const almondKernel = defineShape({
  name: 'sprinkled-almond-kernel',
  about: 'A plump, pointed kernel with a toasted edge and lengthwise furrows.',
  params: { breadth: 0.49, tilt: 0.6, grain: 0, region: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float ca = cos(p_tilt), sa = sin(p_tilt);
  vec2 q = vec2(ca * uv.x - sa * uv.y, sa * uv.x + ca * uv.y);
  float y = q.y / 0.91;
  float taper = 1.0 - 0.32 * y - 0.2 * y * y;
  float x = (q.x - 0.035 * y * y) / (p_breadth * max(0.34, taper));
  float d = (length(vec2(x, y)) - 1.0) * p_breadth;
  float z = sqrt(max(0.0, 1.0 - x*x - y*y));
  float lightness = clamp(0.78*z - 0.48*x + 0.28*y, 0.0, 1.0);
  float fibre = x / sqrt(max(0.15, 1.0 - y*y)) + 0.05 * sin(5.0*y + p_grain);
  float ridge = sin(26.0*fibre + 0.65*sin(8.0*fibre + p_grain) + 1.2*y);
  float cuts = smoothstep(0.72, 1.0, ridge) * smoothstep(0.15, 0.68, z);
  float fleck = vnoise(vec2(fibre*32.0, y*5.0 + p_grain));
  vec3 base = mix(c0*0.38, c0, 0.15 + 0.75*lightness);
  base = mix(base, c1 * 0.55, 0.34 * (1.0 - lightness));
  base = mix(base, c2, 0.19 * lightness);
  base *= 0.78 + 0.18*fleck - cuts*(0.13 + 0.12*fleck);
  base += c2 * (0.11 * smoothstep(0.78, 1.0, -ridge) * lightness);
  float contour = lightness + 0.045 * ridge + 0.08 * (fleck - 0.5);
  float edge = d;
  if (p_region > 0.5) {
    float band = p_region < 1.5 ? contour - 0.39 : 0.76 - contour;
    edge = max(d, 0.35 * band);
  }
  return vec4(inked(base, d), fillw(edge, 0.26));
}`,
});

export const sugarPiece = defineShape({
  name: 'almond-sugar-piece',
  about: 'A rolled sugar strand or bead with a pale glaze and a contact edge.',
  params: { length: 0.48, width: 0.33, press: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x - clamp(uv.x, -p_length, p_length), uv.y);
  float d = length(q) - p_width;
  float shade = smoothstep(-p_width, p_width, q.y - 0.35*q.x);
  vec3 sugar = mix(c0, c1, 0.2 + 0.2*shade);
  sugar = mix(sugar, c2, 0.12 + 0.18*shade) * (0.74 + 0.26*shade);
  sugar = mix(sugar, c2, 0.45*fillw(length(q-vec2(-0.12, 0.4)*p_width)-0.18*p_width, 0.08));
  float rim = fillw(d + 0.09*p_press, 0.18);
  return vec4(inked(sugar * (0.52 + 0.48*rim), d), fillw(d, 0.36));
}`,
});
