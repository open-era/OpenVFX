import { defineShape } from '../core/define.ts';

// A radiant corona of light and short lashes around the hovering eye.
export const eyeAura = defineShape({
  name: 'tracking-eye-aura',
  about: 'A soft corona and short radiating lashes around a glowing eye.',
  params: { spin: 0, rays: 16, flat: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x) + U * 6.2831853 * p_spin + PLAY * 6.2831853;
  float cell = fract(ang * p_rays / 6.2831853) - 0.5;
  float across = abs(cell) * (6.2831853 / max(p_rays, 1.0)) * r;
  float rayHalf = mix(0.030, 0.012, smoothstep(0.55, 0.95, r));
  float rayD = max(max(across - rayHalf, r - 0.95), 0.60 - r);
  float rays = fillw(rayD, 0.35);
  if (p_flat > 0.5) {
    return vec4(mix(c1, c2, rays), rays);
  }
  float haloA = halo(r, 1.0) * 0.48;
  float ring = stroke(r - 0.58, 0.055) * 0.78;
  vec3 rgb = mix(c0, c1, smoothstep(0.20, 0.95, r));
  rgb = mix(rgb, c2, max(rays, ring));
  return vec4(rgb, clamp(haloA + rays * 0.85 + ring * 0.7, 0.0, 1.0));
}`,
});

// The glowing face of the eye: iris, dark pupil that slides toward the target and a catchlight.
export const eyeLens = defineShape({
  name: 'tracking-eye-lens',
  about: 'A glowing iris disc with a dark pupil that shifts off centre toward the tracked point.',
  params: { gx: 0, gy: 0, pulse: 1, flat: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = vec2(p_gx, p_gy);
  vec2 d = uv - p;
  float r = length(uv);
  float pr = length(d * vec2(1.0, 1.24));
  float disc = fillw(r - 0.86, 0.55);
  float pupil = fillw(pr - 0.38, 0.5);
  float ring = stroke(pr - 0.51, 0.05);
  float glint = fillw(length(uv - vec2(p_gx - 0.15, p_gy + 0.19)) - 0.085, 0.5);
  float flutes = 0.5 + 0.5 * sin(atan(uv.y - p_gy, uv.x - p_gx) * 18.0 + r * 7.0);
  float rimDark = stroke(r - 0.84, 0.07);
  vec3 irisCol = mix(c1, c0, smoothstep(0.06, 0.88, r));
  irisCol = mix(irisCol, c2, 0.24 * flutes * smoothstep(0.14, 0.54, pr) * (1.0 - smoothstep(0.58, 0.82, r)));
  if (p_flat > 0.5) {
    vec3 rgb = mix(irisCol, c2, max(ring, glint));
    rgb = mix(rgb, irisCol * 0.14, pupil);
    rgb = mix(rgb, irisCol * 0.20, rimDark * disc);
    return vec4(rgb, max(disc, glint));
  }
  float haloA = halo(r, 1.0) * 0.34 * (1.0 - disc);
  vec3 rgb = mix(irisCol, c2, max(ring, glint));
  rgb = mix(rgb, irisCol * 0.14, pupil);
  rgb = mix(rgb, irisCol * 0.20, rimDark * disc);
  float a = clamp(disc * (0.78 + 0.22 * p_pulse) + max(ring, glint) + haloA, 0.0, 1.0);
  return vec4(rgb, a);
}`,
});

// A tapered cone of light from the eye down to the tracked ground point.
export const gazeBeam = defineShape({
  name: 'tracking-eye-gaze',
  about: 'A tapered cone of light from the eye to the tracked point, with a bright core and a travelling pulse.',
  params: { spread: 0.78, flow: 1, flat: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float t = clamp((uv.x + 1.0) * 0.5, 0.0, 1.0);
  float taper = 1.0 - smoothstep(0.80, 0.94, t);
  float w = mix(0.06, p_spread, pow(t, 0.82)) * taper;
  float y = abs(uv.y);
  float d = y - w;
  float coreD = y - w * 0.48;
  float across = clamp(y / max(w, 0.001), 0.0, 1.0);
  float rise = smoothstep(0.03, 0.11, t);
  float wave = 0.74 + 0.26 * sin(t * 12.56637 - U * 12.56637 * p_flow + PLAY * 3.0);
  if (p_flat > 0.5) {
    float a = fillw(d, 0.8) * step(0.001, taper) * step(0.001, t - 0.035) * step(t, 0.999);
    float core = fillw(coreD, 0.8);
    vec3 rgb = mix(mix(c0, c1, smoothstep(0.2, 0.95, across)), c2, core);
    return vec4(rgb, a);
  }
  float cover = fillw(d, 0.85) * rise;
  float core = fillw(coreD, 0.85) * rise;
  float soft = EDGE * halo(max(d, 0.0), 0.20) * taper * rise * 0.75;
  float body = cover * (0.32 + 0.36 * (1.0 - across)) * wave;
  float hot = core * (0.78 + 0.22 * wave);
  vec3 rgb = mix(c0, c1, smoothstep(0.0, 0.82, across));
  rgb = mix(rgb, c2, clamp(hot * 1.1, 0.0, 1.0));
  return vec4(rgb, clamp(body + hot + soft, 0.0, 1.0));
}`,
});

// The lock-on reticle that lies on the floor around the tracked point.
export const trackReticle = defineShape({
  name: 'tracking-eye-reticle',
  about: 'A lock-on reticle of broken rings, corner ticks and a soft pool lying on the ground.',
  params: { spin: 1, flat: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x) + U * 6.2831853 * p_spin + PLAY * 6.2831853;
  float q4 = fract(ang / 1.5707963);
  float gap4 = smoothstep(0.12, 0.22, q4) * (1.0 - smoothstep(0.90, 1.0, q4));
  float outer = stroke(r - 0.80, 0.065) * gap4;
  float q12 = fract(ang / 0.5235988);
  float dash12 = smoothstep(0.18, 0.28, q12) * (1.0 - smoothstep(0.90, 1.0, q12));
  float inner = stroke(r - 0.48, 0.042) * dash12;
  float diag = abs(q4 - 0.5);
  float tick = fillw(max(max(0.58 - r, r - 0.72), diag * 1.5707963 * r - 0.042), 0.5);
  float core = fillw(r - 0.13, 0.7);
  if (p_flat > 0.5) {
    float a = max(max(outer, inner), max(tick, core));
    vec3 rgb = mix(c1, c0, max(inner, tick));
    rgb = mix(rgb, c2, core);
    return vec4(rgb, a);
  }
  float pool = halo(r, 1.0) * 0.30;
  float lines = max(max(outer, inner), tick);
  vec3 rgb = mix(c0, c1, clamp(pool * 1.2 + lines * 0.75, 0.0, 1.0));
  rgb = mix(rgb, c2, core);
  return vec4(rgb, clamp(max(lines, core) + pool, 0.0, 1.0));
}`,
});
