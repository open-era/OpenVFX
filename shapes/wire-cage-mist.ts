import { defineShape } from '../core/define.ts';

/** A domed cylindrical cage of vertical wire ribs and elliptical hoops, read as a projected 3D lattice. */
export const wireCage = defineShape({
  name: 'wire-cage',
  about: 'Vertical wire ribs and elliptical hoops of a domed cage, the near wires brighter than the far ones.',
  params: { ribs: 7, hoops: 4, crown: 0.5, breath: 0.5, turn: 0, wire: 0.026 },
  glsl: `float cageRadius(float y01) {
  float yD = p_crown;
  float t = clamp((y01 - yD) / max(0.001, 1.0 - yD), 0.0, 1.0);
  float r = y01 <= yD ? 1.0 : sqrt(max(0.0, 1.0 - t * t));
  return r * (1.0 + 0.10 * (p_breath - 0.5) * sin(3.14159265 * clamp(y01, 0.0, 1.0)));
}
float hoopLine(vec2 q, float r) {
  float a = max(0.035, r);
  float b = max(0.018, r * 0.315);
  float qx = q.x / a;
  float qy = q.y / b;
  float qq = length(vec2(qx, qy));
  float gl = length(vec2(qx / a, qy / b));
  return abs(qq * qq - 1.0) / max(1e-4, 2.0 * gl);
}
float hoopNear(vec2 q, float r) {
  float b = max(0.018, r * 0.315);
  return (1.0 - smoothstep(-0.55, 0.55, q.y / b));
}
vec4 shape(vec2 uv) {
  vec2 p = uv / 0.74;
  float wireT = max(p_wire, 0.55 * PIXEL / 0.74);
  float ribD = 1e3;
  float ribNear = 0.0;
  for (int j = 0; j < 8; j++) {
    if (float(j) < p_ribs) {
      float th = 6.2831853 * (float(j) + 0.31 + p_turn) / max(1.0, p_ribs);
      float st = sin(th);
      float ct = cos(th);
      float y0 = (p.y + 0.72 - 0.315 * ct) / 1.72;
      float r0 = cageRadius(clamp(y0, 0.0, 1.0));
      float y1 = (p.y + 0.72 - 0.315 * r0 * ct) / 1.72;
      float yc = clamp(y1, 0.0, 1.0);
      float rc = cageRadius(yc);
      float d = length(vec2(p.x - rc * st, 1.72 * (y1 - yc)));
      if (d < ribD) { ribD = d; ribNear = (1.0 - smoothstep(-0.62, 0.62, ct)); }
    }
  }
  float hoopD = 1e3;
  float hoopN = 0.0;
  float n = max(1.0, floor(p_hoops + 0.5));
  float span = 0.86 / max(1.0, n - 1.0);
  float y01 = (p.y + 0.72) / 1.72;
  float along = clamp((y01 - 0.06) / max(0.01, span), 0.0, n - 1.0);
  float cell = floor(along + 0.5);
  for (int k = -1; k <= 1; k++) {
    float idx = clamp(cell + float(k), 0.0, n - 1.0);
    float yH = 0.06 + idx * span;
    vec2 q = vec2(p.x, p.y - (yH * 1.72 - 0.72));
    float rr = cageRadius(yH);
    float d = hoopLine(q, rr);
    if (d < hoopD) { hoopD = d; hoopN = hoopNear(q, rr); }
  }
  vec2 qb = vec2(p.x, p.y + 0.696);
  float baseD = hoopLine(qb, cageRadius(0.014));
  float baseN = hoopNear(qb, cageRadius(0.014));
  float crownD = hoopLine(vec2(p.x, p.y - 0.914), 0.085);
  float crownN = hoopNear(vec2(p.x, p.y - 0.914), 0.085);
  float d = min(ribD, hoopD) - wireT;
  d = min(d, baseD - wireT * 1.7);
  d = min(d, crownD - wireT * 0.85);
  float nearSum = max(ribNear, max(hoopN, max(baseN, crownN) * 0.95));
  vec3 col = mix(c1, c0, 0.04 + 0.92 * nearSum);
  float bead = fillw(max(ribD, hoopD) - wireT * 1.55, 0.05);
  col = mix(col, c2, 0.85 * bead);
  col = mix(col, c2, 0.42 * baseN * step(baseD - wireT * 1.7, hoopD));
  if (EDGE < 0.2) return vec4(col, fillw(d, 0.05));
  float glowA = EDGE * 0.30 * halo(max(d, 0.0), wireT * 3.6) * (0.45 + 0.55 * nearSum);
  return vec4(col, max(fillw(d, 0.05), glowA));
}`,
});

/** A slow billowing bank of pale vapour that fills the cage and tears into curls as it lifts. */
export const cageMist = defineShape({
  name: 'cage-mist',
  about: 'A slow billowing bank of pale vapour filling a rounded column and tearing into curls at the crown.',
  params: { seed: 1, phase: 0, puff: 0.5, curl: 0.55, fold: 0.85 },
  glsl: `vec4 shape(vec2 uv) {
  float puff = clamp(p_puff, 0.0, 1.0);
  float drift = p_phase;
  vec2 sway = vec2(sin(drift), cos(drift));
  float sc = 0.86 + 0.14 * puff;
  vec2 q = uv / sc;
  vec2 nq = vec2(q.x * 2.9 + p_seed, q.y * 2.4 - 0.5 * drift);
  vec2 warp = vec2(fbm(nq + 4.3), fbm(nq + 11.7)) - 0.47;
  vec2 cq = q + warp * (0.5 + 0.5 * p_curl) * vec2(1.2, 0.65);
  float body = fbm(cq * 2.5 + vec2(p_seed * 0.7, 0.9)) - 0.47;
  float fine = vnoise(cq * 5.6 + vec2(p_seed * 2.3, -drift)) - 0.47;
  float curl = fbm(cq * vec2(4.2, 2.2) + vec2(-p_seed, 0.6 * drift)) - 0.47;
  float h = q.y + 0.06;
  float wx = 0.52 * (0.8 + 0.3 * smoothstep(-0.95, 0.2, h)) * (1.0 - 0.3 * smoothstep(0.28, 1.0, h));
  float x = cq.x + 0.12 * p_curl * sin(3.4 * h + drift + p_seed) + 0.06 * sway.x;
  float qx = x / max(0.05, wx);
  float qy = (h - 0.02) / 0.86;
  float env = 1.0 - (qx * qx + qy * qy);
  float tongue = 0.26 * smoothstep(0.15, 0.85, h) * (0.5 + 0.5 * sin(q.x * 9.0 + drift * 1.4 + p_seed) + body * 1.6);
  float field = env * 1.2 + (body * 1.15 + fine * 0.42 + curl * 0.45) * (0.55 + 0.45 * p_fold) + 0.26 * (puff - 0.5) + tongue * p_curl;
  field = min(field, (0.97 - max(abs(uv.x), abs(uv.y))) * 3.0);
  float d = -field * 0.5;
  vec3 col = mix(c2, c1, smoothstep(0.14, 0.42, field + 0.55 * body));
  col = mix(col, c0, smoothstep(0.5, 0.78, field + 0.62 * body + 0.3 * curl));
  if (EDGE < 0.2) return vec4(inked(col, d * 1.7), fillw(d, 0.4));
  float soft = fillw(d, 0.6);
  float dense = 0.28 + 0.72 * smoothstep(-0.15, 0.4, field + 0.3 * body);
  float haloA = EDGE * 0.12 * halo(max(d, 0.0), 0.18) * smoothstep(-0.2, 0.25, field);
  return vec4(col, clamp(soft * dense * 0.86 + haloA, 0.0, 1.0));
}`,
});

/** Ragged mist pooled on the ground around the cage foot, drifting slowly outward. */
export const cagePool = defineShape({
  name: 'cage-pool',
  about: 'Ragged mist pooling on the ground around a base, drifting slowly outward as it breathes.',
  params: { seed: 1, phase: 0, puff: 0.5, curl: 0.55 },
  glsl: `vec4 shape(vec2 uv) {
  float puff = clamp(p_puff, 0.0, 1.0);
  float drift = p_phase;
  float r = length(uv);
  float jag = fbm(uv * 2.6 + vec2(p_seed * 1.7, 0.3 * drift)) - 0.47;
  float fine = fbm(uv * 5.1 - vec2(0.2 * drift, p_seed * 0.9)) - 0.47;
  float outer = (0.86 + 0.16 * (puff - 0.5)) + jag * (0.48 + 0.44 * p_curl) + fine * 0.14;
  float field = outer - r;
  field = min(field, (0.97 - max(abs(uv.x), abs(uv.y))) * 2.4);
  float swirl = fbm(uv * 3.4 + vec2(p_seed, drift * 0.4)) - 0.47;
  float d = -field * 0.64;
  vec3 col = mix(c0, c1, smoothstep(0.1, 0.36, field + 0.34 * swirl));
  col = mix(col, c2, smoothstep(0.44, 0.72, field + 0.30 * swirl + 0.10 * (puff - 0.5)));
  if (EDGE < 0.2) return vec4(inked(col, d * 1.7), fillw(d, 0.58));
  float soft = fillw(d, 0.62);
  float dens = 0.26 + 0.74 * smoothstep(0.0, 0.36, field + 0.20 * swirl);
  float haloA = EDGE * 0.13 * halo(max(d, 0.0), 0.22) * smoothstep(-0.02, 0.28, field);
  return vec4(col, clamp(soft * dens * 0.9 + haloA, 0.0, 1.0));
}`,
});

/** A soft breathing light held inside the cage: a smooth halo in soft themes, a banded disc in flat ones. */
export const cageGlow = defineShape({
  name: 'cage-glow',
  about: 'A soft round light for the heart of the cage, with a flat banded disc in ink-outlined themes.',
  params: { reach: 0.82 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float x = clamp(1.0 - r / max(0.06, p_reach), 0.0, 1.0);
  if (EDGE < 0.2) {
    vec3 band = mix(c1, c0, fillw(r - p_reach * 0.5, 0.3));
    return vec4(inked(band, r - p_reach), fillw(r - p_reach, 0.6));
  }
  float softA = x * x * (3.0 - 2.0 * x);
  vec3 col = mix(c1, c0, x * x);
  return vec4(col, softA * (0.35 + 0.65 * softA));
}`,
});
