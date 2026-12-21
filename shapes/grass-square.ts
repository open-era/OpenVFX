import { defineShape } from '../core/define.ts';

/** One row per draw. Each square has its own clock and closes around its own roots. */
export const grassSquare = defineShape({
  name: 'grass-square',
  about: 'A row of bevelled turf squares with two staggered combs of curved blades per square.',
  params: { clock: 0, stepTime: 0.08, shear: 0.16, columns: 4, height: 1, lean: 0.1, phase: 0 },
  glsl: `vec4 shape(vec2 point) {
  float indexX = point.x * (p_columns * 0.5 + 0.18) + p_columns * 0.5;
  float tile = clamp(floor(indexX), 0.0, p_columns - 1.0);
  float age = p_clock - tile * p_stepTime;
  float cut = clamp(age / p_shear, 0.0, 1.0);
  float scale = 1.0 - smoothstep(p_shear + 0.08, p_shear + 0.28, age);
  vec2 uv = vec2((indexX - tile - 0.5) * 2.0, point.y * 1.24) / max(scale, 0.001);
  float phase = p_phase + tile * 3.4;
  vec2 b = abs(uv - vec2(0.0, -0.37)) - vec2(0.79, 0.40);
  float base = length(max(b, vec2(0.0))) + min(max(b.x,b.y),0.0) - 0.09;
  float edge = step(-0.66, uv.y);
  float front = 2.4 * cut - 1.2;
  float field = smoothstep(front - 0.06, front + 0.06, uv.x);
  float groove = abs(fract((uv.y + 0.04 * uv.x) * 5.0) - 0.5);
  float furrow = (1.0 - smoothstep(0.04,0.19,groove)) * edge;
  vec3 soil = mix(c1,c0,0.17) * (0.36 + 0.28 * edge - 0.17 * furrow);
  vec3 sod = mix(c1,c0,0.68 + 0.12 * uv.y) * (0.48 + 0.39 * edge);
  vec3 col = mix(soil, sod, field);
  float d = base;
  for (int i = 0; i < 8; i++) {
    float n = float(i);
    float nearRow = step(4.0,n);
    float r = hash21(vec2(n + 1.0, phase));
    float x = (mod(n,4.0) - 1.5) * 0.385 + 0.09 * (r - nearRow);
    float y = -0.15 - nearRow * 0.46 + 0.09 * (r - 0.5);
    float left = smoothstep(front - 0.19, front + 0.19, x);
    float h = 0.085 + (0.52 + r * 0.32) * p_height * left;
    float s = clamp((uv.y - y) / h, 0.0, 1.0);
    float bend = clamp(p_lean + (r - 0.5) * 0.43 + x * 0.14, -0.91 - x, 0.91 - x) * left;
    float mid = x + bend * s * s - 0.075 * sin(s * 3.14);
    float w = (0.19 + 0.09 * sin(s * 3.14)) * (1.0 - s);
    float blade = max(abs(uv.x - mid) - w, max(y - uv.y, uv.y - y - h));
    float fold = smoothstep(-0.02, 0.02, mid - uv.x);
    vec3 leaf = mix(c0, c2, 0.12 * r + 0.78 * fold);
    leaf = mix(c1,leaf,0.58 + 0.42 * s) * (0.76 + 0.24 * fold);
    col = mix(col,leaf,fillw(blade,0.12));
    d = min(d,blade);
  }
  return vec4(inked(col,d * 1.4),fillw(d,0.15) * smoothstep(0.0,0.08,scale));
}`,
});
