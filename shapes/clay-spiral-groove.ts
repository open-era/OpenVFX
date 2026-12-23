import { defineShape } from '../core/index.ts';

// Shared clay lighting: a soft key from the upper left, mottled warm body, a raised highlight band and fine pores.
// The height gradient (in uv units) tilts the normal so a pressed wall catches light on one side and shades on the other.
const clayLight = `
float clayMottle(vec2 q, float salt) {
  return vnoise(q * 5.2 + vec2(salt * 9.0, PLAY * 11.0)) - 0.5;
}
float clayPits(vec2 q, float salt) {
  vec2 cell = q * vec2(23.0, 28.0) + salt * 12.0 + PLAY * 4.0;
  vec2 pore = fract(cell) - 0.5;
  return fillw(length(pore) - 0.16, 0.12) * step(0.82, hash21(floor(cell)));
}
vec3 clayBody(vec2 q, float gx, float gy, float depthK, float grainK, float salt) {
  vec3 n = normalize(vec3(-gx, -gy, 1.0));
  float key = dot(n, normalize(vec3(-0.46, 0.64, 0.61)));
  float coarse = PIXEL > 0.0 ? 0.45 : 1.0;
  float mott = clayMottle(q, salt) * coarse;
  float shade = clamp(0.53 + 0.22 * q.y - 0.16 * q.x + (key - 0.61) * 1.85 * depthK + 0.12 * mott, 0.0, 1.0);
  vec3 base = mix(c1 * 0.58, mix(c0, c2, 0.06 + 0.1 * mott), smoothstep(0.08, 0.6, shade));
  float gleam = smoothstep(0.56, 1.0, shade);
  base = mix(base, mix(c0, c2, 0.46), gleam * 0.78);
  base *= 1.0 + 0.1 * gleam;
  float fine = vnoise(q * 74.0 + PLAY * 8.0 + salt * 6.0) - 0.5;
  float pits = PIXEL > 0.0 ? 0.0 : clayPits(q, salt);
  base *= 1.0 + grainK * coarse * (0.2 * fine - 0.38 * pits + 0.08 * mott);
  return base;
}
`;

// The clay pat: a round slab seen from above, its rolled rim catching light and a thick darker wall showing at the foot.
export const claySpiralPad = defineShape({
  name: 'clay-spiral-pad',
  about: 'A round pat of soft clay seen from above with a rolled rim, a shaded side wall and fine pores.',
  params: { thick: 0.085, grain: 1, salt: 0 },
  glsl: clayLight + `
vec4 shape(vec2 uv) {
  vec2 q = uv + vec2(0.0, 0.02);
  q.x -= 0.06 * q.y;
  float rimWobble = 0.018 * (vnoise(vec2(atan(q.y, q.x) * 1.7 + p_salt * 8.0, p_salt * 3.0)) - 0.5);
  float rimR = 0.86 + rimWobble;
  float top = length(q * vec2(1.0, 0.985)) - rimR;
  float wall = length((q + vec2(0.0, p_thick)) * vec2(1.0, 0.985)) - rimR;
  float d = min(top, wall);
  float lit = clamp(0.5 + 0.24 * q.y - 0.16 * q.x, 0.0, 1.0);
  vec3 face = clayBody(q, 0.0, 0.0, 0.0, p_grain, p_salt);
  float roll = smoothstep(-0.13, 0.0, top);
  vec3 rim = mix(c1 * 0.54, c2, 0.14 + 0.86 * lit);
  vec3 topCol = mix(face, rim, roll * 0.8);
  float down = clamp(-wall / max(p_thick * 0.96, 0.001), 0.0, 1.0);
  vec3 wallCol = c1 * mix(0.88, 0.4, down) * (0.68 + 0.32 * lit);
  vec3 col = mix(topCol, wallCol, smoothstep(-0.008, 0.006, top));
  return vec4(inked(col, d), fillw(d, 0.22));
}`,
});

// The spiral channel pressed into the pat and the ridge of clay squeezed up along both lips.
export const claySpiralGroove = defineShape({
  name: 'clay-spiral-groove',
  about: 'A pressed spiral channel winding from the centre of a clay pat, shadowed inside and ringed by a squeezed-up ridge.',
  params: { turns: 2.1, width: 0.105, depth: 0.85, lip: 0.72, progress: 1, settle: 0, wobble: 0.5, grain: 1, salt: 0 },
  glsl: clayLight + `
float grooveRadius(float th) {
  float s = clamp(th / (6.28318530718 * p_turns), 0.0, 1.0);
  float r = mix(0.085, 0.72, s);
  r += p_wobble * 0.012 * (0.55 * sin(th * 2.0 + p_salt * 5.0) + 0.45 * sin(th * 5.0 - p_salt * 2.2));
  return r;
}
float spiralDist(vec2 q) {
  float th0 = atan(q.y, q.x);
  th0 = th0 < 0.0 ? th0 + 6.28318530718 : th0;
  float rp = length(q);
  float maxTh = 6.28318530718 * p_turns * clamp(p_progress, 0.0, 1.0);
  float halfW = max(p_width * 0.5, 0.002);
  float dr = 0.635 / (6.28318530718 * max(p_turns, 0.1));
  float d = 10.0;
  for (int k = 0; k < 4; k++) {
    float th = th0 + 6.28318530718 * float(k);
    if (th <= maxTh) {
      float rk = grooveRadius(th);
      float L = sqrt(dr * dr + rk * rk);
      d = min(d, abs(rp - rk) * rk / max(L, 0.0001) - halfW);
    }
  }
  float rEnd = grooveRadius(maxTh);
  vec2 endP = vec2(cos(maxTh), sin(maxTh)) * rEnd;
  d = min(d, length(q - endP) - halfW);
  d = min(d, length(q - vec2(grooveRadius(0.0), 0.0)) - halfW);
  return d;
}
float grooveHeight(vec2 q) {
  float d = spiralDist(q);
  float halfW = max(p_width * 0.5, 0.002);
  float lipW = halfW * (0.55 + 0.85 * p_lip);
  float relax = 1.0 - 0.46 * clamp(p_settle, 0.0, 1.0);
  float u = clamp(-d / halfW, 0.0, 1.0);
  float valley = u * u * (3.0 - 2.0 * u);
  float h = -p_depth * halfW * 1.05 * valley;
  h += 0.0016 * valley * sin(d * 150.0 + clayMottle(q, p_salt) * 4.0);
  float s = clamp(d / lipW, 0.0, 1.0);
  float ridge = 4.0 * s * (1.0 - s) * step(0.0, d);
  h += p_lip * halfW * 0.72 * relax * ridge;
  return h;
}
vec4 shape(vec2 uv) {
  vec2 q = uv + vec2(0.0, 0.02);
  q.x -= 0.06 * q.y;
  float halfW = max(p_width * 0.5, 0.002);
  float lipW = halfW * (0.55 + 0.85 * p_lip);
  float d = spiralDist(q);
  float outer = d - lipW;
  float e = 0.0055;
  float h0 = grooveHeight(q);
  float hx = (grooveHeight(q + vec2(e, 0.0)) - h0) / e;
  float hy = (grooveHeight(q + vec2(0.0, e)) - h0) / e;
  vec3 col = clayBody(q, hx, hy, p_depth, p_grain, p_salt);
  float valley = clamp(-d / halfW, 0.0, 1.0);
  col = mix(col, c1 * 0.42, 0.3 * valley * valley);
  float s = clamp(d / lipW, 0.0, 1.0);
  float ridge = 4.0 * s * (1.0 - s) * step(0.0, d);
  float relax = 1.0 - 0.46 * clamp(p_settle, 0.0, 1.0);
  col = mix(col, mix(c0, c2, 0.6), 0.34 * ridge * p_lip * relax);
  float cover = fillw(outer, 0.1) * smoothstep(0.0, 0.014, p_progress);
  return vec4(col, cover);
}`,
});

// The hand tool: a polished round knob with a turned wooden grip, pressing the groove at its head.
export const clayBurnisher = defineShape({
  name: 'clay-burnisher',
  about: 'A rounded polished knob with a turned wooden grip seen from above, casting a soft contact shadow.',
  params: { press: 1, angle: 0.85, salt: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 dir = vec2(cos(p_angle), sin(p_angle));
  vec2 side = vec2(-dir.y, dir.x);
  vec2 lamp = normalize(vec2(-0.52, 0.66));
  float along = dot(uv, dir);
  float across = dot(uv, side);
  float lampAcross = dot(lamp, side);
  vec2 sh = uv - vec2(0.14, -0.12);
  float shA = fillw(length(sh * vec2(0.94, 1.18)) - 0.5, 0.22);
  float a = clamp(along, 0.14, 0.95);
  float hw = mix(0.185, 0.115, clamp((along - 0.14) / 0.81, 0.0, 1.0));
  hw *= 0.93 + 0.09 * sin((a - 0.14) * 32.0 + p_salt * 6.0);
  float handleD = length(vec2(across, max(max(0.14 - along, along - 0.96), 0.0))) - hw;
  float rBall = 0.47;
  float ballD = length(uv) - rBall;
  float bodyD = min(ballD, handleD);
  float bodyA = fillw(bodyD, 0.12);
  float t = clamp((along - 0.14) / 0.81, 0.0, 1.0);
  float grain = vnoise(vec2(across * 26.0 + p_salt * 4.0, along * 3.2)) - 0.5;
  float rings = 0.5 + 0.5 * sin((along - 0.14) * 34.0 + p_salt * 5.0);
  float acrossN = across / max(hw, 0.001);
  float shade = clamp(0.58 - 0.36 * acrossN * lampAcross + 0.2 * sqrt(max(0.0, 1.0 - acrossN * acrossN)), 0.0, 1.0);
  vec3 wood = mix(c1 * 0.5, c0, clamp(shade * (0.86 + 0.3 * grain) + 0.1 * rings * (1.0 - t), 0.0, 1.0));
  wood = mix(wood, c1 * 0.42, 0.35 * smoothstep(0.9, 1.0, t));
  float rr = length(uv) / rBall;
  float dome = sqrt(max(0.0, 1.0 - rr * rr));
  vec3 knob = mix(c1 * 0.55, c0, clamp(0.28 + 0.62 * dome, 0.0, 1.0));
  knob = mix(knob, c2, 0.85 * (1.0 - smoothstep(0.03, 0.36, length(uv - vec2(-0.13, 0.15)))));
  knob = mix(knob, c1 * 0.45, 0.35 * smoothstep(0.86, 1.0, rr));
  vec3 body = mix(wood, knob, (1.0 - smoothstep(-0.012, 0.012, ballD)));
  body = inked(body, bodyD);
  vec3 col = mix(c1 * 0.46, body, smoothstep(0.0, 1.0, bodyA));
  float alpha = max(bodyA, shA * (0.55 + 0.35 * p_press));
  return vec4(col, alpha);
}`,
});
