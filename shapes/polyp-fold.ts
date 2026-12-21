import { defineShape } from '../core/define.ts';

// The column and its oral disc share the same oblique rim. The column bulges
// below it first, so the mouth can seal before the pressure drains away.
export const polypColumn = defineShape({
  name: 'polyp-column',
  about: 'A fleshy ribbed coral column tapering into a small attached foot.',
  params: { rim: 0.4, level: 0.14, pressure: 1, ribs: 10, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float h = clamp((uv.y + 0.68) / (p_level + 0.68), 0.0, 1.0);
  float belly = sin(3.14159 * h);
  float r = mix(0.17, p_rim, smoothstep(0.0, 0.82, h))
          + belly * (0.044 + 0.112 * p_pressure) + 0.061 * exp(-h * 15.0);
  float x = uv.x / r;
  float az = asin(clamp(x, -0.999, 0.999));
  float turn = az * p_ribs + p_phase + 0.63 * sin(5.0 * h + p_phase);
  float flute = 0.5 + 0.5 * cos(turn);
  float wall = abs(uv.x) - r + 0.011 * flute * smoothstep(0.0, 0.14, h);
  float caps = max(-0.68 - uv.y, uv.y - p_level);
  float endD = length(vec2(uv.x, max(caps, 0.0) / 0.37)) - r;
  float d = mix(wall, endD, smoothstep(-0.048, 0.0, caps));
  float facing = sqrt(max(0.0, 1.0 - x*x));
  float wash = smoothstep(0.12, 0.96, h + 0.13 * facing - 0.08 * x);
  float ridge = pow(flute, 3.0) * (0.26 + 0.74 * wash);
  vec3 tissue = mix(c1, c0, (0.12 + 0.59 * wash + 0.26 * ridge) * (0.36 + 0.64 * facing));
  tissue = mix(tissue, c2, 0.82 * ridge * wash * (1.0 - 0.42 * x*x));
  float fleck = length(vec2(0.038 * sin(turn * 0.5), (h - 0.64 - 0.06 * sin(az * 5.0 + p_phase)) * 0.72));
  tissue = mix(tissue, c2, fillw(fleck - 0.014, 0.03));
  return vec4(inked(tissue, d * 2.4), fillw(d, 0.24));
}`,
});

export const polypMouth = defineShape({
  name: 'polyp-mouth',
  about: 'A luminous slit framed by radiating pleats on a foreshortened oral disc.',
  params: { open: 1, ribs: 10, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x + 0.00001);
  float rib = 0.5 + 0.5 * cos(p_ribs * a + p_phase + r * 1.3);
  float d = r - 0.88 + 0.03 * rib;
  float slit = length(uv * vec2(1.42, 2.25 / (0.16 + p_open)));
  vec3 lip = mix(c1, c0, 0.16 + 0.63 * rib + 0.16 * r);
  lip = mix(lip, c2, 0.8 * halo(abs(r - 0.77), 0.057));
  lip = mix(lip, c2, smoothstep(0.52, 0.85, 1.0 - slit) + 0.62 * halo(abs(slit - 0.45), 0.15));
  return vec4(inked(lip, d), fill(d));
}`,
});
