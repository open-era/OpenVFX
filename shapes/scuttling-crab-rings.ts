import { defineShape } from '../core/index.ts';

// A drawn glowing crab standing upright over its tracking ring: rounded carapace with a pale bioluminescent
// band, three stepping legs on each side, two snapping pincers held up in front, and stalked glowing eyes.
export const glowCrab = defineShape({
  name: 'glow-crab',
  about: 'A glowing crab standing upright, stepping sideways on six legs with snapping pincers and lit eyes.',
  params: { shell: 0.8, gait: 0, pinch: 1 },
  glsl: `float crabSeg(vec2 p, vec2 a, vec2 b, float wa, float wb) {
  vec2 v = b - a;
  float t = clamp(dot(p - a, v) / max(dot(v, v), 1e-5), 0.0, 1.0);
  return length(p - a - v * t) - mix(wa, wb, t);
}
vec4 shape(vec2 uv) {
  float R = p_shell;
  if (R < 0.001) return vec4(0.0);
  vec2 q = uv / R;
  float g = p_gait;
  float bob = 0.018 * sin(2.0 * g);
  vec2 b = q - vec2(0.0, bob);
  vec2 bm = vec2(abs(b.x), b.y);
  vec2 m = vec2(abs(q.x), q.y);
  float sx = q.x < 0.0 ? -1.0 : 1.0;

  // Carapace: broad shell above the legs.
  vec2 e = (b - vec2(0.0, 0.12)) * vec2(1.0 / 0.46, 1.0 / 0.32);
  float sr = length(e);
  float shell = (sr - 1.0) * 0.32;

  // Six legs in a tripod gait, feet planted along the floor at the bottom of the quad.
  float legs = 1.0e3;
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    float ph = g + fi * 2.1 + (sx > 0.0 ? 0.0 : 3.14159265);
    float lift = max(0.0, sin(ph));
    float swing = cos(ph);
    vec2 hip = vec2(0.17 + 0.075 * fi, -0.04 - 0.02 * fi);
    vec2 knee = vec2(0.43 + 0.10 * fi, 0.05 - 0.035 * fi + 0.05 * lift);
    vec2 foot = vec2(0.58 + 0.125 * fi + 0.07 * swing, -0.84 + 0.15 * lift);
    legs = min(legs, crabSeg(m, hip, knee, 0.062, 0.046));
    legs = min(legs, crabSeg(m, knee, foot, 0.046, 0.018));
  }

  // Two arms holding snapping pincers up in front.
  float arms = 1.0e3;
  float clawD = 1.0e3;
  float snap = clamp(p_pinch, 0.0, 1.6);
  float openA = 0.12 + 0.30 * snap * (0.55 + 0.45 * sin(2.0 * g + sx * 0.8));
  for (int s = 0; s < 2; s++) {
    float fi = float(s);
    vec2 sh = vec2(0.33 + 0.02 * fi, 0.15 + 0.08 * fi);
    vec2 el = vec2(0.52 + 0.04 * fi, 0.22 + 0.10 * fi + 0.02 * sin(g + fi * 2.0));
    vec2 hd = vec2(0.58 + 0.05 * fi, 0.40 + 0.10 * fi);
    arms = min(arms, crabSeg(bm, sh, el, 0.068, 0.056));
    arms = min(arms, crabSeg(bm, el, hd, 0.056, 0.060));
    vec2 cl = bm - hd;
    float ca = cos(-0.25 + 0.15 * fi);
    float sa = sin(-0.25 + 0.15 * fi);
    vec2 w = vec2(ca * cl.x - sa * cl.y, sa * cl.x + ca * cl.y);
    float palm = (length(vec2(w.x / 0.145, w.y / 0.175)) - 1.0) * 0.145;
    float jawA = crabSeg(w, vec2(0.02, 0.08), vec2(0.09, 0.36), 0.070, 0.020);
    float jawB = crabSeg(w, vec2(-0.02, 0.08), vec2(-0.10 - 0.16 * openA, 0.30), 0.065, 0.020);
    clawD = min(clawD, min(palm, min(jawA, jawB)));
  }

  // Stalked eyes, glowing pale.
  vec2 eye = vec2(0.19 + 0.015 * sin(g), 0.65);
  float stalks = min(crabSeg(bm, vec2(0.13, 0.37), eye, 0.045, 0.040),
                     crabSeg(bm, vec2(0.26, 0.34), eye + vec2(0.01, 0.0), 0.042, 0.038));
  float eyeD = length(bm - eye) - 0.085;

  float d = min(min(shell, legs), min(min(arms, clawD), min(stalks, eyeD)));

  // Detail masks are evaluated for every fragment so their derivatives stay well defined at part seams.
  float band = abs(sr - 0.66) - 0.08;
  float spots = min(min(length(b - vec2(0.20, 0.22)), length(b - vec2(-0.20, 0.22))),
                    length(b - vec2(0.0, 0.33))) - 0.045;
  float rim = abs(shell + 0.022) - 0.018;
  float bandM = fillw(band * 0.32 * R, 0.030);
  float spotM = fillw(spots * R, 0.045);
  float rimM = fillw(rim * R, 0.030);

  vec3 paint = mix(c0, c2, 0.40);
  if (shell < 0.0) {
    paint = mix(c0, c2, 0.25 + 0.55 * smoothstep(0.35, 1.0, sr));
    paint = mix(paint, c1, bandM * 0.70);
    paint = mix(paint, c1, spotM);
    paint = mix(paint, mix(c1, c2, 0.5), rimM * 0.62);
  }
  if (legs < 0.0 && legs <= shell) paint = mix(c0, c2, 0.42);
  if (arms < 0.0 && arms <= shell) paint = mix(c0, c2, 0.30);
  if (clawD < 0.0) paint = mix(c2, c1, smoothstep(0.44, 0.72, b.y) * 0.65);
  if (stalks < 0.0 && stalks <= shell) paint = mix(c0, c1, smoothstep(0.36, 0.62, b.y));
  if (eyeD < 0.0) paint = mix(c1, c2, smoothstep(0.045, 0.085, length(bm - eye)));

  float cov = fillw(d * R, R * 0.085);
  vec3 solid = inked(paint, d * R * 0.9);
  float soft = EDGE > 0.2 ? 1.0 : 0.0;
  float aura = 0.48 * halo(max(shell * R, 0.0), 0.20)
             + 0.75 * halo(max(eyeD * R, 0.0), 0.12)
             + 0.48 * halo(max(clawD * R, 0.0), 0.13);
  float a = max(cov, soft * min(aura, 0.85));
  if (!(a >= 0.002)) return vec4(0.0);
  vec3 col = mix(mix(c2, c1, 0.55), solid, clamp(cov, 0.0, 1.0));
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});

// A luminous ring lying on the floor: a bright band whose width swells into beads chasing around it,
// a soft outer glow and a warm pool inside. Painted only with the theme's roles.
export const crabRing = defineShape({
  name: 'crab-ring',
  about: 'A glowing ground ring of bright beads chasing around a luminous band, with soft halo and inner pool.',
  params: { radius: 0.64, width: 0.07, beads: 9, phase: 0, pulse: 1 },
  thin: 'width',
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float t = clamp(0.5 + 0.5 * sin(ang * p_beads + p_phase), 0.0, 1.0);
  float bead = t * t;
  float w = p_width * (0.66 + 0.64 * bead) * (0.86 + 0.14 * p_pulse);
  float d = abs(r - p_radius) - w * 0.5;
  float cov = fillw(d, 0.08);
  vec3 paint = mix(c0, c2, smoothstep(0.20, 0.85, r / max(p_radius, 1e-3)));
  paint = mix(paint, c1, bead * 0.85);
  float inkD = d * max(1.0, 0.12 / max(p_width, 1e-4));
  vec3 solid = inked(paint, inkD);
  float soft = EDGE > 0.2 ? 1.0 : 0.0;
  float aura = halo(max(d, 0.0), 0.09 + 0.085 * bead) * (0.34 + 0.40 * bead);
  float inner = halo(r - p_radius * 0.55, 0.33) * 0.26;
  float a = max(cov, soft * max(aura, inner));
  vec3 col = mix(mix(c2, c1, 0.5), solid, cov);
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});
