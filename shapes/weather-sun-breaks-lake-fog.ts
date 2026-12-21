import { defineShape } from '../core/define.ts';

export const sunVeiled = defineShape({
  name: 'sun-veiled',
  about: 'A sun disc burning through thinning fog with a pulsing corona and short rays.',
  params: { open: 0.6, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float t = 6.2831853 * (U + p_phase);
  float open = clamp(p_open, 0.0, 1.0);
  float pulse = 0.5 + 0.5 * sin(t);
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float discR = 0.46 + 0.02 * open + 0.012 * pulse;
  float d = r - discR;
  float vis = mix(0.18, 1.0, open);
  float rayA = 0.5 + 0.5 * cos(ang * 4.0 + 0.8 + 0.3 * sin(t));
  float rayB = 0.5 + 0.5 * cos(ang * 9.0 - t);
  float corona = halo(max(d, 0.0), 0.30 + 0.06 * pulse) * (0.26 + 0.42 * rayA + 0.24 * rayB) * vis;
  vec3 col = mix(c1, c2, clamp(corona * 1.9, 0.0, 1.0));
  if (EDGE < 0.2) {
    float k = 8.0;
    float sector = floor(ang / 6.2831853 * k + 0.5);
    float da = ang - sector * 6.2831853 / k;
    float len = 0.24 + 0.2 * open;
    float w = 0.115 * (1.0 - clamp((r - discR) / len, 0.0, 1.0));
    float dRay = max(abs(da) * r - max(w, 0.03), r - discR - len);
    float rayMask = fillw(dRay, 0.2) * step(discR - 0.02, r);
    float ringD = abs(r - discR - 0.08) - 0.025;
    float body = fill(d);
    float dd = min(d, min(dRay, ringD));
    col = mix(col, c2, clamp(rayMask * 0.9 + fillw(ringD, 0.2) * 0.8, 0.0, 1.0));
    col = mix(col, c0, body);
    float a = max(body, max(rayMask, fillw(ringD, 0.2) * 0.8));
    return vec4(inked(col, dd), a);
  }
  col = mix(col, c0, fill(d));
  float a = clamp(fill(d) + corona, 0.0, 1.0);
  return vec4(col, a);
}`,
});

export const lakeSunbeams = defineShape({
  name: 'lake-sunbeams',
  about: 'A fan of sunbeams descending from the sun through drifting fog onto the water.',
  params: { count: 5, spread: 0.55, lean: 0, open: 0.6, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float t = 6.2831853 * (U + p_phase);
  float open = clamp(p_open, 0.0, 1.0);
  float srcY = 0.74;
  float h = clamp((srcY - uv.y) / (srcY + 0.58), 0.0, 1.0);
  float mist = fbm(vec2(uv.x * 2.6 + 0.22 * sin(t), uv.y * 2.2 - 0.15 * cos(t)) + 5.3);
  float reach = 0.55 + 0.45 * open;
  float vis = mix(0.16, 1.0, open);
  float acc = 0.0;
  float solidSd = 99.0;
  float nearestF = 0.5;
  for (int i = 0; i < 8; ++i) {
    float on = 1.0 - step(p_count - 0.01, float(i));
    float f = float(i) / max(p_count - 1.0, 1.0);
    float s = hash21(vec2(float(i) + 3.0, PLAY * 7.0 + 1.0));
    float sway = 0.045 * sin(t + f * 4.0 + s * 5.0);
    float axis = (2.0 * f - 1.0) * p_spread * (0.1 + 0.9 * h) + p_lean * h * h + sway * h;
    float w = (0.03 + 0.12 * h) * (0.75 + 0.45 * s) + 0.001;
    float x = abs(uv.x - axis);
    float along = smoothstep(0.0, 0.1, h) * (1.0 - smoothstep(reach * 0.72, 1.02, h));
    float gap = smoothstep(0.16, 0.52, mist + 0.28 * open * (0.5 + 0.5 * cos(f * 9.0)));
    float beam = 1.0 - smoothstep(0.25 * w, w, x);
    acc += beam * beam * along * gap * on;
    float sd = x - w;
    if (on > 0.5 && sd < solidSd) { solidSd = sd; nearestF = f; }
  }
  float strength = clamp(acc * vis, 0.0, 1.4);
  vec3 col = mix(c2, c1, clamp(strength * 0.95, 0.0, 1.0));
  col = mix(col, c0, clamp(strength * 0.75, 0.0, 1.0) * (1.0 - 0.65 * h));
  if (EDGE < 0.2) {
    float tone = hash21(vec2(floor(nearestF * 9.0) + 1.0, PLAY + 2.0));
    vec3 fc = mix(c1, c0, step(0.5, tone));
    fc = mix(fc, c2, step(0.6, h));
    float cut = step(0.34, mist + 0.45 * open) * (1.0 - step(reach * 0.82, h));
    float a = fillw(solidSd, 0.16) * cut;
    return vec4(inked(fc, solidSd), a);
  }
  float a = clamp(strength * 0.8, 0.0, 1.0);
  return vec4(col, a);
}`,
});

export const lakeSunlit = defineShape({
  name: 'lake-sunlit',
  about: 'A sunlit pool on the water with expanding ripples and a shimmering reflection path.',
  params: { open: 0.6, path: 1, ripple: 1, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float t = 6.2831853 * (U + p_phase);
  float open = clamp(p_open, 0.0, 1.0);
  float rip = max(0.2, p_ripple);
  float pathFrac = clamp(p_path / 1.4, 0.12, 1.0);
  float vis = mix(0.28, 1.0, open);
  float v = clamp((0.72 - uv.y) / 1.6, 0.0, 1.0);
  vec2 pc = (uv - vec2(0.0, 0.24)) * vec2(1.0, 1.7);
  float poolD = length(pc) - (0.56 + 0.22 * open);
  float pool = 1.0 - smoothstep(-0.25, 0.5, poolD);
  float pathIn = (1.0 - smoothstep(pathFrac - 0.1, pathFrac + 0.05, v)) * smoothstep(0.0, 0.06, v);
  float shimmer = vnoise(vec2(uv.x * 8.0 + 0.3 * sin(t), uv.y * 22.0 - 0.45 * cos(t) + PLAY * 4.0));
  float bars = smoothstep(0.36, 0.72, shimmer + 0.24 * sin(uv.y * 18.0 - t * 2.0));
  float w = 0.1 + 0.28 * v;
  float xw = abs(uv.x - 0.035 * sin(v * 8.0 + t)) / (w * (0.6 + 0.55 * bars));
  float path = (1.0 - smoothstep(0.25, 1.05, xw)) * pathIn * (0.35 + 0.65 * bars);
  vec2 rq = vec2(uv.x, (uv.y - 0.34) * 1.7);
  float rr = length(rq);
  float rings = smoothstep(0.86, 0.97, 0.5 + 0.5 * sin(rr * 16.0 * rip - t * 2.0)) * (1.0 - smoothstep(0.5, 0.95, rr));
  if (EDGE < 0.2) {
    float body = fillw(poolD, 0.3);
    float sdPath = max((abs(uv.x) - (0.1 + 0.28 * v)) * 1.1, max(0.02 - v, (v - pathFrac) * 1.6));
    float barCut = step(0.45, fract((0.72 - uv.y) * 9.0 + 0.3 * sin(t + uv.x * 4.0)));
    float barMask = fillw(sdPath, 0.26) * barCut;
    float ringMask = step(0.86, 0.5 + 0.5 * sin(rr * 16.0 * rip - t * 2.0)) * fillw(poolD, 0.3) * step(rr, 0.85);
    vec3 fc = mix(c0, c1, step(0.5, barMask + 0.25));
    fc = mix(fc, c2, ringMask);
    fc = mix(fc, c2, barMask * step(0.55, 0.5 + 0.5 * sin(uv.y * 20.0 + uv.x * 5.0)));
    float sd = min(poolD, sdPath);
    float a = max(body, barMask);
    return vec4(inked(fc, sd), a);
  }
  vec3 col = mix(c0, c1, clamp(pool * 0.35 + path * 0.95 + rings * 0.6, 0.0, 1.0));
  col = mix(col, c2, clamp(path * bars * 0.9 + rings * 0.6, 0.0, 1.0));
  float a = clamp((pool * 0.34 + path * 0.95 + rings * 0.32) * vis, 0.0, 1.0);
  return vec4(col, a);
}`,
});

export const lakeFogBank = defineShape({
  name: 'lake-fog-bank',
  about: 'A billowing bank of lake mist with a clearing hole the sun burns through.',
  params: { open: 0.6, thick: 1, drift: 1, phase: 0 },
  glsl: `float bankBlob(vec2 q, vec2 c, vec2 r) {
  return (length((q - c) / r) - 1.0) * min(r.x, r.y);
}
float bankJoin(float a, float b) {
  float h = max(0.11 - abs(a - b), 0.0);
  return min(a, b) - h * h / 0.44;
}
float bankBox(vec2 q, vec2 c, vec2 ext, float rr) {
  vec2 e = abs(q - c) - ext + rr;
  return length(max(e, 0.0)) + min(max(e.x, e.y), 0.0) - rr;
}
vec4 shape(vec2 uv) {
  float t = 6.2831853 * (U + p_phase);
  float open = clamp(p_open, 0.0, 1.0);
  float thick = clamp(p_thick, 0.2, 2.0);
  vec2 p = uv;
  p.y -= 0.16 * open;
  vec2 drift = vec2(0.06 * p_drift * sin(t), 0.03 * (0.5 - 0.5 * cos(t)));
  vec2 np = p * vec2(2.5, 2.0) + drift + vec2(p_phase * 6.0, 2.7);
  float n1 = fbm(np);
  float n2 = fbm(np * 2.1 + 4.3);
  float rH = 0.28 + 0.12 * thick;
  float d = bankBox(p, vec2(0.0, -0.42), vec2(0.64, 0.2), 0.16);
  d = bankJoin(d, bankBlob(p, vec2(-0.42, -0.3), vec2(0.25, rH)));
  d = bankJoin(d, bankBlob(p, vec2(-0.17, -0.18), vec2(0.28, rH * 1.15)));
  d = bankJoin(d, bankBlob(p, vec2(0.19, -0.2), vec2(0.27, rH * 1.08)));
  d = bankJoin(d, bankBlob(p, vec2(0.44, -0.34), vec2(0.25, rH * 0.95)));
  d += 0.14 * (n1 - 0.5) + 0.05 * (n2 - 0.5);
  float gapW = 0.14 + 0.84 * open;
  float gx = abs(p.x - 0.06 * (n1 - 0.5)) / gapW + 0.22 * (n2 - 0.5);
  float burn = (1.0 - smoothstep(0.5, 1.2, gx)) * (0.35 + 0.65 * open);
  float crest = smoothstep(-0.72, -0.22, p.y);
  float rim = smoothstep(0.42, 0.85, gx) * (1.0 - smoothstep(0.9, 1.3, gx));
  if (EDGE < 0.2) {
    float sdGap = (gx - 0.6) * gapW * 0.5;
    float sd = max(d, sdGap);
    vec3 fc = mix(c0, c1, clamp(0.18 + crest * 0.7 + rim * 0.45 + 0.25 * n1, 0.0, 1.0));
    return vec4(inked(fc, sd), fillw(sd, 0.3));
  }
  float body = 1.0 - smoothstep(-0.08, 0.18, d);
  float dens = clamp(body * (1.0 - burn) * (0.68 + 0.5 * n1), 0.0, 1.0);
  vec3 col = mix(c0, c1, clamp(0.15 + 0.55 * crest + 0.75 * rim + 0.22 * n1, 0.0, 1.0));
  return vec4(col, dens * 0.56);
}`,
});
