import { defineShape } from '../core/define.ts';

/** The two wings taper into the bridge, with open almond eyes and a bevel around each cut. */
export const unravelMask = defineShape({
  name: 'unravel-mask',
  about: 'A chased half mask with pointed temples that frays inward from both sides.',
  params: { edge: 1.1, sheen: 0, fray: 0.04, silver: 0.75 },
  glsl: `vec4 shape(vec2 uv) {
    float x = abs(uv.x);
    float y = uv.y;
    float brow = 0.22 + 0.16 * sin(4.7*x) + 0.42 * pow(x, 4.0);
    float cheek = -0.365 + 0.115 * sin(6.4*x + 0.55) + 0.83 * pow(x, 4.0);
    float wing = max(x - 0.93, max(y - brow, (cheek-y) * 0.72));
    vec2 q = vec2(x-0.405, y - 0.25 * (x-0.405));
    float eye = abs(q.y) + 1.95*q.x*q.x - 0.139;
    float shell = max(wing, -eye);
    float cut = x - p_edge + p_fray * (sin(40.0*y + 4.0*x) + 0.42*sin(87.0*y));
    float d = max(shell, cut);
    float band = smoothstep(-0.08, 0.08, q.y + 0.06*cos(11.0*x));
    vec3 metal = mix(c1, c0, 0.17 + 0.73*band);
    float glint = max(0.0, 1.0 - 5.5*abs(x - 0.4*y - p_sheen));
    metal = mix(metal, c2, glint*glint);
    float rim = stroke(shell+0.048, 0.036);
    float studs = length(vec2(fract(x*8.0+0.5)-0.5, (brow-y-0.091)*8.0));
    float jewel = abs(uv.x)*1.4 + abs(y-0.105)-0.12;
    float lace = max(rim, max(fillw((studs-0.15)*0.125, 0.03), fillw(jewel, 0.08)));
    metal = mix(metal, c2, lace);
    float silver = (metal.r + metal.g + metal.b) / 3.0;
    metal = mix(metal, vec3(silver), p_silver);
    metal = mix(metal, c2, smoothstep(-0.044, 0.0, cut));
    return vec4(inked(metal, d*2.2), fillw(d, 0.14));
  }`,
});
