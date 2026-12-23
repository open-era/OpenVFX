// Shapes for ink seeping through an existing coat of wall paint: a painted plaster swatch, the damp
// darkened paint halo ahead of the ink, the organic stain bleeding under the paint film, and wet beads.
import { defineShape } from '../core/define.ts';

/**
 * A section of painted plaster wall: an uneven hand-cut swatch of eggshell paint with roller stipple,
 * a soft diagonal sheen, a tinted bevel edge and two hairline plaster cracks that meet near the centre.
 * c0 paint body, c1 stipple shadow tint, c2 bevel and crack tint.
 */
export const paintedWall = defineShape({
  name: 'painted-wall',
  about: 'A swatch of eggshell-painted plaster with roller stipple, a soft sheen, tinted bevel and hairline cracks.',
  params: { grain: 0.8, sheen: 0.55, crack: 1, salt: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float ph = p_salt;
  vec2 panel = vec2(0.9, 0.88);
  float wx = (vnoise(vec2(uv.y * 4.5 + ph, ph * 1.7)) - 0.5) * 0.022;
  float wy = (vnoise(vec2(uv.x * 4.5 + ph * 2.3, ph * 0.9)) - 0.5) * 0.022;
  float cr = 0.1;
  vec2 q = abs(uv) - vec2(panel.x + wx, panel.y + wy) + cr;
  float sd = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - cr;
  if (sd > 0.12) return vec4(0.0);
  vec2 w = uv * SIZE.x;
  // Eggshell paint: fine orange-peel roller stipple, faint roller lanes and plaster tooth.
  float stipple = vnoise(w * 26.0 + ph) - 0.5;
  float peel = vnoise(w * 11.0 + ph * 1.3) - 0.5;
  float lane = vnoise(vec2(w.x * 6.5 + ph, w.y * 1.4)) - 0.5;
  float grain = p_grain * (0.60 * stipple + 0.40 * peel + 0.28 * lane);
  float band = w.x * 0.72 + w.y * 0.54;
  float sheen = smoothstep(0.32, 0.86, 0.5 + 0.5 * sin(band * 0.9 + ph * 0.7)) * p_sheen;
  float shade = clamp(0.5 + 0.55 * grain - 0.10 * w.y, 0.0, 1.0);
  vec3 paint = mix(c0, c1, 0.36 + 0.22 * shade + 0.12 * max(grain, 0.0));
  paint = mix(paint, c0, 0.30 * sheen);
  float bevel = smoothstep(-0.2, 0.0, sd);
  paint = mix(paint, c2, 0.44 * bevel);
  paint *= 1.0 - 0.12 * bevel;
  // Two hairline plaster cracks run down toward the seed point where the ink will seep through.
  float cy = (0.84 - w.y) / 0.82;
  float cx = -0.62 + 0.62 * cy + 0.055 * sin(cy * 9.0 + ph) + 0.07 * (vnoise(vec2(cy * 6.0, ph * 1.9)) - 0.5);
  float cd = abs(w.x - cx) - 0.009;
  float cmask = smoothstep(-0.02, 0.04, cy) * (1.0 - smoothstep(0.97, 1.06, cy));
  float crack = (1.0 - smoothstep(0.0, 0.014, cd)) * cmask * p_crack;
  float fy = (0.52 - w.y) / 0.44;
  float fx = -0.34 + 0.36 * fy + 0.04 * sin(fy * 7.0 + ph * 2.2);
  float fd = abs(w.x - fx) - 0.006;
  float fmask = smoothstep(0.0, 0.06, fy) * (1.0 - smoothstep(0.82, 0.92, fy));
  crack = max(crack, (1.0 - smoothstep(0.0, 0.012, fd)) * fmask * p_crack * 0.7);
  paint *= 1.0 - 0.42 * crack;
  paint = mix(paint, c2, 0.35 * crack);
  return vec4(inked(paint, sd * 2.6), fill(sd));
}`,
});

/**
 * Wet darkened paint ahead of the ink: a soft irregular halo of swollen, semi-gloss paint around the stain,
 * with the same roller stipple and sheen as the wall and a darker wet edge. c0 damp tint, c1 deep wet core,
 * c2 gloss highlight.
 */
export const dampSlick = defineShape({
  name: 'damp-slick',
  about: 'A soft halo of darkened damp paint swelling ahead of an ink stain, catching a wet sheen.',
  params: { salt: 1, reach: 0, feather: 0.7, grain: 0.8, sheen: 0.55, dry: 0 },
  glsl: `vec4 shape(vec2 uv) {
  if (p_reach < 0.01) return vec4(0.0);
  float ph = p_salt;
  vec2 w = uv * SIZE.x;
  float r = length(w);
  vec2 dir = w / max(r, 1e-4);
  float ang = atan(dir.y, dir.x);
  float lump = fbm(dir * 2.2 + vec2(ph, ph * 0.7));
  float fine = fbm(dir * 6.5 + vec2(ph * 1.8, ph * 0.3));
  float wob = 0.34 * (lump - 0.5) + 0.16 * p_feather * (fine - 0.5);
  float front = 0.94 + wob * (0.5 + 0.5 * p_feather) + 0.09 * sin(ang * 3.0 + ph * 1.3) + 0.045 * sin(ang * 7.0 - ph * 2.0);
  float dry = 1.0 - 0.14 * clamp(p_dry, 0.0, 1.0);
  float d = r - p_reach * 0.88 * dry * front;
  if (d > 0.25) return vec4(0.0);
  float duv = d / max(SIZE.x, 1e-4);
  float stipple = vnoise(w * 26.0 + ph) - 0.5;
  float peel = vnoise(w * 11.0 + ph * 1.3) - 0.5;
  float grain = p_grain * (0.60 * stipple + 0.40 * peel);
  float band = w.x * 0.72 + w.y * 0.54;
  float sheen = smoothstep(0.32, 0.86, 0.5 + 0.5 * sin(band * 0.9 + ph * 0.7)) * p_sheen;
  float wet = clamp(-d / max(p_reach * 0.26, 0.05), 0.0, 1.0);
  float edge = 1.0 - smoothstep(-p_reach * 0.14, 0.0, d);
  vec3 col = mix(c1, c0, 0.44 + 0.42 * wet + 0.14 * edge);
  col *= 1.0 + 0.45 * grain;
  col *= 1.0 + 0.22 * sheen;
  col = mix(col, c2, 0.10 * sheen + 0.08 * edge);
  vec3 outCol = EDGE > 0.2 ? col : inked(col, duv * 2.4);
  float cov = EDGE > 0.2 ? (1.0 - smoothstep(-0.085, 0.0, duv)) * 0.88 : fillw(duv + 0.012, 0.45);
  return vec4(outCol, cov);
}`,
});

/**
 * The ink emerging under the paint: an organic blot whose ragged front spreads from a seed point, deep
 * ink in the middle, a wet ring at the rim, and the wall's own stipple and sheen showing over the film.
 * c0 wet ink body, c1 dense deep ink, c2 damp rim and paint sheen.
 */
export const seepingStain = defineShape({
  name: 'seeping-stain',
  about: 'An organic ink blot spreading beneath a paint film, with a deep core, wet rim and paint texture over it.',
  params: { salt: 1, grow: 0, feather: 0.7, soak: 0.55, grain: 0.8, sheen: 0.55, dry: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float grow = clamp(p_grow, 0.0, 1.0);
  if (grow < 0.004) return vec4(0.0);
  float ph = p_salt;
  vec2 q = uv;
  float r = length(q);
  vec2 dir = q / max(r, 1e-4);
  float ang = atan(q.y, q.x);
  float lump = fbm(dir * 2.2 + vec2(ph, ph * 0.7));
  float fine = fbm(dir * 6.5 + vec2(ph * 1.8, ph * 0.3));
  float wob = 0.36 * (lump - 0.5) + 0.20 * p_feather * (fine - 0.5);
  float front = 0.84 + wob * (0.5 + 0.5 * p_feather) + 0.10 * sin(ang * 3.0 + ph * 1.3) + 0.05 * sin(ang * 7.0 - ph * 2.0);
  float reach = mix(0.022, 0.72, grow);
  float d = r - reach * front;
  if (d > 0.12) return vec4(0.0);
  vec2 w = q * SIZE.x;
  float stipple = vnoise(w * 26.0 + ph) - 0.5;
  float peel = vnoise(w * 11.0 + ph * 1.3) - 0.5;
  float grain = p_grain * (0.60 * stipple + 0.40 * peel);
  float band = w.x * 0.72 + w.y * 0.54;
  float sheen = smoothstep(0.32, 0.86, 0.5 + 0.5 * sin(band * 0.9 + ph * 0.7)) * p_sheen;
  float deep = clamp(-d / (0.055 + 0.16 * p_soak), 0.0, 1.0);
  float ring = smoothstep(-0.10, -0.038, d) * (1.0 - smoothstep(-0.038, -0.008, d));
  float wetRing = 0.72 * ring * (1.0 - 0.55 * clamp(p_dry, 0.0, 1.0));
  float mote = fbm(q * 7.0 + ph * 3.0) - 0.5;
  vec3 ink = mix(c0, c1, smoothstep(0.50, 0.92, deep));
  ink = mix(ink, c2, wetRing);
  // The existing coat of paint stays over the stain: stipple and eggshell sheen run across it unbroken.
  ink *= 1.0 + 0.55 * grain + 0.30 * p_feather * mote;
  ink = mix(ink, c2, 0.16 * sheen);
  float cov = fillw(d + 0.004, 0.45);
  return vec4(inked(ink, d * 2.6), cov);
}`,
});

/**
 * Small wet ink beads pushing through pinholes in the paint around the spreading front, each with a dark
 * body and a bright wet glint. c0 bead body, c1 dense bead core, c2 glint.
 */
export const inkBeads = defineShape({
  name: 'ink-beads',
  about: 'Small wet ink beads emerging through pinholes in the paint with a bright glint on each.',
  params: { salt: 1, grow: 0, count: 5, feather: 0.7 },
  glsl: `vec4 shape(vec2 uv) {
  float ph = p_salt;
  float grow = clamp(p_grow, 0.0, 1.0);
  float cnt = floor(p_count + 0.5);
  if (grow < 0.004 || cnt < 0.5) return vec4(0.0);
  float d = 1e3;
  vec2 center = vec2(0.0);
  float beadR = 0.0;
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    if (fi < cnt) {
      float h1 = hash21(vec2(fi * 7.13 + 1.7, ph));
      float h2 = hash21(vec2(fi * 3.71 + 4.2, ph + 2.4));
      float h3 = hash21(vec2(fi * 5.37 + 2.9, ph + 6.1));
      float a = fi * 2.39996 + ph * 2.0 + (h1 - 0.5) * 0.5;
      float rr = (0.55 + 0.35 * h2) * mix(0.06, 0.92, grow);
      vec2 c = vec2(cos(a), sin(a)) * rr;
      float born = 0.08 + 0.52 * h3;
      float pop = smoothstep(0.0, 1.0, clamp((grow - born) / 0.20, 0.0, 1.0));
      float rad = (0.034 + 0.046 * h1) * (0.7 + 0.3 * p_feather) * sqrt(pop) * (0.8 + 0.4 * h2);
      float di = length(uv - c) - rad;
      if (di < d) { d = di; center = c; beadR = rad; }
    }
  }
  if (d > 0.06) return vec4(0.0);
  float rel = length(uv - center) / max(beadR, 1e-3);
  vec3 col = mix(c1, c0, smoothstep(0.15, 0.85, rel));
  float hl = length((uv - center) - vec2(-0.30, 0.34) * beadR) / max(beadR, 1e-3);
  col = mix(col, c2, 0.9 * (1.0 - smoothstep(0.18, 0.62, hl)));
  return vec4(inked(col, d * 3.0), fillw(d, 0.05));
}`,
});
