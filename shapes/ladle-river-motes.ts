import { defineShape } from '../core/define.ts';

export const riverLadle = defineShape({
  name: 'river-ladle',
  about: 'A long-handled ladle seen from the side, with a deep bowl that catches a pool of light and a sheen band crossing it.',
  params: { gleam: 0, fill: 0.4 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 v = uv;
  // Deep bowl, cut flat at the mouth, centred low on the left.
  vec2 bc = vec2(-0.42, -0.24);
  vec2 br = vec2(0.40, 0.42);
  vec2 b = (v - bc) / br;
  float cup = (length(b) - 1.0) * 0.41;
  float mouth = v.y - 0.035;
  float bowl = max(cup, mouth);
  // The hollow inside the bowl, a smaller cup starting just under the mouth.
  vec2 ib = (v - vec2(-0.42, -0.205)) / vec2(0.325, 0.345);
  float inner = (length(ib) - 1.0) * 0.335;
  float well = max(inner, mouth + 0.025);
  // Long handle from the socket up to the right, with a hanging hole at the end.
  vec2 h0 = vec2(-0.02, 0.02);
  vec2 h1 = vec2(0.84, 0.70);
  vec2 hp = v - h0;
  vec2 hb = h1 - h0;
  float ht = clamp(dot(hp, hb) / dot(hb, hb), 0.0, 1.0);
  float side = dot(hp - hb * ht, normalize(vec2(-hb.y, hb.x)));
  float hr = mix(0.125, 0.08, smoothstep(0.0, 0.34, ht));
  float shaft = length(hp - hb * ht) - hr;
  float knob = length(v - h1) - 0.09;
  float hole = length(v - (h1 + vec2(0.02, 0.016))) - 0.038;
  float grip = max(knob, -hole);
  float handle = min(shaft, grip);
  float d = min(bowl, handle);
  // Wall of the bowl, lit from the upper left and darkening low and right.
  float lit = smoothstep(-0.78, 0.05, -0.48 * v.x + 0.78 * v.y + 0.24);
  vec3 metal = mix(c1 * 0.50, c0, lit);
  metal = mix(metal, c2, 0.38 * fillw(abs(cup + 0.078) - 0.022, 0.2) * smoothstep(-0.48, -0.02, v.y));
  // The hollow of the bowl: darker, with a pool of light the gathered motes throw up.
  vec3 pool = mix(c1 * 0.34, c0, 0.30 + 0.58 * smoothstep(-0.52, -0.06, v.y));
  pool = mix(pool, c2, 0.72 * p_fill * smoothstep(-0.38, -0.06, v.y) * (1.0 - smoothstep(-0.04, 0.06, v.y)));
  vec3 body = mix(metal, pool, fillw(well, 0.2));
  // Bright lip around the opening and along the near edge of the cup.
  float lip = fillw(abs(inner) - 0.024, 0.18);
  body = mix(body, c2, 0.80 * lip * smoothstep(-0.4, -0.02, v.y));
  // Handle: lit upper face, dark underside, a collar where it meets the bowl.
  float across = clamp(side / max(hr, 1e-3), -1.0, 1.0);
  vec3 wood = mix(c1 * 0.44, c0, smoothstep(-0.75, 0.55, across));
  wood = mix(wood, c2, 0.55 * fillw(abs(across - 0.46) - 0.16, 0.16));
  wood = mix(wood, c1 * 0.38, fillw(abs(ht - 0.115) - 0.022, 0.08));
  wood = mix(wood, c2, 0.62 * stroke(hole, 0.012));
  vec3 col = mix(body, wood, fillw(handle, 0.18));
  // A soft sheen band that crosses bowl and handle.
  float band = 0.52 * v.x + 0.85 * v.y - p_gleam;
  float shine = 1.0 - smoothstep(0.03, 0.15, abs(band));
  col = mix(col, c2, 0.55 * shine * fillw(d + 0.05, 0.25));
  return vec4(inked(col, d * 1.5), fillw(d, 0.18));
}`,
});

export const moteCluster = defineShape({
  name: 'river-mote-cluster',
  about: 'A compact cluster of glowing motes: soft beads in light themes, crisp dots in flat ones.',
  params: { spread: 0.76 },
  glsl: `vec4 shape(vec2 uv) {
  float best = 10.0;
  float nearR = 0.16;
  float turn = PLAY * 6.2831853;
  for (int i = 0; i < 7; i++) {
    float fi = float(i);
    float ang = turn + fi * 0.8975979 + (hash21(vec2(fi, 3.1)) - 0.5) * 0.7;
    float rad = (0.14 + 0.62 * hash21(vec2(fi, 7.3))) * p_spread;
    vec2 c = vec2(cos(ang), sin(ang)) * rad;
    float rr = 0.10 + 0.10 * hash21(vec2(fi, 11.7));
    float d = length(uv - c) - rr;
    if (d < best) {
      best = d;
      nearR = rr;
    }
  }
  float body = fillw(best, 0.26);
  float glow = halo(max(best, 0.0), 0.34);
  vec3 col = mix(c2, c0, smoothstep(-nearR, 0.02, best));
  col = mix(col, c1, 0.5 * smoothstep(-0.01, 0.05, best));
  float a = EDGE > 0.2 ? max(body, 0.8 * glow) : body;
  return vec4(col, a);
}`,
});

export const riverHalo = defineShape({
  name: 'river-halo',
  about: 'A soft glow around the bowl in light themes; a crisp star of light in flat ones.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  if (EDGE > 0.2) {
    float x = clamp(1.0 - r, 0.0, 1.0);
    vec3 col = mix(c1, c0, smoothstep(0.1, 0.85, r));
    col = mix(col, c2, 0.42 * (1.0 - smoothstep(0.0, 0.46, r)));
    return vec4(col, pow(x, 1.65));
  }
  float ang = atan(uv.y, uv.x) + PLAY * 0.6;
  float s = abs(fract(ang * 1.1140846) - 0.5) * 2.0;
  float d = r - (0.83 - 0.48 * pow(s, 1.6));
  vec3 col = mix(c1, c0, smoothstep(0.15, 0.85, r));
  col = mix(col, c2, 0.55 * fillw(r - 0.42, 0.25));
  return vec4(col, fillw(d, 0.3));
}`,
});
