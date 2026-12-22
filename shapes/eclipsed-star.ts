import { defineShape } from '../core/define.ts';

/** The corona around an eclipsed star: a broken hot ring, wispy radial streamers and a faint outer halo. */
export const eclipseCorona = defineShape({
  name: 'eclipse-corona',
  about: 'An uneven glowing ring around an eclipsed star with wispy radial streamers fading into a soft outer halo.',
  params: { inner: 0.32, phase: 0, wisp: 0.62, flare: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float ph = p_phase * 6.2831853;
  float turn = ang / 6.2831853;
  float folds = fbm(vec2(turn * 11.0 + PLAY * 9.0, r * 3.4 - p_phase * 2.0 + PLAY * 4.0));
  float streaks = clamp(folds * 1.65 - 0.3, 0.0, 1.0) * p_wisp;
  float rays = 0.58 + 0.42 * sin(ang * 6.0 + folds * 4.0 + ph * 2.0 + PLAY * 5.0);
  float ringR = p_inner + 0.03;
  float ringW = 0.045 + 0.018 * sin(ang * 3.0 + ph + PLAY * 6.0);
  float ring = halo(abs(r - ringR), ringW) * (0.68 + 0.32 * sin(ang * 2.0 - ph * 2.0 + PLAY * 4.0));
  float body = smoothstep(p_inner - 0.02, p_inner + 0.06, r) * pow(clamp(1.0 - (r - p_inner) / 0.54, 0.0, 1.0), 1.55);
  float outer = pow(clamp(1.0 - r / 0.98, 0.0, 1.0), 2.1);
  float a = max(ring, body * (0.32 + 0.68 * streaks) * (0.6 + 0.4 * rays));
  a = max(a, outer * (0.25 + 0.55 * streaks) * 0.72);
  vec3 col = mix(c0, c1, smoothstep(p_inner + 0.05, p_inner + 0.5, r));
  col = mix(col, c2, clamp(ring * 0.95 + streaks * 0.42 * (1.0 - smoothstep(p_inner + 0.1, p_inner + 0.36, r)), 0.0, 1.0));
  if (EDGE < 0.2) {
    float aa = max(0.008, PIXEL * 0.55);
    float reach = p_inner + 0.08 + 0.34 * streaks * (0.5 + 0.5 * rays);
    float bodyA = (1.0 - smoothstep(-aa, aa, r - reach)) * smoothstep(p_inner - 0.03 - aa, p_inner - 0.03 + aa, r);
    float band = abs(r - (p_inner + 0.036)) - max(0.028, PIXEL * 0.5);
    float ringA = 1.0 - smoothstep(-aa, aa, band);
    a = max(bodyA, ringA);
    col = mix(c0, c1, smoothstep(p_inner + 0.05, p_inner + 0.2, r));
    col = mix(col, c2, ringA);
  }
  a *= p_flare * (1.0 - smoothstep(0.9, 1.0, r));
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});

/** The bright face of a star: a hot core with a grainy surface and a glowing limb. */
export const eclipseStar = defineShape({
  name: 'eclipse-star',
  about: 'A bright stellar disc shading from a hot core through the main colour to a glowing limb.',
  params: { phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d = r - 0.8;
  float ph = p_phase * 6.2831853;
  vec2 flow = vec2(cos(ph), sin(ph)) * 0.35;
  float grain = fbm(uv * 5.2 + flow + PLAY * 11.0);
  vec3 face = mix(c0, c1, smoothstep(0.05, 0.62, r));
  face = mix(face, c1, (grain - 0.5) * 0.3);
  float limb = smoothstep(0.58, 0.8, r);
  face = mix(face, c2, limb * 0.8);
  float rim = halo(abs(r - 0.785), 0.055);
  face = mix(face, c2, rim * 0.65);
  float a = fillw(d, 0.26);
  if (EDGE < 0.2) {
    float aa = max(0.008, PIXEL * 0.55);
    face = mix(c0, c1, smoothstep(0.34 - aa, 0.34 + aa, r));
    face = mix(face, c2, smoothstep(0.66 - aa, 0.66 + aa, r));
    face = mix(face, c0, (1.0 - smoothstep(-aa, aa, abs(r - 0.78) - 0.035)) * 0.9);
  }
  return vec4(inked(face, d), a);
}`,
});

/** The dark eclipsing body: a disc of shadow with a thin lit rim, drawn over the star's face. */
export const eclipseShadow = defineShape({
  name: 'eclipse-shadow',
  about: 'A dark eclipsing disc with a thin lit rim that drifts slowly across the face of the star.',
  params: { phase: 0, drift: 0.07 },
  glsl: `vec4 shape(vec2 uv) {
  float ph = p_phase * 6.2831853 + PLAY * 6.2831853;
  vec2 c = vec2(cos(ph), sin(ph) * 0.72) * p_drift;
  float r = length(uv - c);
  float d = r - 0.8;
  float rim = halo(abs(d + 0.04), 0.055);
  vec3 body = mix(c0, c1, rim * 0.75);
  body = mix(body, c2, rim * rim * 0.45);
  float a = fillw(d, 0.16);
  if (EDGE < 0.2) {
    float aa = max(0.008, PIXEL * 0.55);
    float rimA = 1.0 - smoothstep(-aa, aa, abs(r - 0.762) - 0.03);
    body = mix(c0, c1, rimA);
    body = mix(body, c2, (1.0 - smoothstep(-aa, aa, abs(r - 0.762) - 0.012)) * 0.8);
  }
  return vec4(inked(body, d), a);
}`,
});

/** A band of tilted shimmering stripes crossing a star, pulsing along their length. */
export const shimmerStripes = defineShape({
  name: 'shimmer-stripes',
  about: 'A band of tilted light stripes crossing a disc, rippling and pulsing along their length with shimmering highlights.',
  params: { bands: 4, width: 0.4, tilt: -0.42, wobble: 0.38, shimmer: 1, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = rot2(p_tilt) * uv;
  float ph = p_phase * 6.2831853;
  float folds = fbm(vec2(q.x * 1.3 + PLAY * 7.0, p_phase * 2.0 + PLAY * 3.0)) - 0.5;
  float sway = sin(q.x * 2.8 + ph + PLAY * 4.0);
  float y = q.y + (folds * 1.8 + sway * 0.9) * 0.1 * p_wobble;
  float span = 0.46;
  float v = (y + span) * p_bands * 0.5 / span;
  float id = floor(v);
  float s = abs(fract(v) - 0.5) * 2.0;
  float env = 1.0 - smoothstep(0.72, 0.98, length(vec2(q.x / 0.62, y / span)));
  float wave = 0.5 + 0.5 * sin(q.x * 5.0 - ph * 2.0 + id * 1.7 + PLAY * 6.0);
  float glint = pow(wave, 1.6 + 1.4 * p_shimmer);
  float glow = mix(0.6, 1.0, clamp(p_shimmer * 0.5, 0.0, 1.0)) * (0.55 + 0.45 * glint);
  float hi = 0.8 + 0.2 * sin(id * 2.3 + PLAY * 9.0);
  float stripe = 1.0 - smoothstep(p_width - 0.2, p_width, s);
  float parity = step(0.5, fract(id * 0.5 + 0.75 + PLAY));
  vec3 col = mix(c0, c1, parity);
  col = mix(col, c2, clamp(glint * 0.85 + 0.08, 0.0, 1.0));
  float a = stripe * env * glow * hi;
  if (EDGE < 0.2) {
    float aa = max(0.008, PIXEL * 0.55);
    float crisp = 1.0 - smoothstep(p_width - aa, p_width + aa, s);
    float dEnv = length(vec2(q.x / 0.64, y / (span + 0.03))) - 1.0;
    float bound = 1.0 - smoothstep(-aa, aa, dEnv * 0.5);
    col = mix(col, c2, step(0.7, wave));
    a = crisp * bound;
  }
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});
