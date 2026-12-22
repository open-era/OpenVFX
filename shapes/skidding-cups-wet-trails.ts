import { defineShape } from '../core/define.ts';

// Glossy puddles left along one skidding cup's trail: each cell of the trail holds one wet bead that swells as the
// cup passes over it and shrinks away as the trail dries back from its tail toward the head.
export const trailPuddles = defineShape({
  name: 'skidding-wet-puddles',
  about: 'Glossy puddles with bright glints that open along a curved wet trail and dry away behind the skidding cup.',
  params: { count: 7, run: 3, x0: -1.4, y0: 0, fan: 0.46, bend: 0.18, width: 0.58, head: 1, tail: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float count = max(p_count, 1.0);
  float run = max(p_run, 0.0001);
  float fs0 = (q.x - p_x0) / run;
  float base = floor(fs0 * count);
  float best = 1e4;
  float bestRr = 1.0;
  float bestGlint = 0.0;
  float cap = run / count * 0.44;
  for (int k = -1; k <= 1; k++) {
    float cell = base + float(k);
    float valid = step(0.0, cell) * step(cell, count - 0.001);
    float h1 = hash21(vec2(cell * 1.31 + 2.1, 7.3 + PLAY * 11.0));
    float h2 = hash21(vec2(cell * 2.17 + 5.7, 1.9 + PLAY * 7.0));
    float h3 = hash21(vec2(cell * 3.07 + 8.3, 4.1 + PLAY * 5.0));
    float fs = clamp((cell + 0.5 + (h1 - 0.5) * 0.62) / count, 0.0, 1.0);
    float grow = smoothstep(0.0, 0.045, p_head - fs);
    float dry = smoothstep(0.0, 0.045, fs - p_tail);
    float vis = valid * grow * dry;
    float live = step(0.002, vis);
    vec2 lx = vec2(p_x0 + run * fs, p_y0 + p_fan * fs + p_bend * sin(3.14159265 * fs));
    float slope = p_fan + p_bend * 3.14159265 * cos(3.14159265 * fs);
    vec2 tang = normalize(vec2(run, slope));
    vec2 nrm = vec2(-tang.y, tang.x);
    vec2 c = lx + nrm * ((h2 - 0.5) * p_width * 0.68);
    float rx = max(0.0005, min(p_width * (0.21 + 0.18 * h3), cap) * vis);
    float ry = max(0.0005, rx * (0.6 + 0.36 * h2));
    vec2 g = (q - c) / vec2(rx, ry);
    float rr = length(g);
    float sd = (rr - 1.0) * min(rx, ry) + (1.0 - live) * 1e4;
    if (sd < best) {
      best = sd;
      bestRr = rr;
      vec2 gl = (q - c - vec2(-0.2 * rx, 0.26 * ry)) / vec2(max(rx * 0.36, 0.0005), max(ry * 0.32, 0.0005));
      bestGlint = fillw((length(gl) - 1.0) * min(rx * 0.36, ry * 0.32), 0.12);
    }
  }
  if (best > 1e3) return vec4(0.0);
  float body = fillw(best, 0.16);
  vec3 col = mix(c0, c1, smoothstep(0.15, 0.96, bestRr) * 0.9);
  col = mix(col, c2, bestGlint * 0.72);
  return vec4(col, body);
}`,
});
