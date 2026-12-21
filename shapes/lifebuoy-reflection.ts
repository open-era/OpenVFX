import { defineShape } from '../core/index.ts';

// All three shapes share one ground-plane layout: uv spans the water patch, whose half-size is p_ring's
// reference. The buoy floats above the patch centre at p_lift; its reflection is slipped lower and squashed.
export const lifebuoyWater = defineShape({
  name: 'lifebuoy-water',
  about: 'A rippling water patch with a broken orange mirror of the floating ring.',
  params: { pass: 0, waves: 5, chop: 0.12, ring: 0.4, band: 0.105, arcs: 5, refY: -0.12, squash: 0.9, cycles: 2, seed: 0, lift: 0.1 },
  glsl: `vec4 shape(vec2 uv) {
  float t = U * 6.2831853 * p_cycles;
  float sd = p_seed * 6.2831853;
  float a = atan(uv.y, uv.x + 0.0001);
  float r = length(uv);
  if (p_pass < 0.5) {
    float shore = r - (0.935 - 0.022 * sin(a * 5.0 + sd) - 0.014 * sin(a * 8.0 - sd * 2.0) - 0.008 * sin(a * 12.0 + sd));
    float phase = uv.y * p_waves * 3.1 + uv.x * 1.4 + 0.35 * sin(uv.x * 2.4 + sd + t);
    float bands = 0.5 + 0.5 * sin(phase + t);
    float fine = 0.5 + 0.5 * sin(phase * 2.1 - uv.x * 1.8 + sd * 1.3 + t * 2.0);
    vec2 bc = uv - vec2(0.0, p_lift);
    float rb = length(bc);
    float rip = rb * p_waves * 4.0 - t * 2.0 + 0.5 * sin(a * 3.0 + sd);
    float ripple = 0.5 + 0.5 * sin(rip);
    float tone = clamp(0.12 + 0.28 * bands + 0.12 * fine + 0.24 * ripple * smoothstep(0.18, 0.85, r), 0.0, 1.0);
    vec3 water = mix(c0 * 0.42, mix(c0 * 0.70, c1, 0.16 + 0.24 * bands), tone);
    float crest = smoothstep(0.72, 0.96, 0.5 + 0.5 * sin(rip + 0.9));
    water = mix(water, c2, 0.34 * crest * smoothstep(0.28, 0.62, r));
    float glint = smoothstep(0.78, 0.99, bands) * smoothstep(0.5, 0.95, fine) * smoothstep(0.25, 0.6, r);
    water = mix(water, c2, 0.45 * glint);
    vec2 sc = uv - vec2(0.0, p_lift - 0.03);
    float sr = length(vec2(sc.x, sc.y / 0.80));
    float shade = fillw(sr - p_ring * 0.96, 0.40);
    water = mix(water, c0 * 0.20, clamp(shade * 0.72, 0.0, 1.0));
    float lip = fillw(abs(shore + 0.024) - 0.011, 0.05);
    water = mix(water, mix(c0 * 0.45, c1, 0.35), 0.65 * lip);
    return vec4(inked(water, shore), fillw(shore, 0.22));
  }
  vec2 q = uv - vec2(0.0, p_refY);
  q.y /= p_squash;
  float qr = length(q);
  float qa = atan(q.y, q.x + 0.0001);
  float wave = sin(qr * p_waves * 6.0 - t * 2.0 + qa * 2.0 + sd);
  float chop2 = sin(qr * p_waves * 11.0 + qa * 3.0 + t + sd * 0.7);
  float rr = qr + p_chop * (0.62 * wave + 0.34 * chop2);
  float wmod = 0.68 + 0.32 * sin(qa * 2.0 + wave + t);
  float d = abs(rr - p_ring * 1.08) - p_band * wmod * 0.5;
  float arc = sin(qa * p_arcs + 1.5 * wave + t + sd);
  float gaps = smoothstep(-0.10, 0.08, arc);
  float slices = smoothstep(-0.08, 0.10, chop2 + 0.25 * wave);
  float cover = fillw(d, 0.16) * gaps * slices;
  float shine = fillw(d + p_band * 0.24, 0.10) * smoothstep(0.05, 0.65, wave);
  vec3 col = mix(c1, c0, 0.35 + 0.55 * (0.5 + 0.5 * wave));
  col = mix(col, c2, 0.80 * shine);
  return vec4(col, cover * 0.96);
}`,
});

export const lifebuoyRing = defineShape({
  name: 'lifebuoy-ring',
  about: 'A floating orange life ring with pale reflective bands and a grab rope, seen on the water.',
  params: { inner: 0.52, bands: 4, turn: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x + 0.0001) + p_turn;
  float outer = 0.82;
  float inner = outer * p_inner;
  float mid = 0.5 * (outer + inner);
  float tube = max(0.001, 0.5 * (outer - inner));
  float d = max(r - outer, inner - r);
  float ropeD = r - (outer + 0.072 + 0.010 * sin(a * 4.0 + p_turn * 2.0));
  float rope = stroke(ropeD, 0.020);
  if (d > 0.06 && rope < 0.001) return vec4(0.0);
  float tc = clamp((r - mid) / tube, -1.0, 1.0);
  float h = sqrt(max(0.0, 1.0 - tc * tc));
  vec2 dir = uv / max(r, 0.0001);
  float facing = dot(dir, vec2(-0.45, 0.89));
  float lit = clamp(0.50 + 0.50 * (0.70 * h + 0.36 * tc * facing), 0.0, 1.0);
  float spec = pow(clamp(h * (0.55 + 0.45 * facing), 0.0, 1.0), 8.0);
  vec3 col = mix(c1, c0, lit);
  col = mix(col, c2, 0.48 * spec);
  float n = max(1.0, floor(p_bands + 0.5));
  float seg = fract(a / 6.2831853 * n + 0.125);
  float off = abs(seg - 0.5);
  float band = 1.0 - smoothstep(0.095, 0.118, off);
  vec3 pale = mix(c1, c2, 0.35 + 0.65 * lit);
  col = mix(col, pale, band * 0.95);
  float stitch = 1.0 - smoothstep(0.0, 0.020, abs(off - 0.108));
  col = mix(col, c1, 0.55 * stitch);
  float base = smoothstep(0.35, 1.0, abs(tc)) * 0.30;
  col = mix(col, c1, base);
  vec3 body = inked(col, d);
  vec3 ropeCol = mix(c1, c0, 0.42);
  vec3 outCol = mix(body, ropeCol, rope);
  float cover = max(fillw(d, 0.18), rope);
  return vec4(outCol, cover);
}`,
});

export const lifebuoyRipple = defineShape({
  name: 'lifebuoy-ripple',
  about: 'A broken concentric ripple crest spreading out from the floating ring.',
  params: { progress: 0, ring: 0.4, reach: 0.86, lift: 0.1, thick: 0.026, arcs: 3, cycles: 2, seed: 0, wobble: 0.02 },
  glsl: `vec4 shape(vec2 uv) {
  float t = U * 6.2831853 * p_cycles;
  float sd = p_seed * 6.2831853;
  vec2 q = uv - vec2(0.0, p_lift);
  float r = length(q);
  float a = atan(q.y, q.x + 0.0001);
  float u = clamp(p_progress, 0.0, 1.0);
  float ease = pow(u, 0.72);
  float rr = mix(p_ring * 1.06, p_reach, ease);
  rr += p_wobble * (1.0 + 1.5 * u) * (sin(a * 5.0 + sd + t) + 0.55 * sin(a * 2.0 - t));
  float w = p_thick * (0.38 + 0.62 * (1.0 - u)) * sin(3.141593 * u);
  float arc = sin(a * p_arcs + sd + t + 1.5 * sin(a * 2.0 - t));
  float broken = smoothstep(-0.35, 0.10, arc);
  float fadeW = smoothstep(0.0, 0.14, sin(3.141593 * u));
  float crest = 0.5 + 0.5 * sin(a * 2.0 + t + sd);
  vec3 col = mix(c1, c0, 0.35 + 0.65 * crest);
  float alpha = stroke(r - rr, max(w, 1e-4)) * broken * fadeW;
  return vec4(col, alpha);
}`,
});
