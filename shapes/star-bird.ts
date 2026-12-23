import { defineShape } from '../core/define.ts';

// A point star glows, flares and unfurls into a bird seen from above.
// `m` runs 0 (star) to 1 (bird); `wing` opens the wings; `flap` strokes them.
export const starBird = defineShape({
  name: 'star-bird',
  about: 'An eight-pointed star that flares and unfolds into a bird with beating wings.',
  params: { m: 0, wing: 0, flap: 0 },
  glsl: `float capsule(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 0.0001), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}
vec4 over(vec4 top, vec4 bot) {
  float a = top.a + bot.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + bot.rgb * bot.a * (1.0 - top.a)) / max(a, 0.0001);
  return vec4(c, a);
}
float harder(float a, float b, float x, float s) {
  return mix(step((a + b) * 0.5, x), smoothstep(a, b, x), s);
}
vec4 shape(vec2 uv) {
  vec2 q = uv * 1.12;
  float m = p_m;
  float flap = p_flap;
  float w = p_wing;
  float soft = step(0.2, EDGE);
  // Star: four long shafts and four short diagonal ones around a hot centre.
  float r = length(q);
  float a = atan(q.y, q.x);
  float lobes = abs(cos(2.0 * a));
  float cross2 = abs(sin(2.0 * a));
  float reach = 0.13 + 0.50 * pow(lobes, 9.0) + 0.24 * pow(cross2, 12.0);
  float dStar = r - reach;
  vec3 starCol = mix(c1, c0, (1.0 - smoothstep(0.10, 0.30, r)));
  starCol = mix(starCol, c2, (1.0 - smoothstep(0.0, 0.18, r)));
  float starOn = 1.0 - harder(0.14, 0.56, m, soft);
  vec4 star = vec4(inked(starCol, dStar * 1.15), fillw(dStar, 0.28) * starOn);

  // Bird: seen from above, flying toward +x; wings sweep back and beat with flap.
  float sweep = 0.32 + 0.68 * w;
  float sp = 0.52 + 0.48 * w;
  float dBody = capsule(q, vec2(-0.32 * sp, 0.0), vec2(0.26 * sp, 0.04), 0.072, 0.108);
  float dHead = length(q - vec2(0.31 * sp, 0.08 * sp)) - 0.096 * (0.55 + 0.45 * w);
  float dBeak = capsule(q, vec2(0.37 * sp, 0.06), vec2(0.58 * sp, 0.018), 0.052, 0.004);
  float dTrunk = min(dBody, min(dHead, dBeak));
  float dTail = min(
    capsule(q, vec2(-0.26 * sp, 0.0), vec2(-0.60 * sp, 0.13 + 0.02 * flap), 0.062, 0.024),
    capsule(q, vec2(-0.26 * sp, 0.0), vec2(-0.58 * sp, -0.13 + 0.02 * flap), 0.062, 0.024));
  float shX = 0.09 * sp;
  float elX = -0.02 - 0.06 * flap;
  float elY = (0.32 + 0.07 * flap) * sweep;
  float tpX = -0.46 + 0.10 * flap;
  float tpY = (0.64 + 0.20 * flap) * sweep;
  float dUp = min(capsule(q, vec2(shX, 0.03), vec2(elX, elY), 0.122, 0.096),
                  capsule(q, vec2(elX, elY), vec2(tpX, tpY), 0.096, 0.030));
  float dLo = min(capsule(q, vec2(shX, -0.02), vec2(elX - 0.02, -elY), 0.116, 0.092),
                  capsule(q, vec2(elX - 0.02, -elY), vec2(tpX - 0.02, -tpY), 0.092, 0.030));
  float dBird = min(min(dTrunk, dTail), min(dUp, dLo));

  // Region colours: body primary, tail and upper wing secondary, lower wing accent.
  vec3 birdCol = c0;
  birdCol = mix(birdCol, c1, (1.0 - smoothstep(-0.30, -0.08, q.x)) * 0.95);
  float upMask = (1.0 - smoothstep(-0.012, 0.012, dUp - min(dTrunk, min(dTail, dLo))));
  float loMask = (1.0 - smoothstep(-0.012, 0.012, dLo - min(dTrunk, min(dTail, dUp))));
  birdCol = mix(birdCol, c1, upMask);
  birdCol = mix(birdCol, c2, loMask);
  birdCol = mix(birdCol, c0, (1.0 - smoothstep(-0.010, 0.010, dHead - dTrunk)) * 0.8);
  float birdOn = harder(0.24, 0.68, m, soft);
  vec4 bird = vec4(inked(birdCol, dBird * 1.3), fillw(dBird, 0.22) * birdOn);

  float fl = exp(-pow(abs((m - 0.42) / 0.15), 2.0));
  float glowStar = halo(max(dStar, 0.0), 0.28) * (1.0 - harder(0.10, 0.55, m, soft));
  float glowBird = halo(max(dBird, 0.0), 0.08) * harder(0.30, 0.75, m, soft) * 0.42;
  float flash = halo(r - 0.01, 0.84) * fl;
  vec3 glowCol = mix(c2, c0, flash * 0.65);
  vec4 res = vec4(glowCol, clamp(glowStar * 0.6 + glowBird + flash * 0.95, 0.0, 1.0) * soft);
  float burstR = 0.13 + 0.52 * fl;
  vec4 burst = vec4(mix(c2, c0, 0.55), fillw(r - burstR, 0.30) * (1.0 - soft) * harder(0.25, 0.32, fl, soft));
  res = over(burst, res);
  res = over(star, res);
  res = over(bird, res);
  return res;
}`,
});
