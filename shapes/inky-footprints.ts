import { defineShape } from '../core/define.ts';

// Shapes for the fading inky footprints on a notebook page.
// `notebookPage` draws one ruled sheet lying flat on the floor in two passes (`layer` 0: paper stock with a
// binding tape, stitched seam and punched holes; `layer` 1: ruled lines, double margin rule and hole rings).
// `inkyPrint` stamps one wet bare footprint pointing along +x: a ragged ink mask with a feathered bleed halo,
// wet gloss streaks, torn-off spatter flecks, and an eroding fade that wipes the print out through the paper
// fibres without leaving a ghost.

export const notebookPage = defineShape({
  name: 'notebook-page',
  about: 'A ruled notebook page lying flat: paper stock with a binding tape, ruled lines, a margin rule and punched holes. Use with space: ground, layer 0 for the paper and 1 for the ruling.',
  params: { layer: 0, rows: 10, weight: 0.028, reveal: 1 },
  glsl: `float nbpRound(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
float nbpHoles(vec2 P, float A) {
  float holeX = -A + 0.46;
  float holes = 9.0;
  for (int i = 0; i < 3; i++) {
    float hy = (float(i) - 1.0) * 0.50;
    holes = min(holes, length(P - vec2(holeX, hy)) - 0.082);
  }
  return holes;
}
float nbpSheet(vec2 P, float A) {
  float x0 = -A + 0.10;
  float x1 = A - 0.10;
  vec2 mid = vec2(0.5 * (x0 + x1), 0.0);
  vec2 halfS = vec2(0.5 * (x1 - x0), 0.93);
  float sheet = nbpRound(P - mid, halfS, 0.055);
  return max(sheet, -nbpHoles(P, A));
}
float nbpReveal(vec2 P, float A, float rv) {
  float edge = 0.98 - 1.96 * clamp(rv, 0.0, 1.0);
  if (EDGE > 0.2) return smoothstep(edge, edge + 0.04, P.y);
  return step(edge, P.y);
}
vec4 shape(vec2 uv) {
  float A = max(0.5, ASPECT);
  vec2 P = vec2(uv.x * A, uv.y);
  float page = nbpSheet(P, A);
  float cov = fillw(page, 0.14);
  if (cov <= 0.002) return vec4(0.0);
  float rv = nbpReveal(P, A, p_reveal);
  cov *= rv;
  if (cov <= 0.002) return vec4(0.0);
  float x0 = -A + 0.10;
  float x1 = A - 0.10;
  float holeX = -A + 0.46;

  if (p_layer < 0.5) {
    // Paper stock: cream sheet with a gentle light falloff, fibre tooth and a soft rim.
    float fibre = vnoise(P * 7.5 + vec2(PLAY * 13.0, 2.3));
    float grain = vnoise(P * 25.0 + vec2(5.1, PLAY * 9.0));
    float lit = clamp((P.x - x0) / (x1 - x0), 0.0, 1.0);
    float shade = clamp(0.06 + 0.26 * lit + 0.06 * fibre + 0.03 * grain, 0.0, 0.55);
    vec3 stock = mix(c0, c1, shade);
    // Coloured binding tape along the left edge with a woven grain and a stitched seam.
    float tapeX = x0 + 0.26;
    float tape = 1.0 - smoothstep(tapeX - 0.010, tapeX + 0.010, P.x);
    float weave = 0.5 + 0.5 * vnoise(P * vec2(24.0, 7.0) + vec2(PLAY * 6.0, 4.2));
    vec3 tapeCol = mix(c2, c1, 0.08 + 0.16 * weave);
    stock = mix(stock, tapeCol, tape);
    float stitch = stroke(P.x - tapeX + 0.032, 0.006) * step(0.42, fract(P.y * 8.0 + PLAY * 3.0));
    stock = mix(stock, mix(c2, c0, 0.45), 0.6 * stitch * tape);
    // Lit paper edge, and a shaded rim around every punched hole.
    float rim = 1.0 - smoothstep(0.0, 0.045, -page);
    stock = mix(stock, mix(c0, c1, 0.2), 0.28 * rim);
    float hd = nbpHoles(P, A);
    float hrim = (1.0 - smoothstep(0.0, 0.055, hd)) * (1.0 - tape);
    stock = mix(stock, mix(c1, c2, 0.25), 0.5 * hrim);
    return vec4(inked(stock, page * 2.0), cov);
  }

  // Ruling pass: horizontal rules, a double margin line and reinforcement rings around the holes.
  float onPage = fillw(page + 0.03, 0.14) * rv;
  if (onPage <= 0.002) return vec4(0.0);
  float rows = max(3.0, floor(p_rows + 0.5));
  float weight = max(p_weight, 0.008);
  float yTop = 0.62;
  float yBot = -0.68;
  float gap = (yTop - yBot) / max(rows - 1.0, 1.0);
  float k = clamp(floor((P.y - yBot) / gap + 0.5), 0.0, rows - 1.0);
  float lineY = yBot + gap * k;
  float xStart = x0 + 0.86;
  float xEnd = x1 - 0.14;
  float span = fillw(max(xStart - P.x, P.x - xEnd), 0.18);
  float lines = stroke(P.y - lineY, weight) * span;
  float xM = x0 + 0.84;
  float ySpan = fillw(max(P.y - 0.80, -0.80 - P.y), 0.18);
  float margin = max(stroke(P.x - xM, weight * 2.2), stroke(P.x - xM - 0.052, weight * 1.1)) * ySpan;
  // A solid printed header band along the top of the ruled area.
  float headD = max(abs(P.y - 0.76) - 0.055, max(xStart - P.x, P.x - xEnd));
  float header = fillw(headD, 0.22);
  float rings = 9.0;
  for (int i = 0; i < 3; i++) {
    float hy = (float(i) - 1.0) * 0.50;
    rings = min(rings, stroke(length(P - vec2(holeX, hy)) - 0.100, 0.021));
  }
  float aL = lines * onPage;
  float aH = header * onPage;
  float aM = margin * onPage;
  float aR = rings * onPage;
  float a = clamp(max(max(aL, aH), max(aM, aR)), 0.0, 1.0);
  if (a <= 0.002) return vec4(0.0);
  vec3 col = (c0 * (aL + aH) + c2 * aM + c1 * aR) / max(aL + aH + aM + aR, 1e-4);
  return vec4(col, a);
}`,
});

export const inkyPrint = defineShape({
  name: 'inky-print',
  about: 'One wet inky bare footprint pointing along +x with a ragged edge, bleeding halo, spatter flecks and a fibre-eroding fade.',
  params: { press: 1, bleed: 1, fade: 0, wet: 1, side: 1, scatter: 1, gloss: 1 },
  glsl: `float ipSm(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 1e-4), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
float ipEll(vec2 p, vec2 c, vec2 r) {
  vec2 q = (p - c) / r;
  return (length(q) - 1.0) * min(r.x, r.y);
}
float ipFoot(vec2 q) {
  float heel = ipEll(q, vec2(-1.006, 0.031), vec2(0.357, 0.312));
  float mid = ipEll(q, vec2(-0.329, -0.076), vec2(0.622, 0.251));
  float ball = ipEll(q, vec2(0.293, -0.038), vec2(0.567, 0.480));
  float d = ipSm(ipSm(heel, mid, 0.10), ball, 0.12);
  float arch = ipEll(q, vec2(-0.256, 0.328), vec2(0.494, 0.221));
  d = -ipSm(-d, arch, 0.09);
  float toes = ipEll(q, vec2(1.097, 0.351), vec2(0.216, 0.149));
  toes = min(toes, ipEll(q, vec2(1.198, 0.030), vec2(0.183, 0.125)));
  toes = min(toes, ipEll(q, vec2(1.125, -0.198), vec2(0.161, 0.108)));
  toes = min(toes, ipEll(q, vec2(0.960, -0.381), vec2(0.141, 0.095)));
  toes = min(toes, ipEll(q, vec2(0.741, -0.518), vec2(0.124, 0.082)));
  return min(d, toes);
}
vec4 shape(vec2 uv) {
  float A = max(0.5, ASPECT);
  float fade = clamp(p_fade, 0.0, 1.0);
  if (fade >= 0.9995) return vec4(0.0);
  float press = clamp(p_press, 0.0, 1.0);
  float bleed = clamp(p_bleed, 0.0, 2.2);
  float wet = clamp(p_wet, 0.0, 1.0);
  float scatter = clamp(p_scatter, 0.0, 1.5);
  vec2 P = vec2(uv.x * A, uv.y);
  float mirror = p_side < 0.0 ? -1.0 : 1.0;
  vec2 S = vec2(P.x, P.y * mirror) / mix(0.84, 1.0, press);

  // Ragged ink edge soaked along the paper fibres.
  float wob1 = vnoise(S * 2.7 + vec2(PLAY * 19.0, 3.1)) - 0.5;
  float wob2 = vnoise(S * 6.8 + vec2(7.3, PLAY * 11.0)) - 0.5;
  float foot = ipFoot(S) + (wob1 * 0.045 + wob2 * 0.022) * (0.7 + 0.45 * bleed);

  // Spatter flecks flung off the heel and toes of the stepping foot.
  float fleck = 9.0;
  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    float h1 = hash21(vec2(fi * 7.13 + 1.7, PLAY * 17.0 + fi));
    float h2 = hash21(vec2(fi * 3.71 + 9.2, PLAY * 23.0 + fi * 1.3));
    float h3 = hash21(vec2(fi * 5.37 + 4.4, PLAY * 29.0 + fi * 2.1));
    float ang = h1 * 6.2831853;
    vec2 fc = vec2(cos(ang) * (1.10 + 0.34 * h2), sin(ang) * (0.56 + 0.13 * h2));
    float fr = (0.028 + 0.062 * h3) * (0.62 + 0.46 * scatter) * (0.75 + 0.25 * bleed);
    fleck = min(fleck, length(S - fc) - fr);
  }
  fleck += wob1 * 0.035;
  float ink = min(foot, fleck);

  // Bleed halo: diluted ink wicking outward into the paper fibres.
  float haloW = (0.03 + 0.075 * bleed) * (1.0 + 0.35 * vnoise(S * 3.3 + vec2(PLAY * 9.0, 1.5)));
  float halo = ink - haloW;

  // Erode the ink away through the fibres as it fades; rough edges and thin flecks go first.
  float er = fade * 1.5;
  float fib1 = vnoise(S * 5.0 + vec2(PLAY * 13.0, 2.0));
  float fib2 = vnoise(S * 14.0 + vec2(4.0, PLAY * 7.0));
  float dBody = ink + er * (0.52 + 0.85 * fib1) + (fib2 - 0.5) * 0.09 * fade;
  float dHalo = halo + er * (0.68 + 0.90 * fib1);
  float bodyMask = fillw(dBody, 0.28);
  float haloMask = fillw(dHalo, 0.30);
  float cov = max(bodyMask, haloMask);
  if (cov <= 0.002) return vec4(0.0);
  cov *= 1.0 - smoothstep(0.92, 0.99, max(abs(uv.x), abs(uv.y)));
  if (cov <= 0.002) return vec4(0.0);

  // Ink density: deep pooled ink in the pressed sole, lighter diluted wash in the bleed fringe.
  float blotch = vnoise(S * 3.4 + vec2(PLAY * 5.0, 1.7));
  float speck = vnoise(S * 17.0 + vec2(2.2, PLAY * 4.0));
  float dense = clamp(0.62 + 0.22 * blotch + 0.14 * (1.0 - fib2) + 0.06 * speck, 0.0, 1.0);
  dense = mix(dense, 0.14, fade * 0.78);
  vec3 inkDeep = mix(c0, c1, clamp(dense + 0.12, 0.0, 1.0));
  vec3 inkWash = mix(c0, c1, clamp(0.16 + 0.10 * blotch + 0.12 * fib1, 0.0, 1.0));
  // Paper tooth shows through where the press was light.
  float tooth = smoothstep(0.62, 0.86, speck) * 0.10 * (1.0 - fade);
  inkDeep = mix(inkDeep, inkWash, tooth);
  // Wet gloss streaks on fresh ink, drying away as the print fades.
  float sheen = smoothstep(0.56, 0.88, vnoise(S * vec2(2.2, 6.5) + vec2(PLAY * 8.0, 1.2)));
  sheen *= wet * bodyMask * (1.0 - fade);
  inkDeep = mix(inkDeep, c2, 0.38 * clamp(p_gloss, 0.0, 1.0) * sheen);

  vec3 col = mix(inkWash, inkDeep, bodyMask);
  col = inked(col, min(dBody, dHalo) * 0.30);
  return vec4(col, cov);
}`,
});
