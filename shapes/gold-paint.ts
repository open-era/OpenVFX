import { defineShape } from '../core/define.ts';

// Shapes for gilded lettering seen through a painted surface: a painted plaque whose brushwork and raised frame a
// glossy sheen sweeps across, and one gilded letter from a 5 by 7 cell mask that goes from an embossed ridge under
// paint to bare metal with a glint running across it. Colours always come from c0, c1 and c2.

const SD = `
float sdRound(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - r;
}`;

export const paintedPlaque = defineShape({
  name: 'gold-paint-plaque',
  about: 'A painted plaque with brushed paint, a raised bevel frame and an inner shadow; a diagonal gloss band sweeps across it. c0 lit paint, c1 deep paint and shade, c2 gloss highlight.',
  params: { sweep: -1.6, gloss: 1, grain: 1 },
  glsl: `${SD}
vec4 shape(vec2 uv) {
  vec2 sz = SIZE;
  vec2 p = uv * sz;
  float minS = min(sz.x, sz.y);
  float r = minS * 0.12;
  float fw = minS * 0.115;
  vec2 bOut = sz - vec2(0.10);
  float sdO = sdRound(p, bOut, r);
  float rIn = max(0.02, r - fw * 0.6);
  vec2 bIn = bOut - vec2(fw);
  float sdI = sdRound(p, bIn, rIn);
  float inner = fillw(sdI, 0.4);
  float cover = fillw(sdO, 0.5);
  // Brushed paint texture, mostly horizontal strokes.
  float br1 = fbm(vec2(p.x * 0.85 + SEED * 3.1, p.y * 4.4 + SEED * 7.0));
  float br2 = fbm(vec2(p.x * 2.1 - SEED * 5.0, p.y * 10.5 + SEED * 2.0));
  float brush = clamp(0.62 * br1 + 0.38 * br2, 0.0, 1.0);
  float mott = fbm(p * 1.6 + vec2(SEED * 9.0, SEED * 4.0));
  float paint = clamp(0.12 + 0.66 * p_grain * (brush - 0.16) + 0.2 * (mott - 0.5), 0.0, 1.0);
  vec3 base = mix(c1 * 0.72, c0, paint);
  base = mix(base, c0, 0.14 * smoothstep(0.55, 0.9, brush));
  // Frame bevel lit from the upper left.
  float gx = sdRound(p + vec2(0.02, 0.0), bIn, rIn) - sdRound(p - vec2(0.02, 0.0), bIn, rIn);
  float gy = sdRound(p + vec2(0.0, 0.02), bIn, rIn) - sdRound(p - vec2(0.0, 0.02), bIn, rIn);
  float frameLit = clamp(0.5 + 0.5 * dot(normalize(vec2(gx, gy) + vec2(1e-4)), normalize(vec2(-0.55, 0.83))), 0.0, 1.0);
  vec3 frameCol = mix(c1, c0, 0.30 + 0.42 * frameLit);
  frameCol = mix(frameCol, c2, 0.78 * smoothstep(0.35, 0.85, frameLit));
  frameCol = mix(frameCol, c1 * 0.62, 0.55 * (1.0 - smoothstep(0.10, 0.44, frameLit)));
  // Inner edge shade cast by the raised frame.
  float rim = 1.0 - smoothstep(0.0, fw * 1.3, -sdI);
  base = mix(base, c1 * 0.55, 0.5 * rim);
  // Sweeping gloss band and its trailing echo.
  float sc = (p.x / sz.x) * 0.86 + (p.y / sz.y) * 0.42;
  float band = 1.0 - smoothstep(0.0, 0.48, abs(sc - p_sweep));
  float core = 1.0 - smoothstep(0.0, 0.17, abs(sc - p_sweep - 0.035));
  float echo = 1.0 - smoothstep(0.0, 0.24, abs(sc - p_sweep + 0.34));
  base = mix(base, c0, 0.34 * band * band * p_gloss);
  base = mix(base, c2, 0.62 * band * band * p_gloss);
  base = mix(base, c2, 0.80 * core * p_gloss);
  base = mix(base, c2, 0.22 * echo * echo * p_gloss);
  frameCol = mix(frameCol, c2, 0.55 * band * band * p_gloss);
  vec3 col = mix(frameCol, base, inner);
  col *= 0.80 + 0.20 * (1.0 - smoothstep(0.3, 1.05, length(uv)));
  col = inked(col, sdO / sz.y * 0.62);
  return vec4(col, cover);
}`,
});

const GLYPH = `
float bitAt(float m, float i) { return mod(floor(m / exp2(i)), 2.0); }
float sdCell(vec2 q, vec2 c, float on) {
  vec2 d = abs(q - c) - vec2(0.36);
  float box = length(max(d, vec2(0.0))) + min(max(d.x, d.y), 0.0) - 0.12;
  return mix(100.0, box, step(0.5, on));
}
float rowD(vec2 q, float y, float m) {
  float g = sdCell(q, vec2(-2.0, y), bitAt(m, 0.0));
  g = min(g, sdCell(q, vec2(-1.0, y), bitAt(m, 1.0)));
  g = min(g, sdCell(q, vec2( 0.0, y), bitAt(m, 2.0)));
  g = min(g, sdCell(q, vec2( 1.0, y), bitAt(m, 3.0)));
  g = min(g, sdCell(q, vec2( 2.0, y), bitAt(m, 4.0)));
  return g;
}
float glyphD(vec2 q) {
  float g = rowD(q, 3.0, p_r0);
  g = min(g, rowD(q, 2.0, p_r1));
  g = min(g, rowD(q, 1.0, p_r2));
  g = min(g, rowD(q, 0.0, p_r3));
  g = min(g, rowD(q, -1.0, p_r4));
  g = min(g, rowD(q, -2.0, p_r5));
  g = min(g, rowD(q, -3.0, p_r6));
  return g;
}`;

export const gildedLetter = defineShape({
  name: 'gold-paint-letter',
  about: 'One gilded letter from a 5 by 7 cell mask: an embossed ridge under a clinging ragged paint film that opens onto brushed metal with a diagonal glint sweeping across. c0 gold metal, c1 bright specular, c2 paint film and shade.',
  params: { r0: 0, r1: 0, r2: 0, r3: 0, r4: 0, r5: 0, r6: 0, film: 1, glint: 9, polish: 1 },
  glsl: `${GLYPH}
vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(3.1, 4.3);
  float d = glyphD(q);
  // Emboss light from the upper left, from the gradient of the stroke field.
  float gx = glyphD(q + vec2(0.10, 0.0)) - glyphD(q - vec2(0.10, 0.0));
  float gy = glyphD(q + vec2(0.0, 0.10)) - glyphD(q - vec2(0.0, 0.10));
  vec2 n = normalize(vec2(gx, gy) + vec2(1e-4));
  float lit = clamp(0.5 + 0.5 * dot(n, normalize(vec2(-0.55, 0.84))), 0.0, 1.0);
  float deep = clamp(-d / 0.48, 0.0, 1.0);
  // Ragged paint film clinging to the stroke: 1 fully painted over, 0 bare gold.
  float flA = vnoise(q * 1.55 + vec2(SEED * 9.0, SEED * 4.0));
  float flB = vnoise(q * 3.3 - vec2(SEED * 5.0, SEED * 7.0));
  float flake = 0.64 * flA + 0.36 * flB;
  float filmRaw = p_film * (0.70 + 0.64 * deep) + 0.48 * (flake - 0.5);
  float film = smoothstep(0.20, 0.37, filmRaw);
  // Paint film colour: a raised, lit ridge over the letter.
  float grain = 0.5 * vnoise(q * 4.2 + vec2(SEED * 8.0, SEED * 3.0)) + 0.5 * vnoise(q * 9.0 - SEED * 6.0);
  float edgeDark = 1.0 - smoothstep(0.02, 0.26, -d);
  vec3 filmCol = c2 * (0.55 + 0.58 * lit + 0.12 * (grain - 0.5));
  filmCol = mix(filmCol, c1, 0.30 * lit * smoothstep(0.08, 0.55, deep));
  filmCol = mix(filmCol, c2 * 0.42, 0.50 * edgeDark);
  // Moving diagonal glint across the gold.
  float gc = q.x * 0.86 + q.y * 0.42;
  float gd = abs(gc - p_glint);
  float line = 1.0 - smoothstep(0.0, 0.62, gd);
  float spark = 1.0 - smoothstep(0.0, 0.24, gd);
  filmCol = mix(filmCol, c1, 0.22 * line);
  // Gilded metal: brushed diagonal bands, lit top-left, core white at the glint.
  float bands = 0.5 + 0.5 * sin((q.x * 0.92 - q.y * 0.55 + 0.45 * sin(q.y * 1.3 + SEED * 5.0)) * 4.6 + 1.4);
  float polish = 0.5 * vnoise(q * 5.5 + vec2(SEED * 11.0, SEED * 2.0)) + 0.5 * vnoise(q * 11.0 - SEED * 4.0);
  vec3 goldCol = c0 * (0.46 + 0.64 * lit + 0.14 * p_polish * (polish - 0.5));
  goldCol = mix(goldCol, c1, 0.32 * p_polish * smoothstep(0.68, 0.97, bands) * (0.35 + 0.65 * lit));
  goldCol = mix(goldCol, c2, 0.26 * (1.0 - lit) * (1.0 - 0.4 * deep));
  goldCol = mix(goldCol, c1, clamp(line * 0.34 + spark * 0.55, 0.0, 1.0) * p_polish);
  vec3 col = mix(goldCol, filmCol, film);
  float cover = fillw(d, 0.22);
  col = inked(col, d * 1.15 / 4.3);
  return vec4(col, cover);
}`,
});
