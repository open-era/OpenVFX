// Wet ground under a garden hose spray: a dark puddle with ripple rings and golden sunlit pools lying in it.
import { defineShape } from '../core/define.ts';

export const sprayPool = defineShape({
  name: 'hose-spray-pool',
  about: 'A wet puddle on the ground, with expanding ripple rings and golden pools of sunlight lying in it.',
  params: { lanes: 4, spread: 0.86, ripple: 1, calm: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(0.96, 1.22);
  float ang = atan(q.y, q.x);
  float wobble = 0.05 * sin(3.0 * ang + PLAY * 6.2831853 + 0.4) + 0.028 * sin(5.0 * ang + 1.9);
  float r = length(q);
  float edge = 0.86 + wobble;
  float d = r - edge;
  float cover = fill(d);
  float inside = 1.0 - smoothstep(0.0, 0.05, d);

  // Water body: c1 in the deep middle lightening to c0 near the shallow rim, inked on its edge in flat themes.
  vec3 water = mix(c1, c0, smoothstep(0.05, 0.9, r));
  vec3 col = inked(water, d);

  // Golden pools of sunlight lying across the wet floor where the shafts come down.
  float gold = 0.0;
  float lanes = clamp(floor(p_lanes + 0.5), 1.0, 4.0);
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    float on = step(fi, lanes - 0.5);
    float lane = (fi + 0.5) / lanes - 0.5;
    float cx = lane * 1.05 * p_spread + 0.08 * sin(fi * 1.9 + PLAY * 6.2831853);
    float cy = 0.1 * sin(fi * 2.7 + 1.3 + PLAY * 5.0);
    float sx = 0.2 + 0.04 * sin(fi * 1.7 + 0.7);
    float sy = 0.58 + 0.1 * sin(fi * 2.3 + 1.1);
    float shimmer = 0.82 + 0.18 * sin(6.2831853 * (U * 2.0 + fi * 0.25) + q.y * 3.0);
    float ld = length((uv - vec2(cx, cy)) * vec2(1.0 / sx, 1.0 / sy)) - 1.0;
    float soft = max(fillw(ld, 0.85), EDGE * 0.5 * halo(max(ld, 0.0), 0.55));
    gold += on * soft * shimmer;
  }
  gold = clamp(gold, 0.0, 1.0) * inside;

  // Expanding ripple rings near the middle of the puddle, clipped inside the puddle edge.
  float rings = 0.0;
  for (int i = 0; i < 2; i++) {
    float fi = float(i);
    float age = fract(U * 2.0 + fi * 0.5 + PLAY * 0.17);
    float rad = 0.2 + 0.62 * age;
    float w = 0.028 * (1.0 - age) + 0.005;
    float rd = abs(r - rad) - w;
    rings += (1.0 - age) * fillw(rd * 3.0, 0.14) * step(r, edge - 0.04);
  }
  rings = clamp(rings, 0.0, 1.0) * p_ripple * (1.0 - 0.7 * step(0.5, p_calm));

  col = mix(col, c2, gold * 0.8);
  col = mix(col, mix(c2, c0, 0.35), rings * 0.7);
  float solidTheme = step(EDGE, 0.201);
  float alpha = max(cover * mix(0.86, 1.0, solidTheme), gold * 0.5);
  return vec4(col, alpha);
}`,
});
