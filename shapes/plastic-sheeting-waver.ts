import { defineShape } from '../core/define.ts';

// Hanging thin plastic film: translucent body, drape folds gathered toward the top, diagonal
// crinkles and crossing creases, and bright glints caught on the fold crests. Everything wavering
// from one phase so the folds and the light they throw stay in step.
export const plasticSheet = defineShape({
  name: 'plastic-sheeting-film',
  about: 'A thin hanging plastic sheet with wavering folds, crinkled creases and glints caught along the ridges.',
  params: { folds: 7, waver: 0.55, phase: 0, sheen: 0.75, crinkle: 0.5, glint: 0.8 },
  glsl: `vec4 shape(vec2 uv) {
  float ph = p_phase;
  float x = uv.x;
  float y = uv.y;

  // draught sway of the hanging film and its flapping side edges
  float drape = p_waver * (0.06 * sin(ph + 1.9 * y + 0.8) + 0.03 * sin(2.0 * ph - 2.6 * y + 1.5 * x));
  float sx = x + drape * (0.45 + 0.55 * y);
  float hem = 0.8 - 0.03 * sin(x * 2.7 + 0.6) - 0.024 * p_waver * sin(ph + 3.2 * x) - 0.012 * sin(5.3 * x + 1.0);
  float top = 0.84 - 0.028 * cos(x * 3.14159) * (0.55 + 0.45 * p_waver) - 0.012 * sin(x * 7.1 + 0.4);
  float side = 0.84 + 0.026 * p_waver * sin(ph + y * 3.2 + 0.7) - 0.008 * y;
  float d = max(abs(sx) - side, max(y - top, -hem - y));

  // drape folds: gathered toward the top, opening toward the hem, pushed about by noise and the draught
  float gather = 0.66 + 0.34 * (0.5 - 0.5 * y);
  vec2 q = vec2(sx * 2.0 + 0.26 * sin(ph + 2.0 * y), y * 1.9 + 0.2 * sin(ph + 2.6 * sx));
  float n = fbm(q + PLAY * 6.3);
  float n2 = fbm(q * 2.7 + vec2(0.3 * sin(ph * 1.3 + 0.7), 0.26 * sin(ph + 1.1)) + PLAY * 9.2);
  float fq = sx * gather * p_folds * 3.14159 + 0.95 * p_waver * sin(ph + 1.7 * y + sx * 1.3) + 2.4 * (n - 0.5) + 1.1 * (n2 - 0.5) + 0.45 * sin(3.1 * y + 0.55 * p_folds * sx) + 1.25 * sx * y;
  float ridge = 0.5 + 0.5 * cos(fq);
  float crest = pow(ridge, 4.0);
  float sharp = pow(ridge, 10.0);

  // diagonal crinkles and fine stretched creases of thin plastic
  float crinkle = smoothstep(0.38, 0.7, n);
  float fine = 0.5 + 0.5 * sin(22.0 * (0.66 * sx + 0.72 * y) + 9.0 * n + 1.3 * sin(ph));
  float crease = smoothstep(0.8, 0.97, fine) * crinkle;
  float crease2 = smoothstep(0.84, 0.98, 0.5 + 0.5 * sin(17.0 * (0.72 * sx - 0.5 * y) + 12.0 * n2 - 1.4 * sin(ph + 0.6))) * smoothstep(0.35, 0.7, n2);
  // a second, crossing set of soft folds so the sheet is not evenly striped
  float cross = pow(0.5 + 0.5 * cos(4.6 * sx - 3.2 * y + 2.4 * n + 0.7 * ph + 1.1 * sx * y), 4.0);

  // light specks sliding down the fold crests
  float bead = 0.5 + 0.5 * sin(fq * 0.5 + 2.2 * y - 2.0 * ph + n * 5.0);
  float spark = pow(bead, 14.0) * smoothstep(0.26, 0.8, ridge) * (0.35 + 0.65 * crinkle) * p_glint;

  float lit = clamp(0.14 + 0.52 * ridge + 0.3 * crinkle + 0.24 * cross + 0.18 * crease2 + 0.1 * sin(ph + y * 2.0), 0.0, 1.0);
  vec3 col = mix(c0, c1, lit);
  col = mix(col, c2, clamp(p_sheen * (0.6 * crest + 0.42 * sharp + 0.52 * crease + 0.4 * crease2 + 0.78 * spark + 0.25 * cross * crinkle) + 0.12 * crinkle, 0.0, 1.0));

  if (EDGE > 0.2) {
    // see-through film: soft translucent body, brighter along ridges, creases and flashes
    float mask = 1.0 - smoothstep(-0.028, 0.02, d);
    float a = mask * (0.2 + 0.26 * ridge + 0.22 * crest + 0.18 * crinkle + 0.28 * crease + 0.24 * crease2 + 0.5 * spark + 0.18 * cross);
    a *= 0.76 + 0.24 * smoothstep(-0.15, 0.25, y);
    return vec4(col, clamp(a * (0.56 + 0.44 * p_sheen), 0.0, 1.0));
  }
  // flat style: solid sheet with ink outline and bold fold bands
  vec3 flatCol = mix(c0, c1, smoothstep(0.3, 0.58, ridge + 0.16 * crinkle));
  flatCol = mix(flatCol, c2, step(0.54, crest + 0.45 * crease + 0.4 * spark));
  flatCol = mix(flatCol, c2, 0.5 * step(0.62, crinkle) * step(0.35, ridge));
  return vec4(inked(flatCol, d), fillw(d, 0.24));
}`,
});

// The transmitted light thrown on the floor: an irregular pool split into wavering fold caustic
// bands, a crossing crinkle network, focused crests and a bright leak fringe under the hem.
export const plasticCast = defineShape({
  name: 'plastic-sheeting-cast',
  about: 'A wavering pool of light thrown on the floor through plastic folds, with bright focused caustic filaments and a leak fringe.',
  params: { folds: 7, waver: 0.55, phase: 0, sheen: 0.75, crinkle: 0.5, reach: 0.78 },
  glsl: `vec4 shape(vec2 uv) {
  float ph = p_phase;
  vec2 p = uv;
  // the whole projection wobbles with the draught
  vec2 q = p + 0.07 * p_waver * vec2(sin(ph + 2.2 * p.y + 0.6), sin(ph + 2.7 * p.x + 1.1));
  float n = fbm(q * 2.0 + vec2(0.25 * sin(ph + p.y * 2.0), 0.18 * sin(ph * 0.5 + p.x * 2.0)) + PLAY * 5.1);
  float n2 = fbm(q * 3.4 - vec2(0.2 * sin(ph * 0.8), 0.22 * sin(ph + 1.4)) + PLAY * 8.7);

  // irregular soft boundary of the thrown light pool
  float rr = length(vec2(q.x * 0.9, q.y * 1.02));
  float rimWob = 0.1 * p_waver * sin(ph + 2.6 * q.x + 1.2 * q.y) + 0.1 * (n - 0.5);
  float edge = rr + rimWob - p_reach;

  // fold lenses: irregular focused bands of light along the folds, pinching and widening as the film ripples
  float fx = q.x + 0.19 * p_waver * sin(ph + 2.4 * q.y + 1.1 * q.x) + 0.08 * sin(2.0 * ph + 3.2 * q.y + 0.4);
  float pinch = 0.72 + 0.28 * sin(q.y * 2.3 + q.x * 1.2 + 1.5 * n + 0.4);
  float fq = fx * p_folds * pinch * 3.14159 + 1.0 * p_waver * sin(ph + 1.6 * q.y) + 4.2 * (n - 0.5) + 2.2 * (n2 - 0.5);
  float ridge = 0.5 + 0.5 * cos(fq);
  float band = pow(ridge, 3.5) * (0.55 + 0.45 * sin(q.x * 2.1 + q.y * 1.7 + 1.6 * n2 + 0.6 * ph + 1.2));
  float glowBand = pow(ridge, 1.5) * (0.68 + 0.32 * sin(q.x * 1.8 - q.y * 1.4 + 2.0 * n + 0.5));

  // crossing crinkle caustics forming a wobbly network of bright filaments
  float crq = (q.x * 1.15 + q.y * 1.25) * 8.0 + 6.5 * n + 2.4 * sin(ph + q.y * 4.0);
  float crinkle = pow(0.5 + 0.5 * sin(crq), 3.0);
  float crq2 = (q.x * 1.5 - q.y * 1.05) * 6.5 + 5.2 * n2 - 1.8 * sin(ph + q.x * 3.0);
  float crinkle2 = pow(0.5 + 0.5 * sin(crq2), 5.0);
  float caustic = (band * 0.62 + crinkle * (0.45 + 0.55 * glowBand) + crinkle2 * (0.34 + 0.46 * ridge)) * (0.45 + 0.55 * smoothstep(0.2, 0.8, n));

  // light falls off toward the pool edge, with a bright fringe leaking under the hem
  float inside = 1.0 - smoothstep(-0.22, 0.02, edge);
  float fringe = smoothstep(-0.34, -0.1, edge) * (1.0 - smoothstep(-0.1, 0.04, edge));
  float pool = inside * (0.17 + 0.38 * glowBand + 0.14 * n + 0.1 * crinkle2) + 0.5 * fringe * (0.55 + 0.45 * ridge);
  float amt = clamp(pool * (0.52 + 0.46 * p_sheen) + inside * caustic * p_sheen * 0.85, 0.0, 1.25);

  vec3 col = mix(c0, c1, clamp(0.12 + 0.68 * glowBand + 0.38 * crinkle + 0.24 * n, 0.0, 1.0));
  col = mix(col, c2, clamp(0.42 * band + 0.24 * crinkle * band + 0.26 * crinkle2 + 0.22 * fringe, 0.0, 1.0));

  if (EDGE > 0.2) {
    float a = clamp(amt * 0.8, 0.0, 1.0) * (1.0 - smoothstep(-0.06, 0.0, edge));
    return vec4(col, a);
  }
  // flat style: solid glowing pool with bold wavy caustic bands and an ink rim
  vec3 flatCol = mix(c0, c1, smoothstep(0.32, 0.56, glowBand + 0.3 * n + 0.15 * crinkle));
  flatCol = mix(flatCol, c2, step(0.46, band + 0.34 * crinkle + 0.24 * crinkle2 + 0.3 * fringe));
  return vec4(inked(flatCol, edge), fillw(edge, 0.24));
}`,
});

// Soft backlight blooming behind and around the sheeting, sliced into shadows and shafts by the folds.
export const plasticBloom = defineShape({
  name: 'plastic-sheeting-bloom',
  about: 'A soft backlight halo behind the sheeting, split into wavering fold shafts.',
  params: { folds: 5, waver: 0.5, phase: 0, strength: 0.7, crinkle: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  float ph = p_phase;
  vec2 q = uv;
  float rr = length(vec2(q.x * 0.92, q.y * 0.96));
  float n = fbm(vec2(q.x * 2.2 + 0.12 * sin(ph), q.y * 1.7 + 0.1 * sin(ph * 0.7)) + PLAY * 4.7);
  float sway = 0.06 * p_waver * sin(ph + 2.0 * q.y + 0.7);
  float fq = (q.x + sway) * p_folds * 3.14159 + 0.8 * p_waver * sin(ph + 1.3 * q.y + 0.5);
  float ridge = 0.5 + 0.5 * cos(fq);
  float shafts = 0.35 + 0.65 * pow(ridge, 1.6);
  float haloOut = 1.0 - smoothstep(0.32, 0.98, rr + 0.06 * (n - 0.5) + 0.05 * p_waver * sin(ph + 2.4 * q.x));
  float amt = haloOut * (0.22 + 0.42 * shafts + 0.22 * n) * p_strength;
  vec3 col = mix(c0, c1, clamp(0.15 + 0.7 * shafts + 0.25 * n, 0.0, 1.0));
  col = mix(col, c2, clamp(0.65 * pow(ridge, 5.0) * haloOut + 0.12 * p_strength, 0.0, 1.0));
  if (EDGE > 0.2) {
    float a = clamp(amt * (0.92 - 0.22 * rr), 0.0, 1.0);
    return vec4(col, a);
  }
  float d = max(rr - 0.82 + 0.05 * (n - 0.5) + 0.04 * p_waver * sin(ph + 2.2 * q.x), max(abs(q.x), abs(q.y)) - 0.98);
  vec3 flatCol = mix(c0, c1, smoothstep(0.35, 0.6, ridge + 0.15 * n));
  flatCol = mix(flatCol, c2, step(0.62, pow(ridge, 4.0) + 0.2 * n));
  return vec4(inked(flatCol, d), fillw(d, 0.24));
}`,
});

// Small flat fallback for the solid weights hanging at the bottom hem of the sheeting.
export const plasticClasp = defineShape({
  name: 'plastic-sheeting-clasp',
  about: 'A small rounded weight clasp with a lit face, used as the flat drawing of the hanging hem weights.',
  params: { r: 0.8 },
  glsl: `vec4 shape(vec2 uv) {
  float d = length(uv) - p_r;
  vec3 col = mix(c0, c1, (1.0 - smoothstep(-0.2, 0.4, uv.y)));
  col = mix(col, c2, (1.0 - smoothstep(-0.35, 0.15, length(uv + vec2(0.22, 0.26)))));
  return vec4(inked(col, d), fillw(d, 0.3));
}`,
});
