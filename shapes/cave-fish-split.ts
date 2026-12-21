import { defineShape } from '../core/define.ts';

export const caveMinnow = defineShape({
  name: 'cave-minnow',
  about: 'A tapered silver fish with a flexing forked tail, dorsal fin and luminous flank.',
  params: { beat: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float flex = max(0.0, 0.28 - x);
  float y = uv.y - p_beat * flex * flex * 0.13;
  float spine = 0.035 - 0.075 * x * x;
  float h = y - spine;
  float body = (length(vec2((x - 0.16) * 0.48, h)) - 0.332) * (0.86 + 0.25 * x);
  body += max(0.0, -x) * 0.125;
  float fork = max(max(0.54 * (x + 0.36) + abs(h) * 0.78 - 0.095,
                       -x - 0.64 - 0.71 * abs(h)), -x - 0.92);
  fork = max(fork, abs(h) - 0.39);
  float fin = max(max(h - 0.45 + 0.72 * (x + 0.19), -h + 0.13), -x - 0.31 + h * 0.29);
  float d = min(body, min(fork, fin));
  vec3 col = mix(c1, c0, smoothstep(-0.22, 0.16, h));
  col = mix(col, c1 * 0.67, fillw(-body, 0.2));
  float stripe = abs(h + 0.045 + 0.04 * x) - 0.051;
  col = mix(col, c2, fillw(max(stripe, x - 0.34), 0.12));
  float gill = abs(length(vec2((x - 0.55) * 1.15, h + 0.01)) - 0.27) - 0.021;
  col = mix(col, c1, fillw(max(gill, x - 0.39), 0.08));
  float eye = length(vec2(x - 0.565, h - 0.064));
  col = mix(col, c2, fillw(eye - 0.099, 0.12));
  col = mix(col, c1 * 0.22, fillw(eye - 0.06, 0.07));
  return vec4(inked(col, d), fillw(d, 0.48));
}`,
});

export const caveOutcrop = defineShape({
  name: 'cave-outcrop',
  about: 'A submerged faceted boulder with fractured seams and a wet upper ledge.',
  params: { glint: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = uv.y;
  float d = max(max(abs(x + 0.11 * y) - 0.81, abs(y - 0.13 * x) - 0.78),
                max(abs(x + 0.78 * y + 0.04) - 0.97, abs(y - 0.83 * x - 0.04) - 0.99) * 0.78);
  d = max(d, 0.135 - length(vec2(x - 0.38, y - 0.85)));
  d = max(d, 0.117 - length(vec2(x + 0.83, y + 0.12)));
  d = min(d, (length(vec2(x - 0.57, 1.26 * (y + 0.51))) - 0.34) * 0.84);
  d += 0.052 * sin(x * 11.0 + y * 6.0) * sin(y * 12.0 - x * 3.0);
  float crown = y - max(0.27 - 0.58 * x, 0.29 + 0.28 * x);
  float cleft = x + 0.16 + 0.33 * y - 0.51 * max(y + 0.14, 0.0);
  float shelf = y + 0.34 - abs(x + 0.24) * 0.47;
  vec3 stone = c0 * (0.57 + 0.21 * step(0.0, cleft) + 0.18 * step(0.0, shelf));
  stone = mix(stone, c1 * 0.48, fillw(max(-shelf, cleft), 0.42));
  stone = mix(stone, mix(c0, c1, 0.43), fillw(-crown, 0.35));
  float seam = max(abs(cleft) - 0.021, abs(y + 0.03) - 0.38);
  stone = mix(stone, c0 * 0.29, fillw(seam, 0.1));
  float edge = max(abs(d + 0.082) - 0.024, 0.43 - y - x * 0.21);
  stone = mix(stone, c2, fillw(edge, 0.1) * (0.54 + 0.36 * p_glint));
  return vec4(inked(stone, d), fillw(d, 0.42));
}`,
});
