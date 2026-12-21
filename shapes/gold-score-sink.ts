// Shapes for the gold score sinking underwater effect.
import { defineShape } from '../core/define.ts';

/**
 * An elliptical ripple ring seen in perspective on a water surface. Draw it in a quad wider than it is tall
 * (size [rx, ry]) so the circle becomes a flat ellipse. `radius` is the ring's place across the quad and `width`
 * its band thickness, both in quad units: ramp radius outward while width thins to 0 and it vanishes by size
 * alone in every theme. c0 colours the inner rim, c1 the outer rim.
 */
export const surfaceRipple = defineShape({
  name: 'surface-ripple',
  about: 'An expanding elliptical ripple ring on water; radius and width are fractions of the quad, c0 inner rim and c1 outer rim.',
  params: { radius: 0.7, width: 0.16, bloom: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d = abs(r - p_radius) - p_width * 0.5;
  // Below a hair of thickness the ring is gone, so a width curve ending at 0 leaves nothing behind.
  float on = step(0.004, p_width);
  // The soft bloom stays well inside the quad so no part of the ring is cut by the quad's own edge.
  float a = max(fill(d), EDGE * 0.5 * p_bloom * halo(max(d, 0.0), p_width * 0.5 + 0.03)) * on;
  float t = clamp((r - (p_radius - p_width * 0.5)) / max(p_width, 1e-4), 0.0, 1.0);
  return vec4(mix(c0, c1, t), a);
}`,
});

/**
 * Soft bands of refracted underwater light drifting across a quad: a few wavy streaks that taper away at
 * the sides so the patch has no rectangular edge. Works in the quad's real units (SIZE), so a stretched
 * quad bends its bands at a constant wavelength. c0 is the bright core, c1 the body and soft halo.
 */
export const underwaterLight = defineShape({
  name: 'underwater-light',
  about: 'Wavy bands of refracted underwater light drifting across the quad, bright in the core and tapering at the sides.',
  params: { count: 3, wobble: 0.14, freq: 2.4, drift: 1.4, width: 0.06, spread: 0.42, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x * SIZE.x;
  float y = uv.y * SIZE.y;
  // The bands fade out by |uv.x| = 0.88, leaving a clear border inside the quad.
  float ex = uv.x / 0.88;
  float onEx = step(abs(uv.x), 0.88);
  float env = sqrt(max(1.0 - ex * ex, 0.0));
  // Width 0 turns the bands off outright, so a width curve ending at 0 leaves nothing behind in flat themes.
  float on = step(0.004, p_width) * step(0.02, env) * onEx;
  float edge = smoothstep(0.0, 0.14, env);
  float minW = 0.95 * PIXEL * SIZE.y;
  float best = 0.0;
  vec3 col = c1;
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    float act = step(fi, p_count - 0.5);
    float lane = (fi - (p_count - 1.0) * 0.5) * p_spread * SIZE.y;
    float ph = p_phase + fi * 1.7 + PLAY * 6.283;
    float wave = p_wobble * SIZE.y * (0.65 * sin(x * p_freq + T * p_drift + ph)
      + 0.35 * sin(x * p_freq * 0.55 - T * p_drift * 0.7 + ph * 1.9));
    float yy = lane + wave;
    float w = max(p_width * SIZE.y * env, minW * edge);
    float d = abs(y - yy) - w;
    // Alternate the bands between c1 (accent) and c2 (secondary) so both colours carry a real share of the water.
    vec3 bandCol = mix(mix(c1, c2, mod(fi, 2.0)), c0, fill(abs(y - yy) - w * 0.42));
    float bandA = max(fill(d), EDGE * 0.55 * halo(max(d, 0.0), w * 3.4 + 0.02)) * act;
    if (bandA > best) {
      best = bandA;
      col = bandCol;
    }
  }
  return vec4(col, best * on);
}`,
});
