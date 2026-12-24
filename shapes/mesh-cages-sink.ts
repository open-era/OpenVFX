import { defineShape } from '../core/define.ts';

export const sandBed = defineShape({
  name: 'mesh-cage-sand-bed',
  about: 'A ragged bed of grained sand with wind ripples and a pressed collar, raised ridge and expanding ripples around every sinking cage.',
  params: {
    count: 1, ring: 0, angle: 0, salt: 1, foot: 0.2, ripple: 0.16,
    moundGrow: 0.42, wave: 0.24, stagger: 0.5, sinkDur: 1.05, ripples: 0.8,
  },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  vec2 dir = uv / max(r, 0.0001);
  float drift = p_salt * 1.9;
  float edgeA = vnoise(dir * 2.4 + drift);
  float edgeB = vnoise(uv * 4.6 - drift * 0.7);
  float rim = 0.9 * (0.90 + 0.17 * (edgeA - 0.5) + 0.11 * (edgeB - 0.5));
  float d = r - rim;
  float g1 = fbm(uv * 4.2 + drift * 0.6);
  float g2 = vnoise(uv * 18.0 - drift);
  float g3 = vnoise(uv * 44.0 + drift * 1.3);
  float wave = sin(uv.y * 17.0 + uv.x * 2.6 + 2.4 * g1 + p_salt * 2.0);
  float crest = smoothstep(0.18, 0.86, wave) * smoothstep(0.06, 0.32, r) * (0.35 + 0.65 * g1) * p_ripples;
  vec3 sand = mix(c0, c1, clamp(0.14 + 0.34 * g1 + 0.26 * g2, 0.0, 1.0));
  sand *= 0.74 + 0.24 * g3;
  sand = mix(sand, c1, 0.46 * crest);
  sand = mix(sand, c2, 0.42 * crest * (0.4 + 0.6 * g2));
  float tau = 6.2831853;
  for (int i = 0; i < 5; ++i) {
    float fi = float(i);
    if (fi < p_count - 0.5) {
      float th = p_angle + tau * fi / max(p_count, 1.0);
      float rad = p_ring * (p_count > 1.5 ? 1.0 : 0.0) * (1.0 + 0.07 * sin(fi * 2.3 + p_salt * 1.7));
      vec2 c = vec2(cos(th), sin(th)) * rad;
      float sz = 1.0 + 0.09 * sin(fi * 4.1 + p_salt * 2.3);
      float order = p_count > 1.5 ? fi / (p_count - 1.0) : 0.0;
      float t0 = p_wave + p_stagger * order;
      float raw = clamp((T - t0) / max(p_sinkDur, 0.05), 0.0, 1.0);
      float e = raw * raw * (3.0 - 2.0 * raw);
      vec2 q = uv - c;
      float qr = length(q);
      float ang = atan(q.y, q.x);
      float wob = 0.07 * sin(ang * 5.0 + p_salt * 2.7 + fi) + 0.05 * sin(ang * 3.0 - p_salt * 1.3) + 0.08 * (vnoise(q * 6.0 + p_salt) - 0.5);
      float foot = p_foot * sz;
      float moundR = foot * (0.97 + p_moundGrow * e) * (1.0 + 0.5 * wob);
      float dimple = (1.0 - smoothstep(moundR * 0.52, moundR * 1.06, qr)) * e;
      float lipW = max(0.12 * moundR, 0.012);
      float u1 = (qr - moundR) / lipW;
      float lip = exp(-u1 * u1) * e;
      float u2 = (qr - moundR * 1.16) / (lipW * 1.4);
      float groove = exp(-u2 * u2) * e;
      float sweep = clamp((T - t0) / max(p_sinkDur * 1.3, 0.1), 0.0, 1.0);
      float rp = mix(foot * 1.34, foot + p_ripple * 1.02, sweep);
      float rw = max(0.10 * rp, 0.012);
      float ringFade = (1.0 - sweep * sweep) * smoothstep(0.0, 0.16, sweep);
      float v1 = (qr - rp) / rw;
      float ring = exp(-v1 * v1) * ringFade;
      float v2 = (qr - rp * 0.80) / (rw * 1.3);
      float ring2 = exp(-v2 * v2) * ringFade * 0.75;
      float gn = vnoise(q * 23.0 + p_salt) - 0.5;
      vec3 moundSand = mix(sand, mix(c1, c2, 0.28 + 0.2 * gn), clamp(0.36 + 0.18 * gn, 0.0, 1.0));
      sand = mix(sand, moundSand, dimple * 0.85);
      sand *= 1.0 - 0.24 * dimple;
      sand *= 1.0 - 0.26 * groove;
      sand = mix(sand, mix(c0, c2, 0.3), clamp(0.72 * lip, 0.0, 1.0));
      sand = mix(sand, mix(c1, c0, 0.5), clamp(0.40 * p_ripples * ring, 0.0, 1.0));
      sand = mix(sand, mix(c1, c2, 0.6), clamp(0.48 * p_ripples * ring2, 0.0, 1.0));
    }
  }
  vec2 gf = uv * 15.0 + drift;
  float fk = hash21(floor(gf));
  float fd = length(fract(gf) - 0.5) - (0.14 + 0.13 * fk);
  sand = mix(sand, mix(c1 * 0.62, c2, step(0.52, fk)), fillw(fd / 15.0, 0.045) * 0.65);
  float softMask = 1.0 - smoothstep(-0.34, 0.04, d);
  float flatMask = fill(d);
  float a = mix(flatMask, softMask, smoothstep(0.15, 0.35, EDGE));
  vec3 col = EDGE < 0.2 ? inked(sand, d) : sand;
  return vec4(col, a);
}`,
});

export const cageFront = defineShape({
  name: 'mesh-cage-front',
  about: 'A front elevation of the wire mesh cage drawn as flat metal bars, with a wavy sand mound rising over its base as it sinks.',
  params: { drop: 0, bury: 0, salt: 1 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = uv.y;
  float yb = y + p_drop;
  float dr = p_salt * 1.7;
  // wire bars of the cage front: corner posts, four rails, two inner wires and a top crossbar
  float d = max(abs(abs(x) - 0.67) - 0.085, abs(yb) - 0.86);
  for (int j = 0; j < 4; ++j) {
    float ly = -0.815 + float(j) * 0.5433;
    d = min(d, max(abs(yb - ly) - 0.07, abs(x) - 0.755));
  }
  for (int j = 0; j < 2; ++j) {
    float lx = (float(j) * 2.0 - 1.0) * 0.24;
    d = min(d, max(abs(x - lx) - 0.055, abs(yb) - 0.80));
  }
  d = min(d, max(abs(yb - 0.56) - 0.05, abs(x) - 0.755));
  float barA = fillw(d, 0.10);
  vec3 metal = mix(c1, c0, smoothstep(-0.86, 0.15, yb));
  metal = mix(metal, c2, 0.8 * smoothstep(0.35, 0.86, yb));
  metal = inked(metal, d * 2.6);
  // low rounded sand mound rising around the base and swallowing the cage as it sinks
  float wav = 0.05 * sin(x * 8.0 + dr) + 0.06 * (vnoise(vec2(x * 3.6 + dr, p_salt * 1.3)) - 0.5);
  float hm = max(0.0, p_bury * 1.55);
  float qx = abs(x) / 0.90;
  float qy = (y + 0.86) / max(hm, 0.001);
  float dome = pow(qx, 2.4) + pow(abs(qy), 2.4) - 1.0 + wav * p_bury;
  float sandD = dome * 0.42;
  float sandA = hm > 0.004 ? fillw(sandD, 0.26) : 0.0;
  float g1 = vnoise(uv * 9.0 + dr);
  float g2 = vnoise(uv * 25.0 - dr);
  vec3 sand = mix(c1, c0, clamp(0.22 + 0.5 * g1, 0.0, 1.0));
  sand = mix(sand, c2, 0.34 * smoothstep(0.2, 0.85, g2));
  float lipU = (dome + 0.22) / 0.16;
  float lip = exp(-lipU * lipU);
  float toeU = (dome + 0.62) / 0.34;
  float toe = exp(-toeU * toeU);
  sand = mix(sand, mix(c0, c2, 0.3), 0.58 * lip);
  sand *= 1.0 - 0.22 * toe;
  vec3 sandCol = EDGE < 0.2 ? inked(sand, sandD) : sand;
  float outA = max(barA * (1.0 - sandA), sandA);
  vec3 col = mix(metal, sandCol, sandA);
  return vec4(col, outA);
}`,
});
