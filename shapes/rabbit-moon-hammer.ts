// Shapes for cosmic.rabbit-moon-hammer: a cratered moon, its face ripples, ground rings, a rabbit figure and a mallet.
import { defineShape } from '../core/define.ts';

/** A cratered moon disc with lunar seas, a shaded limb, a wobble rotation and a strike flash. */
export const moonFace = defineShape({
  name: 'rabbit-moon-face',
  about: 'A cratered moon disc with shaded seas, a lit limb and a flash at the strike.',
  params: { radius: 0.9, tilt: 0, flash: 0, salt: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = rot2(p_tilt) * (uv * 1.1);
  float r = length(q);
  float d = r - p_radius;
  float soft = step(0.2, EDGE);
  float rr = max(p_radius, 0.001);
  vec2 u = q / rr;
  float lit = clamp(0.5 + 0.5 * dot(u, vec2(-0.55, 0.82)), 0.0, 1.0);
  lit = mix(floor(lit * 2.999) / 2.0, lit, soft);
  vec2 sp = u + vec2(p_salt * 0.37, p_salt * 0.19);
  float sea = smoothstep(0.44, 0.66, fbm(sp * 1.9 + vec2(1.7, 4.3)));
  float cr = 0.0;
  float rim = 0.0;
  float d1 = length(u - vec2(0.32, 0.26)) - 0.19;
  cr = max(cr, fillw(d1, 0.2));
  rim = max(rim, stroke(d1, 0.016));
  float d2 = length(u - vec2(-0.27, 0.30)) - 0.12;
  cr = max(cr, fillw(d2, 0.14));
  rim = max(rim, stroke(d2, 0.013));
  float d3 = length(u - vec2(0.06, -0.36)) - 0.16;
  cr = max(cr, fillw(d3, 0.17));
  rim = max(rim, stroke(d3, 0.014));
  float d4 = length(u - vec2(-0.35, -0.23)) - 0.10;
  cr = max(cr, fillw(d4, 0.12));
  rim = max(rim, stroke(d4, 0.012));
  float d5 = length(u - vec2(0.46, -0.10)) - 0.085;
  cr = max(cr, fillw(d5, 0.10));
  rim = max(rim, stroke(d5, 0.011));
  float edgeMask = fillw(r - p_radius + 0.02, 0.35);
  cr *= edgeMask;
  rim *= edgeMask;
  vec3 col = mix(c0, c1, 0.82 * smoothstep(0.45, 1.0, lit));
  col *= mix(0.70, 1.0, smoothstep(0.05, 0.85, lit));
  float maria = mix(step(0.5, sea), sea, soft);
  col = mix(col, c2, 0.62 * maria);
  float bowl = mix(step(0.5, cr), cr, soft);
  col = mix(col, c2, 0.55 * bowl);
  float ring = mix(step(0.5, rim), rim, soft);
  col = mix(col, c1, 0.6 * ring * (1.0 - 0.6 * bowl));
  float fl = clamp(p_flash, 0.0, 1.0);
  col = clamp(mix(col, c1, 0.55 * fl) + col * 0.25 * fl, 0.0, 1.0);
  float glow = soft * 0.5 * halo(max(d, 0.0), 0.07) * (0.65 + 0.6 * fl);
  float body = fillw(d, 0.45);
  float a = max(body, glow * (1.0 - body));
  return vec4(inked(col, d), a);
}`,
});

/** Concentric ripples travelling across the moon face from the strike point, clipped to the disc. */
export const moonRipples = defineShape({
  name: 'rabbit-moon-ripples',
  about: 'Rings of light expanding across a disc from an off-centre strike point.',
  params: { radius: 0.9, sx: -0.7, sy: -0.16, front: 0.06, gap: 0.21, count: 3, width: 0.036, reach: 1.66 },
  glsl: `vec4 shape(vec2 uv) {
  float soft = step(0.2, EDGE);
  vec2 q = uv * 1.1;
  float r = length(q);
  float disc = fillw(r - p_radius, 0.5);
  vec2 src = vec2(p_sx, p_sy);
  float dist = length(q - src);
  float band = 0.0;
  float hot = 0.0;
  float glow = 0.0;
  for (int i = 0; i < 5; i++) {
    if (float(i) < p_count) {
      float ri = p_front - float(i) * p_gap;
      float life = clamp(1.0 - ri / p_reach, 0.0, 1.0);
      if (ri > 0.0 && life > 0.0) {
        float born = smoothstep(0.0, 0.08, ri);
        float w = p_width * (0.22 + 0.78 * life) * born;
        float d = dist - ri;
        float ad = abs(d);
        float b = stroke(d, w);
        float h = clamp(1.0 - ad / max(w, 0.0001), 0.0, 1.0);
        float g = halo(ad, w * 4.0 + 0.05) * life * born;
        band = max(band, b);
        hot = max(hot, h * b);
        glow = max(glow, g);
      }
    }
  }
  hot = mix(step(0.45, hot), hot, soft);
  vec3 col = mix(c0, c2, hot);
  col = mix(col, c1, clamp(soft * glow * 1.1, 0.0, 0.55));
  float a = disc * max(band, soft * 0.55 * glow);
  return vec4(col, a);
}`,
});

/** Concentric shock rings spreading outward on the ground and thinning before the rim. */
export const groundRipple = defineShape({
  name: 'rabbit-moon-ground',
  about: 'A train of expanding circular rings on the ground, each thinning as it reaches the rim.',
  params: { radius: 0.94, front: 0.05, gap: 0.155, count: 3, width: 0.045 },
  glsl: `vec4 shape(vec2 uv) {
  float soft = step(0.2, EDGE);
  float r = length(uv);
  float disc = fillw(r - p_radius, 0.5);
  float band = 0.0;
  float hot = 0.0;
  float glow = 0.0;
  for (int i = 0; i < 5; i++) {
    if (float(i) < p_count) {
      float ri = p_front - float(i) * p_gap;
      float life = clamp(1.0 - ri / p_radius, 0.0, 1.0);
      if (ri > 0.0 && life > 0.0) {
        float born = smoothstep(0.0, 0.09, ri);
        float w = p_width * pow(life, 0.62) * born;
        float d = r - ri;
        float ad = abs(d);
        float b = stroke(d, w) * mix(step(0.06, life), 1.0, soft);
        float h = clamp(1.0 - ad / max(w, 0.0001), 0.0, 1.0);
        float g = halo(ad, w * 4.0 + 0.06) * life * born;
        band = max(band, b);
        hot = max(hot, h * b);
        glow = max(glow, g);
      }
    }
  }
  hot = mix(step(0.45, hot), hot, soft);
  vec3 col = mix(c0, c2, hot);
  col = mix(col, c1, clamp(soft * glow * 0.9, 0.0, 0.5));
  float a = disc * max(band, soft * 0.5 * glow);
  return vec4(col, a);
}`,
});

/** A side-on rabbit figure with upright ears, a round body and an arm reaching to the mallet pivot. */
export const rabbitFigure = defineShape({
  name: 'rabbit-moon-rabbit',
  about: 'A side-view rabbit with long ears, feet, a round belly and a reaching arm, leaning as it swings.',
  params: { lean: 0, ear: 0 },
  glsl: `float sdEll(vec2 p, vec2 c, vec2 r, float a) {
  vec2 q = rot2(-a) * (p - c);
  return (length(q / r) - 1.0) * min(r.x, r.y);
}
float sdSeg(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}
vec4 shape(vec2 uv) {
  float soft = step(0.2, EDGE);
  vec2 q = uv * 1.12;
  vec2 hq = q - vec2(p_lean * 0.12, 0.0);
  float e1a = 0.18 + p_ear;
  float e2a = 0.02 + p_ear * 0.8;
  float d = sdEll(q, vec2(-0.08, -0.34), vec2(0.42, 0.50), 0.0);
  d = min(d, sdEll(q, vec2(-0.56, -0.44), vec2(0.17, 0.17), 0.0));
  d = min(d, sdEll(q, vec2(-0.26, -0.80), vec2(0.25, 0.12), 0.0));
  d = min(d, sdEll(q, vec2(0.18, -0.80), vec2(0.27, 0.12), 0.0));
  d = min(d, sdEll(hq, vec2(0.22, 0.16), vec2(0.30, 0.30), 0.0));
  d = min(d, sdEll(hq, vec2(0.43, 0.06), vec2(0.19, 0.14), 0.0));
  d = min(d, sdEll(hq, vec2(-0.02, 0.56), vec2(0.115, 0.36), e1a));
  d = min(d, sdEll(hq, vec2(0.20, 0.58), vec2(0.10, 0.33), e2a));
  d = min(d, sdSeg(q, vec2(0.16, -0.12), vec2(0.78, 0.10), 0.115, 0.085));
  d = min(d, length(q - vec2(0.78, 0.10)) - 0.11);
  float shade = clamp(0.55 - 0.75 * q.x - 0.25 * q.y + 0.15 * q.x * q.x, 0.0, 1.0);
  shade = mix(floor(shade * 2.999) / 2.0, shade, soft);
  vec3 col = mix(c0, c1, 0.7 * shade);
  float belly = fillw(sdEll(q, vec2(0.06, -0.32), vec2(0.22, 0.32), 0.0), 0.25);
  col = mix(col, c2, 0.72 * belly);
  float in1 = fillw(sdEll(hq, vec2(-0.02, 0.58), vec2(0.052, 0.25), e1a), 0.15);
  float in2 = fillw(sdEll(hq, vec2(0.20, 0.60), vec2(0.044, 0.22), e2a), 0.15);
  col = mix(col, c2, 0.78 * max(in1, in2));
  float tail = fillw(sdEll(q, vec2(-0.56, -0.44), vec2(0.17, 0.17), 0.0), 0.2);
  col = mix(col, c2, 0.45 * tail);
  float eye = fillw(length(hq - vec2(0.37, 0.19)) - 0.052, 0.09);
  float glint = fillw(length(hq - vec2(0.386, 0.206)) - 0.017, 0.04);
  float nose = fillw(length(hq - vec2(0.585, 0.07)) - 0.03, 0.06);
  col = mix(col, INK, 0.95 * eye);
  col = mix(col, c2, 0.95 * glint);
  col = mix(col, INK, 0.9 * nose);
  col = inked(col, d);
  return vec4(col, fillw(d, 0.65));
}`,
});

/** A wooden mallet with a banded metal head, the pivot at its grip and the head along +x. */
export const hammerProp = defineShape({
  name: 'rabbit-moon-hammer',
  about: 'A wooden handle with a banded metal mallet head, drawn from its grip out to the head.',
  params: { glint: 0 },
  glsl: `float sdBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
float sdSeg(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}
vec4 shape(vec2 uv) {
  float soft = step(0.2, EDGE);
  vec2 q = uv * 1.18;
  float dh = sdSeg(q, vec2(-0.04, 0.0), vec2(0.70, 0.0), 0.065, 0.055);
  float dm = sdBox(q - vec2(0.80, 0.0), vec2(0.15, 0.33), 0.065);
  float d = min(dh, dm);
  float hband = mix(step(0.015, q.y), smoothstep(-0.01, 0.06, q.y), soft);
  vec3 handle = mix(c0, c1, 0.3 + 0.4 * hband);
  float grip = fillw(abs(fract((q.x + 0.04) * 5.5) - 0.5) - 0.16, 0.25) * fillw(dh, 0.12);
  handle = mix(handle, c0 * 0.6, 0.45 * grip);
  float hs = clamp(0.5 + q.y / 0.66, 0.0, 1.0);
  hs = mix(floor(clamp(hs, 0.0, 0.999) * 3.0) / 2.0, hs, soft);
  vec3 metal = mix(c0, c1, smoothstep(0.10, 0.54, hs));
  metal = mix(metal, c2, 0.85 * smoothstep(0.62, 0.96, hs));
  float band = fillw(abs(abs(q.y) - 0.20) - 0.014, 0.1) * fillw(dm, 0.15);
  metal = mix(metal, c0 * 0.55, 0.5 * band);
  vec3 col = mix(handle, metal, fillw(dm, 0.35));
  float gl = clamp(p_glint, 0.0, 1.0);
  float glint = gl * (1.0 - smoothstep(0.02, 0.26, length((q - vec2(0.78, 0.15)) * vec2(1.0, 1.35))));
  col = mix(col, c2, glint);
  col = inked(col, d);
  return vec4(col, fillw(d, 0.55));
}`,
});
