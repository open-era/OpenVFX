import { defineShape } from '../core/index.ts';

// Hexagonal frost lattice spreading outward over a floor, and the glossy droplet cluster it creeps over.
export const hexFrostFloor = defineShape({
  name: 'hex-frost-floor',
  about: 'A hexagonal frost lattice of crystal plates and six-armed crystal stars spreading outward from a centre and later sublimating.',
  params: { front: 0.8, cell: 0.15, thick: 0.11, melt: 0, rim: 1 },
  glsl: `vec2 hexCell(vec2 p, float s) {
  float rz = p.y / (1.5 * s);
  float qz = p.x / (1.7320508 * s) - 0.5 * rz;
  float x = qz;
  float z = rz;
  float y = -x - z;
  float rx = floor(x + 0.5);
  float ry = floor(y + 0.5);
  float rw = floor(z + 0.5);
  float dx = abs(rx - x);
  float dy = abs(ry - y);
  float dz = abs(rw - z);
  if (dx > dy && dx > dz) rx = -ry - rw;
  else if (dy > dz) ry = -rx - rw;
  else rw = -rx - ry;
  return vec2(rx, rw);
}

vec2 hexCentre(vec2 a, float s) {
  return vec2(1.7320508 * s * (a.x + 0.5 * a.y), 1.5 * s * a.y);
}

float hexSdf(vec2 p, float r) {
  vec2 q = abs(p);
  return max(q.x, 0.5 * q.x + 0.8660254 * q.y) - 0.8660254 * r;
}

float hexSpur(vec2 q, float len, float halfW) {
  vec2 e = vec2(0.5, 0.8660254);
  float bu = dot(q, e);
  float bw = abs(dot(q, vec2(-e.y, e.x)));
  float hw = halfW * (1.0 - 0.74 * clamp(bu / max(len, 0.001), 0.0, 1.0));
  return max(bw - hw, max(-bu, bu - len));
}

vec4 shape(vec2 uv) {
  float cs = max(p_cell, 0.025);
  float R = clamp(p_front, 0.0, 1.2);
  vec2 a = hexCell(uv, cs);
  vec2 c = hexCentre(a, cs);
  vec2 lp = uv - c;
  float dist = length(c);
  float tone = hash21(a * 0.41 + 9.0);

  float grow = clamp((R - dist) / (0.92 * cs), 0.0, 1.0);
  grow = 1.0 - (1.0 - grow) * (1.0 - grow);
  float radial = clamp(dist / max(R, 0.001), 0.0, 1.0);
  float mi = clamp(p_melt * (1.55 + 0.45 * radial - 0.22 * tone), 0.0, 1.0);
  float g = clamp(grow * (1.0 - mi), 0.0, 1.0);
  float on = step(0.006, g) * step(0.006, R);

  float r = cs * (0.93 * g + 0.0006);
  float thick = max(p_thick, 0.02);
  float feat = max(r * 1.25, 0.008);

  float dPlate = hexSdf(lp, r * 0.94);
  float dEdge = abs(hexSdf(lp, r * 0.985)) - r * thick * 0.34;
  float dRing = abs(hexSdf(lp, r * 0.44)) - r * thick * 0.26;

  float angp = atan(lp.y, lp.x + 0.00001);
  float sec = floor((angp - 1.5707963) * 0.95492966 + 0.5);
  float armAng = 1.5707963 + sec * 1.04719755;
  vec2 ad = vec2(cos(armAng), sin(armAng));
  vec2 ap = vec2(-ad.y, ad.x);
  float u = dot(lp, ad);
  float w = abs(dot(lp, ap));
  float armLen = r * 0.86;
  float armW = r * thick * 0.52;
  float dArm = max(w - armW * (1.0 - 0.6 * clamp(u / max(armLen, 0.001), 0.0, 1.0)), max(r * 0.14 - u, u - armLen));
  float dB1 = hexSpur(vec2(u - r * 0.42, w), r * 0.34, r * thick * 0.36);
  float dB2 = hexSpur(vec2(u - r * 0.67, w), r * 0.24, r * thick * 0.3);
  vec2 tip = lp - ad * armLen;
  float dTip = (abs(tip.x) + abs(tip.y)) * 0.82 - r * 0.1;
  float dHub = hexSdf(lp, r * 0.15);
  float dLine = min(min(dEdge, dRing), min(min(dArm, min(dB1, dB2)), dTip));
  float dAll = min(dPlate, dLine);

  float plateCov = fillw(dPlate, feat) * on;
  float lineCov = fillw(dLine, feat * 0.7) * on;
  float hubCov = fillw(dHub, feat * 0.6) * on;

  float frontMix = 1.0 - smoothstep(0.0, 0.9, grow);
  vec3 body = mix(c2, mix(c1, c0, 0.3 + 0.3 * tone), clamp(0.45 + 0.3 * (1.0 - radial) + 0.2 * tone, 0.0, 1.0));
  body = mix(body, c0, 0.7 * (1.0 - smoothstep(0.0, 0.42, length(lp) / max(r, 0.001))));
  body = mix(body, c0, 0.5 * frontMix);
  float pulse = 0.5 + 0.5 * sin(T * 4.2 + tone * 6.2831 + sec * 1.3);
  vec3 lineCol = mix(c1, c0, clamp(0.5 + 0.5 * max(frontMix, pulse * 0.45), 0.0, 1.0));
  vec3 col = mix(inked(body, dPlate), lineCol, clamp(lineCov, 0.0, 1.0));
  col = mix(col, mix(c0, c1, 0.25), clamp(hubCov, 0.0, 1.0));
  float cov = max(max(plateCov, lineCov), hubCov);

  float fgOn = smoothstep(cs * 0.2, cs * 0.75, R) * (1.0 - smoothstep(0.0, 0.45, p_melt));
  float dFront = abs(length(uv) - R) - cs * 0.15;
  float ringCov = fillw(dFront, cs * 0.6) * fgOn;
  col = mix(col, c0, clamp(ringCov, 0.0, 1.0));
  cov = max(cov, ringCov);

  vec3 glowRgb = mix(c1, c0, 0.55);
  float glowCov = clamp(p_rim * EDGE * (
    0.5 * halo(max(dAll, 0.0), max(cs * 0.75, 0.03)) * on +
    0.7 * halo(abs(length(uv) - R), max(cs * 1.1, 0.04)) * fgOn
  ), 0.0, 1.0);
  col = mix(glowRgb, col, clamp(cov / max(cov + glowCov * (1.0 - cov), 1e-4), 0.0, 1.0));
  cov = cov + glowCov * (1.0 - cov);
  return vec4(col, clamp(cov, 0.0, 1.0));
}`,
});

export const dropletCluster = defineShape({
  name: 'droplet-cluster',
  about: 'A ring of plump glossy water beads sitting on the ground, lit from the upper left with a bright glint.',
  params: { count: 4, ring: 0.62, bead: 0.26, phase: 0.3 },
  glsl: `vec4 shape(vec2 uv) {
  float n = clamp(p_count, 1.0, 5.0);
  float cov = 0.0;
  vec3 col = vec3(0.0);
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    float on = step(fi + 0.5, n);
    float h1 = hash21(vec2(fi + 1.0, p_phase));
    float h2 = hash21(vec2(fi + 7.0, p_phase));
    float ang = 6.2831853 * (fi + 0.5) / max(n, 1.0) + (h1 - 0.5) * 0.32;
    vec2 c = vec2(cos(ang), sin(ang)) * p_ring * (0.86 + 0.26 * h2);
    float br = p_bead * (0.82 + 0.36 * h1);
    vec2 l = uv - c;
    float len = length(l);
    float sh = abs(len - br * 1.1) - br * 0.13;
    float shCov = on * fillw(sh, br * 1.4) * 0.55;
    float d = len - br;
    float bCov = on * fillw(d, br * 1.6);
    vec2 nn = l / max(br, 0.001);
    float shade = clamp(0.5 + 0.5 * dot(nn, vec2(-0.42, 0.56)), 0.0, 1.0);
    vec3 body = mix(c1, c0, smoothstep(0.08, 0.88, shade));
    body = mix(body, c2, 0.3 * smoothstep(0.7, 0.98, length(nn)));
    float hd = length(l - vec2(-0.32, 0.4) * br) - br * 0.2;
    float hCov = on * fillw(hd, br * 0.6);
    body = mix(body, c2, clamp(hCov, 0.0, 1.0));
    col = mix(col, mix(c1, c0, 0.45), shCov * (1.0 - bCov));
    cov = max(cov, shCov);
    col = mix(col, body, bCov);
    cov = max(cov, bCov);
  }
  return vec4(col, cov);
}`,
});

export const frostSpires = defineShape({
  name: 'frost-spires',
  about: 'A low ring of pointed ice crystal spires standing up around the frost, seen from the front.',
  params: { count: 7, ring: 0.6, grow: 1, salt: 0.4 },
  glsl: `vec4 shape(vec2 uv) {
  float n = clamp(p_count, 1.0, 8.0);
  float cov = 0.0;
  vec3 col = vec3(0.0);
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    float on = step(fi + 0.5, n);
    float h1 = hash21(vec2(fi + 2.0, p_salt));
    float h2 = hash21(vec2(fi + 11.0, p_salt));
    float ang = 6.2831853 * (fi + 0.5) / max(n, 1.0) + (h1 - 0.5) * 0.4;
    vec2 base = vec2(cos(ang) * p_ring, sin(ang) * p_ring * 0.46 - 0.08);
    float hh = (0.55 + 0.32 * h2) * p_grow;
    float bw = 0.07 + 0.045 * h1;
    float lean = (h1 - 0.5) * 0.24;
    vec2 l = uv - base;
    float k = clamp(l.y / max(hh, 0.001), 0.0, 1.0);
    float halfw = bw * p_grow * (1.0 - k);
    float cx = l.x - lean * k;
    float d = max(abs(cx) - halfw, max(-l.y, l.y - hh));
    float sCov = on * fillw(d, bw * 1.6) * step(0.002, p_grow);
    float facet = clamp(0.5 + 0.5 * cx / max(halfw, 0.001), 0.0, 1.0);
    vec3 sc = mix(c2, mix(c1, c0, 0.6), facet);
    sc = mix(sc, c0, 0.4 * (1.0 - k));
    col = mix(col, sc, sCov);
    cov = max(cov, sCov);
  }
  return vec4(col, cov);
}`,
});
