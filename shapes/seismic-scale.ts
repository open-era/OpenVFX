import { defineShape } from '../core/define.ts';

export const seismicScale = defineShape({
  name: 'seismic-scale',
  about: 'Open corners, amplitude divisions and time ticks on a seismograph strip.',
  params: { divisions: 12 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 a = abs(uv);
  vec2 d = a - vec2(0.945, 0.9);
  float corners = min(max(abs(d.x) - 0.012, abs(d.y + 0.105) - 0.13), max(abs(d.y) - 0.025, abs(d.x + 0.05) - 0.062));
  float x = abs(fract((uv.x / 1.8 + 0.5) * p_divisions + 0.5) - 0.5) * 1.8 / p_divisions;
  float y = abs(fract(uv.y / 0.39 + 0.5) - 0.5) * 0.39;
  float grid = max(max(a.x - 0.91, a.y - 0.8), max(x - 0.009, y - 0.021));
  float ticks = max(max(x - 0.006, abs(a.y - 0.87) - 0.052), a.x - 0.915);
  float axis = max(max(a.y - 0.012, a.x - 0.92), x - 0.026);
  float scale = min(axis, min(ticks, grid));
  return vec4(mix(c0, c1, fillw(corners, 0.025)), max(fillw(corners, 0.025), fillw(scale, 0.016)));
}`,
});
