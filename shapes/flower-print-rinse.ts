import { defineShape } from '../core/define.ts';

// Each print samples the same front in ground coordinates. Positive depth is wet.
const front = `float wetDepth(vec2 q) {
  float y = q.y + PLAY * 3.0;
  float ripple = 0.086 * sin(8.0*y + 3.1*p_front) + 0.039 * sin(17.0*y - 4.0*p_front);
  return p_front - q.x + p_bend * ripple - 0.23*q.y*q.y;
}`;

export const rinseStamp = defineShape({
  name: 'rinse-stamp',
  about: 'A block-printed blossom with a cut vein, stippled heart and soluble pigment.',
  params: { x: 0, y: 0, radius: 0.4, petals: 5, turn: 0, front: -1, bend: 1, bleed: 0.3 },
  glsl: `${front}
vec4 shape(vec2 uv) {
  vec2 local = uv * 1.32;
  vec2 q = vec2(p_x, p_y) + p_radius * local;
  float wet = wetDepth(q);
  float fibre = vnoise(vec2(q.x * 8.0, q.y * 51.0) + PLAY * 12.0);
  float run = max(0.0, wet + 0.035 * (fibre - 0.5));
  vec2 z = local;
  float pull = run * (0.32 + 1.25 * fibre) / p_radius;
  z.x -= 0.32 * (1.0 - exp(-pull/0.32));
  z.y += 0.16 * (1.0 - exp(-1.5 * run / p_radius)) * sin(34.0*q.y + 9.0*wet);
  float a = atan(z.y, z.x + 0.00001) + p_turn;
  float sector = 6.2831853 / p_petals;
  float t = mod(a + 0.5*sector, sector) - 0.5*sector;
  float r = length(z);
  vec2 v = r * vec2(cos(t), sin(t));
  float w = 0.52 * sin(0.5*sector);
  float grain = vnoise(z*32.0 + SEED * 7.0) - 0.5;
  float d = (length(vec2((v.x - 0.49)/0.385, v.y / w)) - 1.0) * w;
  d += 0.021*grain + 0.05 * smoothstep(0.66, 0.88, v.x) * exp(-abs(v.y)*28.0);
  float cut = length(vec2((v.x-0.45)*0.24, v.y + 0.014*sin(7.0*v.x))) - 0.032;
  float heart = r - 0.184 + 0.012*cos(a*p_petals*2.0);
  d = min(heart, max(max(d, 0.22-r), -cut));
  float erosion = run / p_bleed;
  d = max(d, (erosion - 0.17 - 0.86*fibre - 0.21*grain)*0.31);
  vec3 pigment = mix(c1, c0, smoothstep(0.24, 0.59, r + 0.13*grain));
  pigment = mix(pigment, c2, 0.83*smoothstep(0.68, 0.81, v.x - 0.09*grain));
  if (r < 0.21) pigment = mix(c2, c1, 1.0 - smoothstep(0.042,0.062,r));
  pigment = mix(pigment, c1, 0.52*smoothstep(-0.045, -0.01, d));
  return vec4(inked(pigment, d*2.4), fillw(d, 0.28));
}`,
});

export const rinseCrest = defineShape({
  name: 'rinse-crest',
  about: 'A scalloped sheet of water with a broken glint and a second low ripple.',
  params: { front: -1, bend: 1, width: 0.08 },
  glsl: `${front}
vec4 shape(vec2 uv) {
  float wet = wetDepth(uv);
  float envelope = smoothstep(0.0, 0.29, 0.91-length(uv));
  float lip = p_width * envelope;
  float pool = 0.5 + 0.5*sin(18.0*uv.y - 5.0*p_front + PLAY*14.0);
  float line = abs(wet - 0.32*lip) - lip*(0.48 + 0.49*pool);
  float echo = abs(wet - 2.18*lip - 0.026*sin(12.0*uv.y + PLAY*8.0)) - lip*(0.39 - 0.42*pool);
  float lane = (uv.y + PLAY) * 5.7;
  float jitter = hash21(vec2(floor(lane),PLAY));
  float offset = 0.31 * (hash21(vec2(PLAY, floor(lane))) - 0.5);
  vec2 bubble = vec2(wet - p_width*(1.65 + 3.9*jitter), (fract(lane)-0.5+offset)/5.7);
  float foam = envelope * (1.0 - smoothstep(0.93, 1.29, p_front));
  float bead = abs(length(bubble) - (0.009 + 0.029*jitter)*foam) - 0.011*foam + 0.035*(1.0-foam);
  float d = max(min(min(line, echo), bead), length(uv)-0.895);
  vec3 colour = mix(c1, c0, smoothstep(-0.4,0.73,wet/p_width));
  colour = mix(colour, c2, 1.0-smoothstep(0.04,0.26,abs(wet/p_width + 0.07)));
  if (bead < min(line,echo)) colour = mix(c0, c2, smoothstep(-0.012,0.03,bubble.y));
  return vec4(inked(colour, d*4.0), fillw(d,0.085)*smoothstep(0.0,0.14,envelope));
}`,
});
