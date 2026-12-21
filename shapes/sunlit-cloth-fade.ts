import { defineShape } from '../core/index.ts';

// A hanging sheet is treated as a surface in space: its pleats are a height field, so a directional sun
// gives each ridge and valley its light and shade. The same surface carries the pale, washed-out dye left
// behind when the sunlight fades, and the bottom-up dissolve at the end of the play.
export const paleDrape = defineShape({
  name: 'sunlit-cloth-fade-drape',
  about: 'A hanging pleated cloth with a sun band gliding down its folds, bleaching pale as the light leaves.',
  params: {
    layer: 0, folds: 4.6, depth: 0.62, sway: 0.5, band: 0.5, pos: 0.8,
    sun: 1, pale: 0, recede: 0, phase: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float ph = p_phase;
  float x = uv.x / 0.86;
  float sway = p_sway;
  float wave = sin(3.1 * x + ph * 1.7 + 1.35 * T);
  // Hung at two top corners: the top edge arches a little and the hem dips in the middle and ripples with the pleats.
  float scoops = 0.022 * sin(3.141593 * p_folds * x * 0.88 + ph * 0.5);
  float yt = 0.61 + 0.055 * x * x - 0.018 * cos(3.0 * x + ph * 0.4);
  float yb = -0.55 + 0.11 * x * x + 0.04 * sin(2.6 * x + ph) + scoops + sway * 0.062 * wave;
  float v = (uv.y - yb) / max(0.08, yt - yb);
  float vc = clamp(v, -0.2, 1.2);
  float edgeX = abs(uv.x) - 0.86;
  float edgeY = max(yb - uv.y, uv.y - yt);
  // Rounded corners keep the hem soft.
  float rr = 0.10;
  vec2 e = vec2(edgeX, edgeY) + rr;
  float d = length(max(e, 0.0)) + min(max(e.x, e.y), 0.0) - rr;
  float body = fillw(d, 0.16);
  if (body <= 0.0) return vec4(0.0);
  // Pleats pinch at the hanging rod and open toward the free hem.
  float gather = 0.34 + 0.66 * (1.0 - clamp(vc, 0.0, 1.0));
  float lateral = x * 0.88 + 0.075 * sin(1.9 * vc + ph + 1.0 * x) + 0.05 * sin(1.4 * vc - 1.1 * x + ph * 0.7);
  float a = 3.141593 * p_folds * lateral + ph;
  float h1 = sin(a) + 0.25 * sin(2.0 * a + 0.62 + 0.85 * vc);
  float dh = p_depth * gather * 3.141593 * p_folds * 0.88 * (cos(a) + 0.50 * cos(2.0 * a + 0.62 + 0.85 * vc));
  vec3 sunDir = normalize(vec3(-0.55, 0.58, 0.60));
  vec3 n = normalize(vec3(-0.11 * dh, 0.045 * p_depth * h1, 1.0));
  float lam = clamp(dot(n, sunDir), 0.0, 1.0);
  float lit = smoothstep(0.04, 0.80, lam);
  float crest = smoothstep(0.56, 0.93, lam);
  float flatLook = step(EDGE, 0.2);
  // A band of sunlight glides down the folds as the sun lowers.
  float center = p_pos - 0.24 * x + 0.035 * sin(a * 0.62 + ph);
  float q = (vc - center) / max(0.07, p_band);
  float beam = exp(-1.6 * q * q);
  float sun = clamp(p_sun, 0.0, 1.0);
  float pale = clamp(p_pale, 0.0, 1.0);
  // The cloth recedes upward from the hem at the end.
  float cut = mix(-1.1, 1.05, clamp(p_recede, 0.0, 1.0));
  float alive = mix(smoothstep(cut - 0.07, cut + 0.04, uv.y), step(cut, uv.y), flatLook);
  if (p_layer < 0.5) {
    float L = lit;
    if (EDGE <= 0.2) L = 0.08 + 0.92 * floor(L * 3.0 + 0.35) / 3.0;
    float thread = 0.5 + 0.28 * sin(112.0 * x + 5.0 * sin(a * 0.5)) * sin(88.0 * vc + 2.1 * cos(a * 0.4));
    float slub = hash21(floor(vec2(x * 46.0, vc * 58.0)) + ph);
    float grain = 0.06 * (slub - 0.5) + 0.05 * thread;
    float sunHit = beam * sun;
    float litAmt = clamp(0.18 + 0.82 * L, 0.0, 1.0);
    // Gold dye: ridges catch the sun, valleys fall into deep shade tinted toward the second colour.
    float shade = 1.0 - L;
    vec3 dye = mix(c0, c1, clamp(1.00 * shade + 0.5 * grain * shade, 0.0, 1.0));
    dye *= 0.52 + 0.58 * litAmt * (0.40 + 0.60 * sunHit);
    // The dye bleaches pale where the sunlight has left it.
    dye = mix(dye, c2, clamp(pale * (0.64 + 0.22 * L), 0.0, 1.0));
    dye *= 0.88 + 0.14 * pale;
    float aC = mix(body, step(0.5, body), flatLook) * alive;
    return vec4(inked(dye, d), aC);
  }
  // The sunlight itself, clipped to the cloth silhouette.
  float catch = 0.28 + 0.72 * lit;
  vec3 sunCol = mix(c0, c1, clamp(0.05 + 0.62 * beam * catch + 0.20 * crest * beam, 0.0, 1.0));
  sunCol = mix(sunCol, c2, 0.22 * (1.0 - beam) * sun);
  float aS;
  if (EDGE <= 0.2) {
    float solidBeam = smoothstep(0.30, 0.42, beam * (0.50 + 0.50 * catch)) * step(0.04, sun);
    sunCol = mix(c0, c1, clamp(0.12 + 0.42 * crest + 0.28 * beam, 0.0, 1.0));
    aS = step(0.5, body) * solidBeam * step(cut, uv.y);
  } else {
    float softA = beam * (0.14 + 0.46 * catch + 0.24 * crest) * sun;
    aS = body * clamp(softA, 0.0, 1.0) * alive;
  }
  if (aS <= 0.002) return vec4(0.0);
  return vec4(sunCol, aS);
}`,
});

// The pool of sunlight thrown on the floor under the cloth, laid on the ground plane.
export const palePool = defineShape({
  name: 'sunlit-cloth-fade-pool',
  about: 'A soft elliptical pool of pale golden sunlight on the floor beneath a hanging cloth.',
  params: { radius: 0.9, sun: 1, pale: 0, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(vec2(uv.x, uv.y / 0.62)) / max(0.1, p_radius);
  float sun = clamp(p_sun, 0.0, 1.0);
  float pale = clamp(p_pale, 0.0, 1.0);
  if (r > 1.05) return vec4(0.0);
  float ripple = 0.5 + 0.5 * cos(r * 7.0 - 1.5 * T + p_phase);
  float glowIn = pow(clamp(1.0 - r, 0.0, 1.0), 1.6);
  vec3 col = mix(c0, c1, clamp(glowIn * 0.66 + 0.12 * ripple * glowIn, 0.0, 1.0));
  col = mix(col, c2, 0.72 * (1.0 - glowIn));
  col = mix(col, c1, 0.45 * pale);
  float a;
  if (EDGE <= 0.2) {
    float disc = step(r, 0.94);
    float dapple = step(0.58, 0.5 + 0.5 * sin(5.0 * uv.x + 2.4 * sin(4.2 * uv.y + p_phase)));
    col = mix(c0, c1, 0.20 + 0.24 * dapple);
    col = mix(col, c2, 0.62 * smoothstep(0.38, 0.74, r));
    col = mix(col, c1, 0.45 * pale);
    a = disc * step(0.04, sun);
  } else {
    a = glowIn * sun * 0.72;
  }
  return vec4(col, a);
}`,
});
