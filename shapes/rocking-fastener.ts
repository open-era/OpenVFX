import { defineShape } from '../core/define.ts';

export const rockingFastener = defineShape({
  name: 'rocking-fastener',
  about: 'A threaded shank under a beveled hex head, viewed down the moving shaft axis.',
  params: { head: 0.53, gauge: 0.2, threads: 5, view: 0.45, pulse: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float foreshorten = sqrt(1.0 - p_view * p_view);
  float y = uv.y / foreshorten;
  float x = uv.x;
  float ax = abs(x);
  float turn = (y + 0.78) * p_threads - 0.18 * x / p_gauge;
  float ridge = abs(fract(turn) - 0.5) * 2.0;
  float flank = smoothstep(0.22, 0.75, ridge);
  float shaft = max(ax - p_gauge * (1.11 - 0.22 * ridge), max(-0.78 - y, y - 0.38));
  float highlight = 1.0 - smoothstep(0.04, 0.42, abs(x / p_gauge + 0.35));
  vec3 thread = mix(c0, c1, 0.17 + 0.72 * flank);
  thread = mix(thread, c2, highlight * (0.76 - 0.55 * flank));

  // Project two parallel hexagons and join the front three flats with a deep skirt.
  vec2 face = vec2(x, (uv.y - 0.56 * foreshorten) / p_view);
  float side = max(abs(face.y), 0.8660254 * ax + 0.5 * abs(face.y));
  float rim = side - 0.8660254 * p_head;
  float skirtY = max(face.y, -face.y - 0.36 * foreshorten / p_view);
  float skirt = max(ax - p_head, max(skirtY, 0.8660254 * ax + 0.5 * skirtY) - 0.8660254 * p_head);
  float edge = max(ax - 0.98 * p_head, skirt * p_view);
  float bevel = smoothstep(-0.1, -0.04, rim / p_head);
  float socket = smoothstep(0.31, 0.37, side / p_head);
  vec3 metal = mix(c0, c1, smoothstep(-0.52, -0.47, x / p_head));
  metal = mix(metal, c0, 0.45 * smoothstep(0.47, 0.52, x / p_head));
  vec3 top = mix(c0, c2, bevel * 0.85 + 0.12);
  top = mix(mix(c1, c2, 0.36 * smoothstep(0.04, 0.12, face.y)), top, socket);
  metal = mix(metal, top, 1.0 - smoothstep(-0.018, 0.0, rim));
  metal = mix(metal, c2, p_pulse * (0.16 + 0.41 * bevel) * (0.35 + 0.65 * socket));
  float d = min(shaft, edge);
  vec3 body = mix(thread, metal, 1.0 - smoothstep(-0.012, 0.0, edge));
  return vec4(inked(body, d * 1.7), fillw(d, 0.25));
}`,
});
