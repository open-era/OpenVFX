import { defineShape } from '../core/define.ts';

/** A broad veined leaf that rolls its margins and narrows into a closed teardrop bud. */
export const leafBud = defineShape({
  name: 'leaf-bud',
  about: 'A broad veined leaf that rolls its margins and narrows into a closed teardrop bud.',
  params: { breadth: 0.62, open: 1, bow: 0.16, veins: 5, budW: 0.5, phase: 0, roll: 0.75 },
  glsl: `vec4 shape(vec2 uv) {
  float t = clamp((uv.y + 0.94) / 1.88, 0.0, 1.0);
  float b = p_bow * sin(3.141593 * t);
  float x = uv.x - b;
  float leafP = pow(max(sin(3.141593 * t), 0.0), mix(0.52, 1.15, smoothstep(0.3, 0.85, t))) * (1.08 - 0.2 * t);
  float budP = sqrt(clamp(t / 0.30, 0.0, 1.0)) * pow(clamp((1.0 - t) / 0.70, 0.0, 1.0), 0.62);
  float op = clamp(p_open, 0.0, 1.0);
  float w = max(mix(budP * p_budW, leafP * p_breadth, op), 0.001);
  float d = max(abs(x) - w, max(-0.94 - uv.y, uv.y - 0.94) * 1.4);
  float side = clamp(x / w, -1.0, 1.0);
  float sp = mix(0.42, 1.0, op);
  vec3 paint = mix(c0, c1, smoothstep(-sp, sp, side));
  float rim = smoothstep(0.55, 0.88, abs(side));
  paint = mix(paint, c2, rim * mix(0.3, 0.55 + 0.45 * p_roll, op));
  float shine = 1.0 - smoothstep(0.0, 0.22, abs(side + 0.36));
  paint = mix(paint, mix(c0, c2, 0.5), shine * 0.28 * op);
  float mid = stroke(x, 0.011 + 0.014 * (1.0 - op));
  float n = max(floor(p_veins + 0.5), 1.0);
  float vq = (uv.y - 1.32 * abs(x) + p_phase) * n;
  float vd = abs(fract(vq) - 0.5) / n;
  float sideVein = stroke(vd, 0.010) * smoothstep(0.05, 0.16, t) * (1.0 - smoothstep(0.72, 1.0, t));
  paint = mix(paint, c1 * 0.80, sideVein * op * 0.42);
  paint = mix(paint, c2, mid * op * 0.65);
  float cl = 1.0 - op;
  float sc = t * 3.1 - abs(x) / w * 0.85 + p_phase * 0.37;
  float ridge = stroke(abs(fract(sc) - 0.5), 0.055) * cl;
  paint = mix(paint, mix(c2, c1, 0.45), ridge * 0.55);
  paint = mix(paint, c0, cl * 0.14 * smoothstep(0.08, 0.5, fract(sc)));
  return vec4(inked(paint, d * 1.5), fillw(d, 0.55));
}`,
});

/** A thin ring with a bright leading edge, used to trace the shrinking leaf. */
export const sealRing = defineShape({
  name: 'leaf-seal-ring',
  about: 'A thin ring with a bright leading edge.',
  params: { radius: 0.8, width: 0.12, bloom: 0.3 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d = abs(r - p_radius) - p_width * 0.5;
  float a = max(fill(d), EDGE * 0.5 * p_bloom * halo(max(d, 0.0), p_width * 1.6 + 0.03));
  float band = clamp((r - p_radius) / max(p_width, 0.001) + 0.5, 0.0, 1.0);
  vec3 paint = mix(c1, c0, band);
  return vec4(inked(paint, d * 3.0), a);
}`,
});
