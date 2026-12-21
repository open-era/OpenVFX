import { defineShape } from '../core/define.ts';

// A simple standing human silhouette, shared by the crowd and its mirror. q.x runs across the figure
// (about +-0.40) and q.y runs from the feet near -0.99 up to the top of the head near +0.95. All lengths
// are in the same design units, so a taller quad stretches the figure instead of redrawing a different one.
const FIGURE = `
float limb(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 v = b - a;
  float k = clamp(dot(p - a, v) / max(dot(v, v), 1e-5), 0.0, 1.0);
  return length(p - a - k * v) - mix(ra, rb, k);
}
float figure(vec2 q, float pose, float build, float hair, float lean, float reach) {
  float bw = 0.9 + 0.2 * build;
  float cx = 0.035 * lean;
  vec2 hip = vec2(cx * 0.35, -0.12);
  vec2 shoulder = vec2(cx * 0.8, 0.55);
  vec2 head = vec2(cx * 1.5 + 0.02 * lean, 0.795);
  float d = limb(q, hip, shoulder, 0.172 * bw, 0.228 * bw);
  d = min(d, limb(q, shoulder - vec2(0.17 * bw, 0.01), shoulder + vec2(0.17 * bw, 0.01), 0.094 * bw, 0.094 * bw));
  d = min(d, limb(q, shoulder + vec2(0.0, 0.06), head - vec2(0.0, 0.1), 0.068, 0.056));
  vec2 h = q - head;
  d = min(d, length(h * vec2(1.0, 0.95)) - 0.14);
  d = min(d, length(h * vec2(1.0, 0.95) - vec2(0.0, 0.026)) - (0.145 + 0.016 * hair));
  if (hair > 0.68) d = min(d, length(h - vec2(0.064, 0.125)) - 0.062);
  if (hair < 0.26) d = min(d, length(h - vec2(0.0, -0.082)) - 0.13);
  float stance = 0.112 + 0.075 * pose;
  for (int j = 0; j < 2; ++j) {
    float side = float(j) * 2.0 - 1.0;
    vec2 hj = vec2(side * 0.086, -0.12);
    vec2 knee = vec2(side * (0.08 + 0.30 * (stance - 0.09)), -0.5);
    vec2 ankle = vec2(side * stance, -0.9);
    d = min(d, limb(q, hj, knee, 0.094 * bw, 0.076));
    d = min(d, limb(q, knee, ankle, 0.076, 0.06));
    d = min(d, length(vec2(q.x - side * (stance + 0.032), (q.y + 0.952) * 2.3)) - 0.08);
  }
  for (int j = 0; j < 2; ++j) {
    float side = float(j) * 2.0 - 1.0;
    float lift = clamp(reach * (side > 0.0 ? (0.55 + 0.45 * pose) : (1.0 - 0.32 * pose)), 0.0, 0.78);
    vec2 root = shoulder + vec2(side * 0.185 * bw, -0.01);
    vec2 elbow = root + vec2(side * (0.045 + 0.08 * (1.0 - lift) + 0.025 * pose), -0.265 + 0.5 * lift);
    vec2 wrist = root + vec2(side * (0.04 + 0.105 * lift + 0.025 * pose), -0.565 + 1.28 * lift);
    d = min(d, limb(q, root, elbow, 0.076, 0.062));
    d = min(d, limb(q, elbow, wrist, 0.062, 0.05));
    d = min(d, length(q - wrist) - 0.057);
  }
  return d;
}
`;

export const crowdFigure = defineShape({
  name: 'crowd-standing-figure',
  about: 'A standing human silhouette with a full head, planted feet and arms that lift as reach grows.',
  params: { pose: 0.4, build: 0.5, hair: 0.4, lean: 0, reach: 0.35, fit: 0.5 },
  glsl: `${FIGURE}
vec4 shape(vec2 uv) {
  vec2 p = vec2(uv.x * p_fit, uv.y * 1.111);
  float d = figure(p, p_pose, p_build, p_hair, p_lean, p_reach);
  float rim = smoothstep(-0.048, 0.0, d) * smoothstep(-0.75, 0.6, p.y);
  vec3 body = mix(c1, c0, smoothstep(-0.98, -0.1, p.y));
  body = mix(body, c2, 0.34 * rim);
  return vec4(inked(body, d * 1.4), fillw(d, 0.1));
}`,
});

export const crowdMirrorFigure = defineShape({
  name: 'crowd-mirror-figure',
  about: 'An upside-down human silhouette whose legs lift and body bends under travelling water ripples.',
  params: { pose: 0.4, build: 0.5, hair: 0.4, lean: 0, reach: 0.35, ripple: 0.18, rippleFreq: 2.8, ripplePhase: 0, fit: 0.8 },
  glsl: `${FIGURE}
vec4 shape(vec2 uv) {
  vec2 p = vec2(uv.x * p_fit, uv.y);
  float deep = 0.5 - 0.5 * p.y;
  float swing = sin(p.y * (1.4 + 1.35 * p_rippleFreq) + p_ripplePhase + 1.9 * deep * deep);
  float xx = p.x - p_ripple * swing * (0.55 + 0.45 * deep);
  float yy = p.y + p_ripple * 0.1 * sin(p.x * 8.0 + p_ripplePhase * 1.37);
  // The stretched mirror image reads taller and thinner than the body that casts it.
  float d = figure(vec2(xx * 1.12, -yy * 1.111), p_pose, p_build, p_hair, p_lean, p_reach);
  float rim = smoothstep(-0.05, 0.0, d);
  vec3 body = mix(c1, c0, smoothstep(-0.95, 0.8, p.y));
  body = mix(body, c2, clamp(0.36 * rim + 0.34 * smoothstep(0.25, 1.0, p.y), 0.0, 1.0));
  return vec4(inked(body, d * 1.4), fillw(d, 0.1));
}`,
});

export const wetRipples = defineShape({
  name: 'crowd-wet-ripples',
  about: 'A wavy bright waterline over a wet floor with broken ripple lines drifting on its surface.',
  params: { phase: 0, wave: 2.5, lines: 4, cycles: 1, glow: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 w = vec2(uv.x * SIZE.x, uv.y * SIZE.y);
  float t = 6.2831853 * p_cycles * U;
  float edgeX = 1.0 - smoothstep(0.7, 0.92, abs(uv.x));
  float maskX = step(abs(uv.x), 0.92);
  float wl = abs(w.y - 0.045 * sin(w.x * p_wave * 1.25 + p_phase - t) - 0.015 * sin(w.x * p_wave * 2.7 + p_phase * 1.3 + t * 2.0));
  float band = fillw(wl - (0.022 + 0.01 * p_glow) * edgeX, 0.18) * maskX;
  float core = stroke(wl, 0.011 * edgeX + 0.001) * maskX;
  vec3 col = mix(c1, c0, clamp(0.35 + 0.5 * (1.0 - smoothstep(0.0, 0.04, wl)), 0.0, 1.0));
  col = mix(col, c1, core);
  float cover = max(band, core);
  for (int j = 0; j < 5; ++j) {
    if (float(j) < p_lines) {
      float fj = float(j);
      float base = -0.1 - 0.095 * fj;
      float sway = base + 0.075 * sin(w.x * p_wave * (0.7 + 0.18 * fj) + p_phase * (1.0 + 0.27 * fj) + fj * 1.9 + t * (1.0 + 0.45 * fj));
      float dy = abs(w.y - sway);
      float th = (0.014 + 0.01 * (0.5 + 0.5 * sin(w.x * p_wave * 1.5 - t + fj * 0.85 + p_phase))) * edgeX;
      float ln = stroke(dy, th + 0.001) * maskX * step(0.002, th);
      float hot = 0.5 + 0.5 * sin(w.x * p_wave * 1.5 - t + fj * 0.85 + p_phase);
      vec3 lc = mix(c0, c1, clamp(0.25 + 0.6 * hot * hot, 0.0, 1.0));
      col = mix(col, lc, ln);
      cover = max(cover, ln);
    }
  }
  return vec4(col, cover);
}`,
});
