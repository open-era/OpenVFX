import { defineShape } from '../core/define.ts';

export const sandPatch = defineShape({
  name: 'pebble-sand-patch',
  about: 'A spread of grained sand with wind ripples and a pressed ring under sinking pebbles.',
  params: { ring: 0.68, stone: 0.13, swell: 0, salt: 1 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  vec2 dir = uv / max(r, 0.0001);
  float drift = p_salt * 1.7;
  float edgeA = vnoise(dir * 2.6 + drift);
  float edgeB = vnoise(uv * 5.0 - drift);
  float rim = 0.82 + 0.11 * (edgeA - 0.5) + 0.05 * (edgeB - 0.5);
  float d = r - rim;
  float g1 = fbm(uv * 4.6 + drift * 0.7);
  float g2 = vnoise(uv * 19.0 - drift);
  float g3 = vnoise(uv * 42.0 + drift);
  float wave = sin(r * 34.0 - 5.0 * g1 + p_salt * 2.0 + 1.7);
  float ripple = smoothstep(0.35, 0.95, wave) * smoothstep(0.1, 0.32, r) * (0.35 + 0.65 * g1);
  float rr = r - p_ring;
  float groove = exp(-(rr * rr) / max(p_stone * p_stone * 1.2, 0.0008));
  float lipR = rr - p_stone * (1.05 + 0.25 * p_swell);
  float lip = exp(-(lipR * lipR) / max(p_stone * p_stone * 0.55, 0.0004)) * p_swell;
  vec3 sand = mix(c0, c1, 0.16 + 0.22 * g1 + 0.22 * g2);
  sand *= 0.76 + 0.14 * g3;
  sand = mix(sand, c1, 0.42 * ripple);
  sand = mix(sand, c2, 0.42 * ripple * (0.4 + 0.6 * g2));
  sand *= 1.0 - 0.22 * groove * (0.45 + 0.55 * p_swell);
  sand = mix(sand, mix(c1, c2, 0.45), 0.68 * lip);
  sand *= 0.86 + 0.14 * (1.0 - smoothstep(rim - 0.3, rim, r));
  vec2 gf = uv * 16.0 + drift;
  float fk = hash21(floor(gf));
  float fd = length(fract(gf) - 0.5) - (0.16 + 0.14 * fk);
  vec3 fleck = mix(c0 * 0.55, c2, step(0.5, fk));
  sand = mix(sand, fleck, fillw(fd / 16.0, 0.045) * 0.75);
  return vec4(inked(sand, d), fill(d));
}`,
});

export const pebbleRing = defineShape({
  name: 'pebble-ring',
  about: 'A circle of individual weathered pebbles that press one by one into the sand and leave a low collar of displaced grains.',
  params: {
    ring: 0.68, stone: 0.18, count: 11, parity: 0, angle: 0, salt: 1,
    waveStart: 0.42, wave: 0.85, sinkDur: 0.82, settle: 0.7, facet: 0.55,
  },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  vec4 acc = vec4(0.0);
  float turn = 6.2831853;
  for (int j = 0; j < 8; ++j) {
    float k = float(2 * j) + p_parity;
    if (k < p_count - 0.5) {
      float h1 = hash21(vec2(k + 0.7, p_salt + 1.3));
      float h2 = hash21(vec2(k + 2.1, p_salt + 5.7));
      float h3 = hash21(vec2(k + 4.4, p_salt + 9.2));
      float h4 = hash21(vec2(k + 7.9, p_salt + 3.1));
      float h5 = hash21(vec2(k + 11.3, p_salt + 6.8));
      float h6 = hash21(vec2(k + 13.7, p_salt + 12.4));
      float h7 = hash21(vec2(k + 5.3, p_salt + 2.2));
      float bearing = p_angle + turn * (k + 0.3 * (h1 - 0.5)) / max(p_count, 1.0);
      float rd = p_ring * (1.0 + 0.05 * (h2 - 0.5));
      vec2 center = vec2(cos(bearing), sin(bearing)) * rd;
      float var = 0.85 + 0.3 * h3;
      float sc = p_stone * var;
      vec2 q = (uv - center) / max(sc, 0.0001);
      float order = k / max(p_count - 1.0, 1.0);
      float raw = clamp((T - p_waveStart - p_wave * order) / max(p_sinkDur, 0.05), 0.0, 1.0);
      float e = 1.0 - pow(1.0 - raw, 2.6);
      float shift = 0.5 * p_settle * e;
      float tilt = (h4 - 0.5) * 0.9;
      vec2 qr = rot2(tilt) * q;
      vec2 qs = vec2(qr.x, qr.y + shift);
      float ang = atan(qs.y, qs.x);
      float lump = 0.06 * sin(2.0 * ang + h5 * 6.3) + 0.06 * (vnoise(qs * 2.3 + h6 * 11.0) - 0.5);
      float dRound = length(qs * vec2(0.95, 1.03)) - (0.86 + lump);
      float oct = max(max(abs(qs.x), abs(qs.y)), (abs(qs.x) + abs(qs.y)) * 0.7071) - (0.64 + 0.08 * h5 + 0.6 * lump);
      float dPeb = mix(dRound, oct, p_facet);
      float lineEnd = -0.55 + 0.62 * p_settle;
      float line = mix(-1.25, lineEnd, e);
      float lwave = 0.06 * (vnoise(q * 2.3 + h6 * 7.0 + p_salt) - 0.5);
      float ly = q.y - line - lwave;
      float colR = 1.02 + 0.22 * e * (0.35 + 0.65 * p_settle) + 0.07 * (vnoise(q * 2.8 + h5 * 13.0 + p_salt) - 0.5);
      float oval = length(q * vec2(0.95, 1.0)) - colR;
      float moundD = max(ly, oval);
      float light = dot(qr, vec2(-0.55, 0.68)) + 0.45 * (vnoise(qr * 3.1 + h6 * 5.0) - 0.5);
      float lit = smoothstep(-0.55, 0.75, light);
      vec3 body = mix(c1 * 0.8, c0, 0.38 + 0.56 * lit);
      body = mix(body, c2, (0.04 + 0.12 * h2) * (0.35 + 0.65 * lit));
      body *= 0.84 + 0.24 * h5;
      body = mix(body, mix(c2, c0, 0.2), 0.72 * smoothstep(0.68, 0.95, h7));
      body = mix(body, c2, smoothstep(0.45, 0.95, lit) * (0.18 + 0.22 * h4));
      body = mix(body, c1 * 0.5, smoothstep(-0.26, -0.02, dPeb) * 0.6);
      body = mix(body, c1 * 0.55, (1.0 - smoothstep(-0.95, -0.45, qs.y)) * 0.7);
      float chip = dot(qr, vec2(-0.62, 0.78)) - (0.18 + 0.2 * h5);
      float chipM = fillw(chip, 0.35) * smoothstep(0.2, 0.5, h4 + 0.3 * p_facet);
      body = mix(body, mix(c0, c2, 0.35), chipM * 0.45);
      vec2 gg = qr * 12.0 + h1 * 9.0;
      float fk = hash21(floor(gg));
      float gd = length(fract(gg) - 0.5) - (0.16 + 0.14 * fk);
      body = mix(body, mix(c1 * 0.6, c2, step(0.72, fk)), fillw(gd / 12.0, 0.045) * 0.35);
      body = inked(body, dPeb);
      float aPeb = fillw(dPeb, 0.5);
      float shD = length((q + vec2(0.03, -0.06)) * vec2(1.04, 0.94)) - 1.05;
      float aSh = fillw(shD, 0.35) * (1.0 - 0.7 * e) * 0.35;
      if (aSh > 0.0) {
        vec3 shc = c1 * 0.35;
        acc.rgb = shc * aSh + acc.rgb * (1.0 - aSh);
        acc.a = aSh + acc.a * (1.0 - aSh);
      }
      if (aPeb > 0.0) {
        acc.rgb = body * aPeb + acc.rgb * (1.0 - aPeb);
        acc.a = aPeb + acc.a * (1.0 - aPeb);
      }
      float aM = fillw(moundD, 0.15);
      if (aM > 0.0) {
        float gs = vnoise(q * 8.0 + h2 * 7.0 + p_salt);
        vec3 sand = mix(c1 * 0.8, c0, 0.08 + 0.22 * gs);
        sand *= 0.78 + 0.2 * smoothstep(-0.35, -0.08, ly);
        sand = mix(sand, mix(c0, c2, 0.25), 0.42 * smoothstep(-0.11, -0.02, ly));
        sand *= 0.84 + 0.16 * (1.0 - smoothstep(colR - 0.32, colR, length(q)));
        acc.rgb = sand * aM + acc.rgb * (1.0 - aM);
        acc.a = aM + acc.a * (1.0 - aM);
      }
    }
  }
  if (acc.a < 0.002) return vec4(0.0);
  return vec4(acc.rgb / acc.a, acc.a);
}`,
});

export const sandRipple = defineShape({
  name: 'pebble-sand-ripple',
  about: 'A ragged crested band of displaced sand spreading outward from a pressed ring.',
  params: { width: 0.1, rough: 1, salt: 1 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  vec2 dir = uv / max(r, 0.0001);
  float drift = p_salt * 2.3;
  float bank = vnoise(dir * 4.2 + drift);
  float clump = vnoise(uv * 8.5 - drift);
  float grain = vnoise(uv * 23.0 + drift);
  float rad = 0.8 + 0.02 * p_rough * (bank - 0.5);
  float halfW = p_width * (0.55 + 0.85 * p_rough * (0.5 * bank + 0.33 * clump + 0.17 * grain));
  float rr = r - rad;
  float d = abs(rr) - halfW;
  float across = clamp(0.5 + 0.5 * rr / max(halfW, 0.001), 0.0, 1.0);
  vec3 sand = mix(c1 * 0.6, c0, smoothstep(0.08, 0.55, across));
  sand = mix(sand, c2, smoothstep(0.42, 0.9, across) * 0.68);
  sand = mix(sand, c1 * 0.55, (1.0 - smoothstep(0.05, 0.28, across)) * 0.6);
  sand *= 0.86 + 0.14 * clump;
  vec2 gf = uv * 18.0 + drift;
  float fk = hash21(floor(gf));
  float fd = length(fract(gf) - 0.5) - (0.16 + 0.14 * fk);
  sand = mix(sand, mix(c0, c2, 0.55), fillw(fd / 18.0, 0.045) * 0.45 * step(0.62, fk));
  float a = fillw(d, 0.16);
  a = max(a, EDGE * 0.26 * halo(max(d, 0.0), halfW * 0.35 + 0.006));
  return vec4(inked(sand, d * 2.2), a);
}`,
});
