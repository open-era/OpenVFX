import { defineShape } from '../core/define.ts';

/** Split end grain, sunlit edge, tarred tide mark and a pair of rope turns. */
export const pierTimber = defineShape({
  name: 'pier-timber',
  about: 'A cut timber piling with a wet foot and rope wound just below the cap.',
  params: { grain: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float y = uv.y;
  float x = uv.x + 0.026 * sin(y * 4.0 + p_grain);
  float fibre = vnoise(vec2(x * 13.0 + p_grain, y * 1.7));
  float rim = 0.69 + 0.042 * fibre;
  float cap = length(vec2(x, (y - 0.82) * 6.7));
  float base = y + 0.88 - 0.07 * x * x;
  float shaft = max(abs(x) - rim, max(y - 0.82, -base) * 3.4);
  float ropeY = y - 0.58 - 0.043 * x * x + 0.018 * x;
  float rope = max(abs(x) - 0.83, abs(abs(ropeY) - 0.047) * 5.8 - 0.25);
  float d = min(min(shaft, cap - rim), rope);
  float lightSide = 0.18 + 0.35 * (0.5 - x) + 0.36 * (fibre - 0.5);
  float grain = smoothstep(0.65, 0.77, fibre) * 0.15;
  vec3 wood = mix(c0, c1, clamp(lightSide - grain, 0.0, 1.0));
  wood *= 0.50 + 0.29 * smoothstep(-0.59, -0.54, y + 0.09 * fibre);
  wood = mix(wood, c2, 0.53 * stroke(x + 0.59 + 0.05 * fibre, 0.052));
  float rings = sin(cap * 25.0 + 0.45 * sin(7.0 * x));
  wood = mix(wood, mix(c1, c2, 0.62 + 0.22 * rings), fillw(cap - rim, 0.15));
  float braid = 0.48 + 0.27 * sin(27.0 * x + 33.0 * y);
  wood = mix(wood, mix(c1, c2, braid), fillw(rope, 0.12));
  return vec4(inked(wood, d), fillw(d, 0.18));
}`,
});

/** The low stratum flows through the gaps. Its ridges travel with the current. */
export const tidalFog = defineShape({
  name: 'tidal-fog',
  about: 'A long bank of thin fog with drifting lobes and gaps of clear air.',
  params: { phase: 0, drift: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float t = p_phase;
  float x = uv.x;
  float a = 7.0 * x - t;
  float b = 14.0 * x - 2.0 * t + 0.8 * sin(a);
  float crest = 0.17 * sin(a) + 0.10 * cos(b);
  vec2 q = vec2(6.0 * x, uv.y * 1.7) + vec2(cos(t), sin(t)) * p_drift;
  float billow = fbm(q + 4.0 * PLAY);
  float h = uv.y - crest - 0.32 * (billow - 0.5);
  float taper = max(0.0, 1.0 - x * x);
  float w = taper * (0.26 + 0.35 * billow + 0.14 * cos(b));
  float d = abs(h) - w;
  float alpha = fillw(d, 0.28) * (1.0 - smoothstep(0.83, 0.99, abs(x)));
  if (EDGE > 0.2) {
    alpha = (1.0 - smoothstep(-w, w + 0.19, abs(h) - 0.38 * w)) * taper * (0.42 + 0.42 * billow);
  }
  vec3 fog = mix(c0, c1, clamp(0.42 + h + 0.46 * (billow - 0.5), 0.0, 1.0));
  return vec4(fog, alpha);
}`,
});

/** A rolling crest fed by a thin tongue crossing the front of the piling. */
export const pilingScroll = defineShape({
  name: 'piling-scroll',
  about: 'A wind-stretched mist tendril rolled into a hollow spiral.',
  params: { phase: 0, width: 1, curl: 1, drift: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float t = p_phase;
  vec2 xy = uv;
  xy.y -= 0.12 * sin(4.3 * xy.x - t) * p_drift;
  vec2 q = vec2((xy.x - 0.30 - 0.072 * sin(t) * p_drift) * 1.28, xy.y - 0.08);
  q.y -= 0.18 * q.x;
  float noise = fbm(vec2(3.6 * xy.x, 2.8 * xy.y) + 0.68 * vec2(cos(t), sin(t)) + PLAY * 5.0);
  float r = length(q);
  float angle = atan(q.x, -q.y + 0.00001);
  if (angle < 0.0) angle += 6.2831853;
  float bend = 0.53 * p_curl;
  float stepR = bend * 0.111;
  float w = 0.157 * p_width * (0.73 + 0.58 * noise + 0.15 * sin(t - angle));
  float outer = abs(r - bend + angle * stepR) - w * (1.0 - 0.107 * angle);
  float inner = abs(r - bend + (angle + 6.2831853) * stepR) - w * max(0.0, 0.328 - 0.111 * angle);
  float roll = min(outer, max(inner, (angle - 2.9) * 0.04));
  float tail = smoothstep(-0.98, -0.08, xy.x);
  float trail = abs(q.y + bend - 0.45 * q.x * q.x - 0.07 * sin(8.0 * q.x - t) * tail * q.x) - w * tail;
  float d = min(roll, max(trail, q.x));
  float a = fillw(d, 0.18);
  if (EDGE > 0.2) {
    a = (1.0 - smoothstep(-w, 0.14 + w * 0.52, d)) * (0.48 + 0.62 * noise);
  }
  a *= smoothstep(-0.99, -0.67, xy.x) * (1.0 - smoothstep(0.83, 1.0, abs(uv.y)));
  vec3 mist = mix(c0, c1, smoothstep(-0.14, 0.16, xy.y + noise - 0.42));
  mist = mix(mist, c2, 0.68 * smoothstep(-0.03, 0.15, -d));
  return vec4(mist, a);
}`,
});
