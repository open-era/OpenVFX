import { defineShape } from '../core/define.ts';

// Each patch has its own scalloped edge, pools of shadow between cells and a few wet glints.
export const foamRaft = defineShape({
  name: 'foam-raft',
  about: 'A cluster of wet, close-packed foam cells settling on the ground.',
  params: { swell: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float edge = length(uv) - 0.52;
  float relief = 0.0;
  float shine = 0.0;
  for (int i = 0; i < 8; ++i) {
    float k = float(i);
    float a = k * 0.897598 + SEED * 6.28 + 0.14 * sin(2.4 * k + 15.0 * SEED);
    float r = (0.276 + 0.082 * sin(4.2 * k + SEED * 16.0)) * p_swell;
    vec2 center = vec2(cos(a), sin(a)) * (0.49 + 0.075 * sin(3.0 * a + U * 4.0));
    if (i == 7) { center = vec2(-0.1, 0.07); r = 0.37 * p_swell; }
    vec2 q = (uv - center) / r;
    float d = length(q);
    edge = min(edge, (d - 1.0) * r);
    relief = max(relief, 1.0 - smoothstep(0.38, 1.03, length(q - vec2(-0.09, 0.16))));
    shine = max(shine, fillw((length(q - vec2(-0.33, 0.4)) - 0.18) * r, 0.08));
  }
  float shade = 0.28 + 0.36 * smoothstep(-0.21, 0.0, edge) + 0.17 * (1.0 - uv.y);
  vec3 shadow = mix(c1, c2, smoothstep(-0.43, 0.34, uv.y + 0.14 * sin(9.0 * uv.x)));
  vec3 body = mix(c0, shadow, shade * (1.0 - 0.82 * relief));
  body = mix(body, c0, shine);
  return vec4(inked(body, edge), fillw(edge, 0.21));
}`,
});

// A low, curling tongue of flame with a broad foot and room for the tip to bend.
export const bankedFlame = defineShape({
  name: 'banked-flame',
  about: 'Flame curling away from the edge of a foam blanket.',
  params: { speed: 1, sway: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float t = 5.0 * T * p_speed + 6.28 * SEED;
  float h = clamp((uv.y + 0.78) / 1.53, 0.0, 1.0);
  float bend = p_sway * h * (0.24 * sin(7.0 * h - t) + 0.12 * sin(t * 1.4 + 4.0 * h) + U * 0.18);
  float x = uv.x - bend;
  float noise = vnoise(vec2(6.0 * x + SEED * 12.0, 4.0 * h - t)) - 0.5;
  float broad = 0.55 * pow(1.0 - h, 0.75) * smoothstep(0.0, 0.23, h);
  float side = abs(x) - broad - (0.09 + 0.22 * h) * noise;
  float foot = length(vec2(uv.x, (uv.y + 0.43) * 1.15)) - 0.41;
  float tip = uv.y - 0.72 - 0.08 * sin(t) - 0.16 * noise + abs(x) * 0.34;
  float d = min(foot, max(max(side, tip), -uv.y - 0.56));
  float heat = -d - 0.19 * h + 0.08 * noise;
  vec3 tint = mix(c2, c1, smoothstep(-0.11, 0.065, heat));
  tint = mix(tint, c0, smoothstep(0.105, 0.23, heat));
  return vec4(inked(tint, d), fillw(d, 0.39));
}`,
});
