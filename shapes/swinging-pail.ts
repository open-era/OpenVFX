import { defineShape } from '../core/define.ts';

export const swingingPail = defineShape({
  name: 'swinging-pail',
  about: 'Tapered metal pail with a rolled lip, an arched wire bail and a rocking waterline.',
  params: { slosh: 0 },
  glsl: `vec4 shape(vec2 uv) {
    float x = uv.x;
    float y = uv.y;
    float ax = abs(x);
    float bottom = y + 0.76 - 0.32*x*x;
    float wall = max(ax - (0.637 + 0.158*y), max(-bottom, y - 0.29));
    float bail = max(abs(length(vec2(x, y - 0.27)) - 0.617) - 0.042, 0.24-y);
    float wire = max(abs(ax - 0.617) - 0.042, max(y - 0.29, 0.078 - y));
    float rim = (length(vec2(x * 0.261, y - 0.29)) - 0.185);
    float d = min(min(bail, wire), min(wall, rim));
    float shade = smoothstep(-0.64, 0.13, x) * (1.0 - smoothstep(0.36, 0.67, x));
    vec3 metal = mix(c1, c0, 0.18 + 0.63 * shade);
    float glint = fillw(abs(x + 0.32 + y*0.078) - 0.052, 0.10);
    float hoop = fillw(abs(bottom - 0.12) - 0.043, 0.09);
    metal = mix(metal, c2, 0.57 * glint + 0.4 * hoop);
    metal = mix(metal, c1, fillw(abs(bottom - 0.21) - 0.024, 0.05));
    vec3 paint = mix(c2, metal, fillw(wall, 0.24));
    paint = mix(paint, c2, fillw(rim, 0.16));
    paint = mix(paint, c1, fillw(rim + 0.049, 0.12));
    float water = max(rim + 0.062, y - 0.33 - p_slosh*x - 0.025*sin(8.0*x));
    paint = mix(paint, c0, fillw(water, 0.08));
    float pin = length(vec2(ax - 0.556, y - 0.032));
    paint = mix(paint, c1, fillw(pin - 0.092, 0.13));
    paint = mix(paint, c2, fillw(pin - 0.054, 0.08));
    return vec4(inked(paint, d), fillw(d, 0.22));
  }`,
});
