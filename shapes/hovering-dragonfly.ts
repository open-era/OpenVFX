import { defineShape } from '../core/define.ts';

/** A mirrored pair of membranes hinged at the thorax: fore wings long and narrow, hind wings broader at the root. */
export const dragonflyWings = defineShape({
  name: 'hovering-dragonfly-wings',
  about: 'A mirrored pair of veined dragonfly wings, fore or hind, swept about their hinge.',
  params: { sweep: 0, chord: 1, hind: 0, spread: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float hind = step(0.5, p_hind);
  vec2 q = vec2(abs(uv.x) - 0.105, uv.y - mix(0.285, 0.235, hind));
  float c = cos(p_sweep), s = sin(p_sweep);
  float along = q.x * c + q.y * s;
  float across = -q.x * s + q.y * c;
  float L = mix(0.90, 0.84, hind) * p_spread;
  float W = mix(0.088, 0.126, hind) * p_chord;
  float t = clamp(along / max(L, 0.001), 0.0, 1.0);
  float camber = 0.18 * W * sin(3.14159 * t);
  float hw = W * pow(max(sin(3.14159 * t), 0.0), 0.62) * (0.58 + 0.42 * smoothstep(0.0, 0.36, t));
  float d = abs(across - camber) - hw;
  d = max(d, max(-along, along - L));
  // membrane: translucent at the root, catching light toward the tip and outer edge
  float tip = smoothstep(0.12, 0.94, t);
  vec3 membrane = mix(c0, c1, 0.16 + 0.62 * tip);
  membrane = mix(membrane, c2, 0.40 * smoothstep(0.66, 1.0, abs(across - camber) / max(hw, 0.001)));
  // leading spar and a fan of cross veins
  float spar = abs(across - camber - 0.42 * hw);
  float ribs = abs(fract(t * 7.0 + 0.35 * hind) - 0.5) * L / 7.0;
  float vein = min(spar, ribs);
  membrane = mix(membrane, c2, 0.70 * fillw(vein - 0.012, 0.06));
  // dark pterostigma cell near the leading edge of each tip
  vec2 ps = vec2((t - 0.82) * L, across - camber - 0.55 * hw);
  membrane = mix(membrane, c2, 0.88 * fillw(length(ps) - max(0.024, 0.5 * PIXEL), 0.06));
  membrane = mix(membrane, c1, 0.42 * smoothstep(-0.040, -0.010, d));
  float cover = fillw(d, 0.16);
  if (EDGE <= 0.2) {
    cover = step(0.5, cover);
  } else {
    cover *= 0.86;
  }
  return vec4(inked(membrane, d * 2.4), cover);
}`,
});

/** Thorax, small head and the long banded abdomen that bends as the insect sways, with tucked legs and feelers. */
export const dragonflyBody = defineShape({
  name: 'hovering-dragonfly-body',
  about: 'A rounded thorax, small head and long banded abdomen that bends as it hangs, with tucked legs and short feelers.',
  params: { bend: 0 },
  glsl: `float limb(vec2 p, vec2 a, vec2 b) {
  vec2 v = b - a;
  return length(p - a - v * clamp(dot(p - a, v) / dot(v, v), 0.0, 1.0));
}
vec4 shape(vec2 uv) {
  vec2 q = vec2(abs(uv.x), uv.y);
  // abdomen: a long tapering tail hanging from the thorax, bending with p_bend
  float ty = clamp((0.12 - uv.y) / 0.975, 0.0, 1.0);
  float cx = p_bend * 0.34 * ty * ty;
  float halfw = 0.080 * (1.0 - 0.72 * ty) + 0.004;
  float waist = abs(uv.x - cx) - halfw;
  float tail = max(max(waist, uv.y - 0.13), -(uv.y + 0.855));
  tail = min(tail, length(uv - vec2(p_bend * 0.34, -0.855)) - 0.036);
  float band = smoothstep(0.30, 0.85, cos(ty * 37.0));
  vec3 abdomen = mix(c0, c2, 0.58 * band);
  abdomen = mix(abdomen, c1, 0.42 * (1.0 - smoothstep(0.0, 0.55, abs(uv.x - cx) / max(halfw, 0.001))));
  // thorax
  vec2 th = (uv - vec2(0.0, 0.285)) / vec2(0.128, 0.185);
  float thorax = (length(th) - 1.0) * 0.128;
  // head capsule
  vec2 hd = (uv - vec2(0.0, 0.545)) / vec2(0.105, 0.095);
  float head = (length(hd) - 1.0) * 0.095;
  // legs: three pairs tucked beneath the thorax
  float leg = min(
    min(limb(q, vec2(0.085, 0.26), vec2(0.245, 0.155)), limb(q, vec2(0.245, 0.155), vec2(0.305, 0.035))),
    min(limb(q, vec2(0.095, 0.19), vec2(0.235, 0.085)), limb(q, vec2(0.235, 0.085), vec2(0.275, -0.035))));
  leg = min(leg, min(limb(q, vec2(0.08, 0.12), vec2(0.205, 0.02)), limb(q, vec2(0.205, 0.02), vec2(0.235, -0.10))));
  float wire = max(0.014, PIXEL * 0.6);
  float limbs = leg - wire;
  float feel = min(limb(q, vec2(0.045, 0.60), vec2(0.095, 0.70)), limb(q, vec2(0.045, 0.60), vec2(0.035, 0.725))) - wire * 0.8;
  float shell = min(min(tail, thorax), head);
  float d = min(shell, min(limbs, feel));
  vec3 col = abdomen;
  vec3 tcol = mix(c0, c1, 0.30 + 0.55 * (1.0 - smoothstep(-0.45, 0.55, th.y)));
  col = mix(col, tcol, fillw(thorax, 0.14));
  col = mix(col, mix(c0, c2, 0.45), fillw(head, 0.12));
  col = mix(col, c2, fillw(limbs, 0.06) * step(limbs, shell));
  col = mix(col, c2, fillw(feel, 0.06) * step(feel, shell));
  return vec4(inked(col, d * 2.5), fillw(d, 0.11));
}`,
});

/** Two large touching compound eyes with faceted shading and bright glints. */
export const dragonflyEyes = defineShape({
  name: 'hovering-dragonfly-eyes',
  about: 'Two large touching compound eyes with faceted shading and bright glints.',
  params: { facet: 54 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(abs(uv.x) - 0.115, uv.y - 0.55);
  float d = length(q * vec2(1.0, 0.86)) - 0.124;
  float grain = sin(uv.x * p_facet) * sin(uv.y * p_facet);
  vec3 col = mix(c0, c2, 0.28 * smoothstep(-0.10, 0.14, q.y) + 0.10 * grain);
  col = mix(col, c2, 0.5 * smoothstep(-0.11, -0.012, d));
  float glint = length((q - vec2(-0.032, 0.038)) * vec2(1.0, 0.72)) - 0.032;
  col = mix(col, c1, 0.92 * fillw(glint, 0.05));
  float glint2 = length(q - vec2(0.028, -0.015)) - 0.014;
  col = mix(col, c1, 0.55 * fillw(glint2, 0.04));
  return vec4(inked(col, d * 2.8), fillw(d, 0.12));
}`,
});

/** Staggered ripple rings that spread across the water and fade, lit from the far side. */
export const pondRipple = defineShape({
  name: 'hovering-dragonfly-ripples',
  about: 'Staggered rings spreading across the water, with a lit crest and broken glints.',
  params: { bands: 3, period: 1, width: 0.058, wobble: 1, calm: 0, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x + 0.0001);
  float count = max(1.0, floor(p_bands + 0.5));
  float cov = 0.0;
  vec3 rgb = c0;
  for (int k = 0; k < 5; k++) {
    if (float(k) < count) {
      float age = fract(T / max(p_period, 0.05) - float(k) / count + p_phase);
      float grow = 1.0 - pow(1.0 - age, 1.85);
      float rad = mix(0.09, 0.96, grow);
      float wob = p_wobble * (0.013 * sin(ang * 3.0 + age * 5.0 + p_phase * 6.2831) + 0.008 * sin(ang * 5.0 - age * 4.0));
      float rr = rad + wob * (0.4 + 0.6 * grow);
      float w = p_width * (0.25 + 0.75 * (1.0 - age)) * (1.0 - 0.25 * p_calm);
      float d = abs(r - rr) - 0.5 * w;
      float light = 0.5 + 0.5 * dot(normalize(uv + vec2(0.0001)), vec2(-0.42, 0.91));
      float bright = smoothstep(0.30, 0.92, light + 0.14 * sin(ang * 6.0 + age * 7.0));
      vec3 col = mix(c0, c1, bright);
      col = mix(col, c2, smoothstep(0.62, 0.96, light + 0.10 * sin(ang * 9.0 - age * 9.0)));
      float life = smoothstep(0.0, 0.07, age) * (1.0 - smoothstep(0.45, 0.96, age));
      float a = fillw(d, 0.10) * life;
      if (EDGE <= 0.2) {
        a = fillw(d, 0.10) * step(0.30, life);
      } else {
        a = max(a, 0.20 * life * halo(abs(r - rr), 0.16));
      }
      if (a > cov) { cov = a; rgb = col; }
    }
  }
  return vec4(rgb, clamp(cov, 0.0, 1.0));
}`,
});

/** The dragonfly's colour broken into shimmering bands on the water beneath it. */
export const dragonflyReflection = defineShape({
  name: 'hovering-dragonfly-reflection',
  about: 'A broken, shimmering reflection of the hovering insect on the water surface.',
  params: { phase: 0, wobble: 1, calm: 0, strength: 0.85 },
  glsl: `vec4 shape(vec2 uv) {
  float sh = sin(uv.y * 17.0 - U * 18.8496 + p_phase) + 0.5 * sin(uv.y * 29.0 + U * 12.566 - p_phase * 2.0);
  vec2 q = vec2(uv.x + 0.055 * p_wobble * sh * (1.0 - 0.7 * p_calm), uv.y);
  // mirrored wings: two elongated patches either side
  float wing = length((vec2(abs(q.x) - 0.42, q.y * 2.2)) / vec2(0.52, 0.240)) - 1.0;
  // slender body down the middle
  float body = length(vec2(q.x, q.y * 2.6) / vec2(0.110, 0.680)) - 1.0;
  // soft sheen under the insect
  float pool = halo(length(q / vec2(1.0, 0.55)), 1.10);
  float wc = (1.0 - smoothstep(-0.42, 0.05, wing));
  float bc = (1.0 - smoothstep(-0.42, 0.05, body));
  float bands = 0.5 + 0.5 * sin(uv.y * 13.0 - U * 12.566 + p_phase * 3.0 + q.x * 2.0);
  float shimmer = smoothstep(0.25, 0.75, bands);
  vec3 col = mix(c0, c1, wc * 0.85);
  col = mix(col, c2, clamp(bc * 0.45 + shimmer * (wc + bc) * 0.35, 0.0, 1.0));
  float a = (0.34 * pool + 0.46 * wc + 0.55 * bc) * (0.45 + 0.55 * shimmer);
  a *= p_strength;
  if (EDGE <= 0.2) a = step(0.40, a);
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});
