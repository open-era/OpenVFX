// Shapes for a magnified protein changing shape under a microscope: the field of
// view, the eyepiece graticule, the lit pool on the slide, the 3D folded chain of
// residues, and the cloudy cytoplasm that surrounds it.
import { defineShape } from '../core/define.ts';

/** The round, lit field of view seen down an eyepiece: hot at the centre, cooler toward the rim. */
export const microscopeField = defineShape({
  name: 'microscope-field',
  about: 'A round illuminated microscope field: bright near the centre, cooler at the rim, with faint lens rings.',
  params: { rings: 2.4, phase: 0, bloom: 0.7 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d = r - 0.86;
  float t = clamp(r / 0.86, 0.0, 1.0);
  vec3 rgb = mix(c0, c1, smoothstep(0.18, 0.94, t));
  rgb = mix(rgb, c2, 0.12 * (1.0 - t));
  float wave = 0.5 + 0.5 * cos(t * 6.2831853 * p_rings + p_phase);
  rgb = mix(rgb, c2, wave * 0.09 * t);
  float cover = fillw(d, 0.86);
  float glowA = EDGE * p_bloom * halo(max(d, 0.0), 0.16);
  return vec4(inked(rgb, d), max(cover, glowA));
}`,
});

/** The eyepiece graticule: a thin measuring ring, gapped crosshair arms and four short ticks. */
export const microscopeReticle = defineShape({
  name: 'microscope-reticle',
  about: 'A microscope eyepiece reticle: a thin ring, a gapped crosshair and four cardinal ticks.',
  params: { gap: 0.34 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d = abs(r - 0.80) - 0.007;
  float armX = max(abs(uv.y) - 0.006, max(p_gap - abs(uv.x), abs(uv.x) - 0.76));
  float armY = max(abs(uv.x) - 0.006, max(p_gap - abs(uv.y), abs(uv.y) - 0.76));
  d = min(d, min(armX, armY));
  float tickX = max(abs(uv.x) - 0.055, abs(abs(uv.y) - 0.705) - 0.008);
  float tickY = max(abs(uv.y) - 0.055, abs(abs(uv.x) - 0.705) - 0.008);
  d = min(d, min(tickX, tickY));
  vec3 rgb = mix(c1, c0, clamp(0.30 + 0.36 * cos(r * 6.2831853), 0.0, 1.0));
  return vec4(rgb, stroke(d, 0.011));
}`,
});

/** A focused ring of condenser light on the glass slide beneath the specimen (use with space: 'ground'). */
export const slidePool = defineShape({
  name: 'protein-slide-pool',
  about: 'A bright ring of focused light on a glass slide with a soft pool inside it. Use with space: ground.',
  params: { ring: 0.62, width: 0.065, bloom: 0.8 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float t = clamp(r / 0.9, 0.0, 1.0);
  float ringD = abs(r - p_ring) - p_width * 0.5;
  float band = 1.0 - smoothstep(0.0, p_width * 1.4, abs(r - p_ring));
  vec3 rgb = mix(c2, c1, 0.5 + 0.5 * (1.0 - t));
  rgb = mix(rgb, c0, band);
  float ring = fillw(ringD, p_width + 0.08);
  float glowA = EDGE * p_bloom * halo(max(ringD, 0.0), 0.09);
  float softEdge = step(0.21, EDGE);
  float pool = softEdge * 0.1 * max(0.0, 1.0 - r * r / 0.81);
  return vec4(rgb, max(max(ring, glowA), pool));
}`,
});

/** A folded protein chain built in 3D from eight residues: compact globule to extended strand and back. */
export const proteinFold = defineShape({
  name: 'protein-fold',
  about: 'A folded protein chain of eight residues seen in depth, slowly opening from a compact fold into a strand and back.',
  params: { unfold: 0, yaw: 0, tilt: 0.42, bead: 0.185, blend: 0.15, phase: 0, swell: 0.2 },
  glsl: `vec3 beadAt(float k) {
  float a = k * 0.78539816 + p_phase * 1.6;
  vec3 fold = vec3(
    0.52 * cos(2.0 * a + 0.35) + 0.06,
    0.44 * sin(3.0 * a + 0.40),
    0.48 * cos(2.0 * a + 1.75));
  float t = k / 7.0;
  vec3 open = vec3(
    -0.70 + 1.40 * t,
    0.18 * sin(k * 1.15 + 0.70) + 0.04,
    0.26 * sin(k * 1.55 + 2.00));
  vec3 pos = mix(fold, open, p_unfold);
  pos += p_unfold * 0.10 * vec3(sin(k * 1.30 + 1.40), cos(k * 0.90 + 0.30), sin(k * 1.70 + 0.20));
  return pos;
}
vec3 beadView(vec3 p) {
  float cy = cos(p_yaw), sy = sin(p_yaw);
  vec3 q = vec3(p.x * cy + p.z * sy, p.y, -p.x * sy + p.z * cy);
  float ct = cos(p_tilt), st = sin(p_tilt);
  vec3 r = vec3(q.x, q.y * ct - q.z * st, q.y * st + q.z * ct);
  float f = 1.0 / (1.0 - r.z * 0.34);
  return vec3(r.x * f, r.y * f, r.z);
}
float sminD(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
vec4 shape(vec2 uv) {
  float d = 4.0;
  float best = 4.0;
  vec2 nearC = vec2(0.0);
  float nearZ = 0.0;
  vec2 prev = vec2(0.0);
  float prevZ = 0.0;
  for (int j = 0; j < 8; j++) {
    float k = float(j);
    vec3 s = beadView(beadAt(k));
    float sc = 1.0 + s.z * 0.30;
    float rad = p_bead * sc * (0.82 + 0.20 * sin(k * 2.37 + p_phase * 6.0));
    rad *= 1.0 + p_swell * 0.30 * sin(6.2831853 * U - k * 0.95 + p_phase * 6.0);
    if (j > 0) {
      vec2 ba = s.xy - prev;
      float h = clamp(dot(uv - prev, ba) / max(dot(ba, ba), 1e-4), 0.0, 1.0);
      float sd = length(uv - prev - ba * h) - p_bead * sc * 0.42;
      d = sminD(d, sd, p_blend * 0.75);
      if (sd < best) { best = sd; nearC = prev + ba * h; nearZ = mix(prevZ, s.z, h); }
    }
    float dd = length(uv - s.xy) - rad;
    d = sminD(d, dd, p_blend);
    if (dd < best) { best = dd; nearC = s.xy; nearZ = s.z; }
    prev = s.xy;
    prevZ = s.z;
  }
  vec2 dir = normalize(uv - nearC + vec2(1e-4, 1e-4));
  vec2 lDir = normalize(vec2(-0.55, 0.72));
  float diff = clamp(dot(dir, lDir) * 0.5 + 0.5, 0.0, 1.0);
  float zN = clamp(nearZ * 0.9 + 0.5, 0.0, 1.0);
  float mott = vnoise(uv * 11.0 + vec2(PLAY * 19.0, p_yaw * 0.6));
  float lit = clamp(0.60 * diff + 0.46 * zN + (mott - 0.5) * 0.16, 0.0, 1.0);
  float spec = pow(clamp(dot(dir, normalize(lDir + vec2(0.0, 0.5))), 0.0, 1.0), 18.0);
  vec3 rgb = mix(c2, c1, smoothstep(0.14, 0.72, lit));
  rgb = mix(rgb, c0, clamp(smoothstep(0.64, 0.94, lit) * 0.55 + spec * 0.85, 0.0, 1.0));
  float cover = fillw(d, 0.46);
  float glowA = EDGE * 0.5 * halo(max(d, 0.0), 0.17);
  vec3 outRgb = mix(c1, inked(rgb, d), cover);
  return vec4(outRgb, max(cover, glowA));
}`,
});

/** Soft cloudy cytoplasm around the specimen; also the ordinary fallback of the volume layer. */
export const proteinHaze = defineShape({
  name: 'protein-haze',
  about: 'A soft glowing cloud of suspended cytoplasm: billowing, faintly lit, dense at the core and feathered at the rim.',
  params: { swell: 0.2, light: 2.35, relief: 1 },
  glsl: `float hazeD(vec2 q) {
  vec2 p = q * 2.3 + vec2(PLAY * 29.0, PLAY * 43.0);
  p += 0.12 * vec2(sin(6.2831853 * U), cos(6.2831853 * U));
  return 0.62 * fbm(p) + 0.38 * vnoise(rot2(0.8) * p + 4.3);
}
vec4 shape(vec2 uv) {
  vec2 q = uv * (1.3 - 0.16 * p_swell);
  float n = hazeD(q);
  float h = 0.50 - dot(q, q) + (n - 0.47) * 0.95 * p_relief;
  float d = -h;
  vec2 l = vec2(cos(p_light), sin(p_light));
  float slope = (hazeD(q + l * 0.11) - n) * 2.4;
  float shade = clamp(0.52 + slope + dot(q, l) * 0.16, 0.0, 1.0);
  float s = 0.05 + EDGE * 0.28;
  vec3 rgb = mix(c2, mix(c1, c0, 0.14), smoothstep(0.24 - s, 0.24 + s, shade));
  rgb = mix(rgb, c0, smoothstep(0.74 - s, 0.74 + s, shade) * 0.48);
  return vec4(inked(rgb, d), fillw(d, 0.95));
}`,
});
