import { defineShape } from '../core/define.ts';

// Shapes for water.tall-flowers-ripple: travelling ripple rings on the water plane and the turning blossoms.
// Every colour comes from the layer's roles (c0, c1, c2); nothing is fixed here.

/** Concentric crests racing outward from the centre of a shallow pool. */
export const rippleCrests = defineShape({
  name: 'ripple-crests',
  about: 'Travelling ripple rings on water: a shaded inner trough, bright outer crest and broken gleams along the rim.',
  params: { phase: 0, reach: 0.94, width: 0.085, rings: 3, wobble: 0.014, gleam: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x + 0.00001);
  vec3 col = c1;
  float d = 10.0;
  float cover = 0.0;
  float glow = 0.0;
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    if (fi < p_rings) {
      float age = fract(U + fi / max(p_rings, 1.0));
      float rad = 0.055 + (p_reach - 0.055) * (1.0 - pow(1.0 - age, 1.7));
      float life = smoothstep(0.0, 0.085, age) * (1.0 - smoothstep(0.66, 1.0, age));
      float wob = p_wobble * smoothstep(0.06, 0.4, r) * (0.62 * sin(a * 3.0 + fi * 1.9 + p_phase) + 0.38 * sin(a * 5.0 - fi * 2.3 - p_phase * 1.7));
      float x = r - rad + wob;
      float rawW = p_width * (0.55 + 0.85 * age) * life;
      float w = max(rawW, PIXEL * 0.85 + 1e-4);
      float dd = abs(x) - 0.5 * w;
      float show = EDGE > 0.2 ? smoothstep(0.0, 0.011, rawW) : step(0.006, rawW);
      cover = max(cover, fillw(dd, 0.12) * show);
      if (dd < d) {
        d = dd;
        float side = clamp(x / w, -2.0, 2.0);
        vec3 paint = mix(c1, c0, smoothstep(-1.15, 0.8, side));
        float glint = 0.5 + 0.5 * sin(a * 2.0 + fi * 2.2 + p_phase * 0.6 + 0.7);
        float arc = smoothstep(0.32, 0.9, glint);
        float rim = 1.0 - smoothstep(0.5, 1.1, abs(side - 0.22));
        col = mix(paint, c2, arc * rim * p_gleam);
      }
      glow = max(glow, halo(abs(x), w * 1.25 + 0.028) * show);
    }
  }
  if (EDGE > 0.2) cover = max(cover, 0.30 * glow);
  float inkK = max(1.0, 0.14 / max(p_width, 1e-4));
  return vec4(inked(col, d * inkK), cover);
}`,
});

/** A broad-petalled blossom with a cleft tip, veined throat and domed pollen centre; `turn` rotates the whorl. */
export const flowerBloom = defineShape({
  name: 'flower-bloom',
  about: 'A whorl of broad petals with cleft tips and a domed pollen centre; turn spins the whorl around the stem.',
  params: { petals: 6, turn: 0, twist: 0.45, reach: 0.86 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ga = atan(uv.y, uv.x + 0.00001);
  float ang = ga - p_turn;
  float sector = 6.2831853 / max(p_petals, 3.0);
  float swirl = p_twist * (r - 0.2);
  float a = mod(ang + swirl + sector * 0.5, sector) - sector * 0.5;
  float idx = floor((ang + swirl) / sector + 0.5);
  vec2 q = r * vec2(cos(a), sin(a));
  float R = p_reach * (0.92 + 0.05 * sin(idx * 2.4 + PLAY * 6.2831853) + 0.03 * cos(idx * 1.7 + PLAY * 3.1));
  float halfW = 0.58 * sin(sector * 0.5) * R;
  vec2 p = vec2((q.x - 0.48 * R) / (0.50 * R), q.y / max(halfW, 0.04));
  float d = (length(p) - 1.0) * (0.50 * R);
  float notch = 0.07 * R * smoothstep(0.72 * R, 0.97 * R, q.x);
  d = max(d, mix(-1.0, notch - abs(q.y), step(0.0005, notch)));
  float along = clamp(q.x / R, 0.0, 1.0);
  vec3 col = mix(c1, c0, smoothstep(0.05, 0.6, along));
  float rim = smoothstep(0.40, 0.9, abs(p.y));
  col = mix(col, c2, 0.55 * smoothstep(0.58, 0.97, along) + 0.20 * rim * smoothstep(0.22, 0.72, along));
  col = mix(col, c1, 0.30 * exp(-42.0 * q.y * q.y) * (1.0 - smoothstep(0.5, 0.92, along)));
  float cR = 0.30 * p_reach;
  float cr = r - cR;
  float speck = 0.5 + 0.5 * sin((ga + p_turn * 1.4) * 8.0) * cos(r * 42.0);
  vec3 dome = mix(c2, c0, 0.28 + 0.45 * clamp(1.0 - r / cR, 0.0, 1.0));
  dome = mix(dome, c1, 0.30 * smoothstep(0.16, 0.48, speck));
  col = mix(col, dome, fillw(cr, 0.24));
  d = min(d, cr);
  return vec4(inked(col, d * 1.25), fillw(d, 0.5));
}`,
});
