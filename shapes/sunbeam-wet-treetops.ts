import { defineShape } from '../core/define.ts';

// Slanted shafts of sunlight fanning down from a gap above, leaning sideways and widening as they fall.
export const sunShaft = defineShape({
  name: 'sun-shaft',
  about: 'Slanted shafts of sunlight fanning down through a gap and softening into haze.',
  params: { beams: 3, breadth: 1, slant: 0.55, fan: 1, arrive: 1, energy: 1, sway: 0 },
  // In a flat theme a fading shaft narrows away through its breadth input instead of turning see-through.
  thin: 'breadth',
  glsl: `vec4 shape(vec2 uv) {
  float soft = step(0.2, EDGE);
  float down = (1.0 - uv.y) * 0.5;
  float xp = uv.x - 0.42 * p_slant * uv.y;
  float power = clamp(p_energy, 0.0, 1.0);
  float grow = smoothstep(0.0, 0.2, power);
  float reach = mix(0.10, 0.96, clamp(p_arrive, 0.0, 1.0));
  float conv = mix(0.45, 1.0, smoothstep(0.0, 0.92, down));
  float laneMax = 0.60 * (1.0 - 0.55 * p_slant) * (0.6 + 0.4 * p_fan);
  float body = 0.0;
  float haze = 0.0;
  float core = 0.0;
  for (int i = 0; i < 6; ++i) {
    float n = float(i);
    if (n < p_beams) {
      float h1 = hash21(vec2(n + 0.37, PLAY));
      float h2 = hash21(vec2(n + 4.21, PLAY + 0.31));
      float h3 = hash21(vec2(n + 9.13, PLAY + 0.77));
      float laneUnit = p_beams > 1.5 ? (n * 2.0 - (p_beams - 1.0)) / (p_beams - 1.0) : 0.0;
      float lane = laneUnit * laneMax + (h1 - 0.5) * 0.08;
      float w = (0.075 + 0.055 * h2) * p_breadth * (0.58 + 0.55 * down);
      w *= mix(grow, 0.48 + 0.52 * sqrt(power), soft);
      float top = 0.004 + 0.02 * h3;
      float tail = reach * (0.88 + 0.12 * h3);
      float x = xp - lane * conv + p_sway * 0.16 * (0.4 + down);
      float side = abs(x) - w;
      float lim = max(top - down, down - tail);
      float dist = max(side, lim * 0.85);
      float axis = clamp(1.0 - abs(x) / max(w, 0.0001), 0.0, 1.0);
      float longFade = smoothstep(top, top + 0.08, down) * (1.0 - smoothstep(tail - 0.30, tail, down));
      float face = fillw(dist, 0.16);
      float mist = halo(max(dist, 0.0), 0.075 + 0.05 * h1);
      float band = 0.55 + 0.45 * axis;
      float v = mix(face, (0.60 * face + 0.40 * mist) * band * longFade, soft);
      body = max(body, v);
      haze = max(haze, mist * mix(1.0, longFade, soft));
      core = max(core, face * axis * axis * mix(1.0, longFade, soft));
    }
  }
  vec3 col = mix(c0, c2, clamp(core, 0.0, 1.0) * 0.85);
  float edge = max(abs(uv.x), abs(uv.y));
  float cut = mix(step(edge, 0.985), 1.0 - smoothstep(0.88, 0.99, edge), soft);
  float a = clamp(body + (soft > 0.5 ? 0.26 * haze * power : 0.0), 0.0, 1.0);
  a *= cut * step(0.0005, power);
  return vec4(col, a);
}`,
});

// A rounded, lobed treetop crown of mottled leaves: the 2D fallback of the 3D treetop domes.
export const leafCrown = defineShape({
  name: 'leaf-crown',
  about: 'A rounded treetop crown of mottled wet leaves with a sunlit upper rim.',
  params: { phase: 0, bump: 0.55, lit: 1, leaves: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float ang = atan(uv.y, uv.x);
  float r = length(uv);
  float ph = p_phase;
  float lobes = 0.72
    + 0.11 * sin(3.0 * ang + ph) * p_bump
    + 0.075 * sin(5.0 * ang - 1.7 * ph + 0.6) * p_bump
    + 0.05 * sin(8.0 * ang + 2.3 * ph) * p_bump;
  lobes -= 0.09 * (1.0 - smoothstep(-0.85, 0.25, uv.y));
  float dist = r - lobes;
  float face = fillw(dist, 0.16);
  vec2 lp = uv + vec2(cos(ph), sin(ph)) * 0.35;
  float n1 = vnoise(lp * (2.6 + 0.9 * p_leaves));
  float n2 = vnoise(lp * (5.4 + 1.4 * p_leaves) + vec2(7.3, 1.9));
  float leaf = smoothstep(0.30, 0.70, 0.62 * n1 + 0.38 * n2);
  vec2 dir = uv / max(r, 0.001);
  float facing = dot(dir, normalize(vec2(0.62, 0.78)));
  float sun = clamp(p_lit, 0.0, 1.0);
  float rrel = clamp(r / max(lobes, 0.01), 0.0, 1.3);
  vec3 shade = mix(c1, c0, 0.22 + 0.72 * leaf);
  float rim = smoothstep(0.64, 1.02, rrel) * smoothstep(-0.28, 0.55, facing);
  float crownLit = smoothstep(0.20, 0.95, 0.35 + 0.65 * facing) * (0.45 + 0.55 * leaf);
  vec3 col = mix(shade, c2, clamp(0.62 * rim * sun + 0.40 * crownLit * sun, 0.0, 1.0));
  col = mix(col, c1, 0.42 * (1.0 - smoothstep(-0.85, 0.15, facing)) * (1.0 - 0.5 * leaf));
  float sheen = smoothstep(0.76, 0.99, rrel) * smoothstep(0.30, 0.90, facing) * sun;
  col = mix(col, c2, 0.55 * sheen);
  return vec4(inked(col, dist), face);
}`,
});

// Leaf-shaped patches of sunlight thrown over the wet treetop tops, blooming as the beam arrives and twinkling.
export const leafDapple = defineShape({
  name: 'leaf-dapple',
  about: 'A scatter of leaf-shaped patches of sunlight thrown across a canopy, twinkling as leaves move.',
  params: { open: 1, patches: 7, spread: 1, flicker: 0, salt: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float soft = step(0.2, EDGE);
  float open = clamp(p_open, 0.0, 1.0);
  vec2 w = uv * SIZE;
  float dist = 10.0;
  float hot = 0.0;
  float tint = 0.0;
  float live = 0.0;
  for (int i = 0; i < 8; ++i) {
    float n = float(i);
    if (n < p_patches) {
      float h1 = hash21(vec2(n + 0.5, PLAY + p_salt));
      float h2 = hash21(vec2(n + 3.7, PLAY + p_salt + 1.3));
      float h3 = hash21(vec2(n + 8.2, PLAY + p_salt + 2.9));
      float h4 = hash21(vec2(n + 12.9, PLAY + p_salt + 4.1));
      vec2 c = vec2((h1 * 2.0 - 1.0) * 1.18, (h2 * 2.0 - 1.0) * 0.25) * p_spread;
      float appear = smoothstep(0.0, 0.42, open * 1.35 - 0.45 * h3);
      float pulse = 0.80 + 0.20 * sin(4.6 * p_flicker + h2 * 7.0 + 1.2);
      float s = (0.16 + 0.14 * h3) * appear * pulse;
      float rot = h4 * 6.2831853 + 0.35 * sin(2.4 * p_flicker + h1 * 5.0);
      vec2 q = mat2(cos(rot), sin(rot), -sin(rot), cos(rot)) * (w - c);
      float ss = max(s, 0.002);
      float x = q.x / ss;
      float y = q.y / (ss * 0.56);
      float leafF = max(abs(y) - (1.0 - x * x), abs(x) - 1.0);
      float dd = leafF * ss * 0.56;
      if (appear > 0.004) {
        dist = min(dist, dd);
        hot = max(hot, clamp(1.0 - dd / max(s * 0.6, 0.002), 0.0, 1.0) * appear);
        tint = max(tint, step(0.42, h4) * appear);
        live = max(live, appear);
      }
    }
  }
  float face = fillw(dist, 0.16);
  float haloA = halo(max(dist, 0.0), 0.09);
  vec3 col = mix(mix(c0, c2, 0.32), c2, 0.45 * tint);
  col = mix(col, c1, clamp(hot * hot, 0.0, 1.0) * 0.42);
  float a = mix(face, min(1.0, 0.70 * face + 0.50 * haloA), soft);
  return vec4(inked(col, dist), a * step(0.004, live));
}`,
});

// A low drifting bank of mist with billowing lobes and a wavy crest that catches the light from above.
export const mistBank = defineShape({
  name: 'mist-bank',
  about: 'A low drifting bank of billowing mist with a wavy crest catching the light from above.',
  params: { crest: 0.6, drift: 0, wisp: 0.75 },
  glsl: `vec4 shape(vec2 uv) {
  float soft = step(0.2, EDGE);
  vec2 w = uv * SIZE;
  float unit = min(SIZE.y, 0.26 * SIZE.x);
  float crestU = mix(-0.46, 0.14, clamp(p_crest, 0.0, 1.0))
    + 0.16 * sin(3.2 * uv.x + p_drift * 1.5)
    + 0.08 * sin(6.4 * uv.x - p_drift * 2.0) * p_wisp;
  float crest = crestU * SIZE.y;
  float dist = max(w.y - crest, -w.y - 0.78 * SIZE.y);
  for (int i = 0; i < 5; ++i) {
    float n = float(i);
    float h1 = hash21(vec2(n + 0.7, PLAY));
    float h2 = hash21(vec2(n + 4.3, PLAY + 2.1));
    float lx = ((n * 0.5 - 1.0) * 0.68 + (h1 - 0.5) * 0.12) * SIZE.x;
    float ly = (crestU - (0.02 + 0.06 * h2) - 0.02 * sin(p_drift * 1.8 + n * 1.3)) * SIZE.y;
    float lr = (0.15 + 0.10 * h2) * unit;
    dist = min(dist, length(vec2(w.x - lx, w.y - ly)) - lr);
  }
  float edgeX = mix(step(abs(uv.x), 0.985), 1.0 - smoothstep(0.76, 0.99, abs(uv.x)), soft);
  float edgeY = soft > 0.5 ? 1.0 - smoothstep(0.84, 0.99, abs(uv.y)) : 1.0;
  float edge = edgeX * edgeY;
  float face = fillw(dist, 0.16) * edge;
  float haloA = soft > 0.5 ? halo(max(dist, 0.0), 0.14 * SIZE.y) * edge : 0.0;
  float high = clamp((w.y - (crest - 0.22 * SIZE.y)) / (0.34 * SIZE.y), 0.0, 1.0);
  float curl = 0.6 + 0.4 * vnoise(vec2(w.x * 2.4 + p_drift * 0.8, w.y * 5.0 - p_drift * 0.6));
  vec3 col = mix(c0, c1, smoothstep(-0.78 * SIZE.y, 0.02, w.y));
  col = mix(col, c2, high * curl * 0.9);
  float a = mix(face, min(1.0, 0.64 * face + 0.48 * haloA) * (0.78 + 0.22 * curl), soft);
  return vec4(inked(col, dist), a);
}`,
});
