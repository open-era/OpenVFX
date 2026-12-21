// Shapes for ambient.grain-scraper-level: a woven stave grain basket with rope hoops, the granular grain
// mass inside its mouth (heaped at first, then shaved flat by the moving cut line), and a wooden scraper board
// with a metal levelling lip and a D-handle.
import { defineShape } from '../core/define.ts';

/** A tapered wooden stave basket seen slightly from above, with a folded rim and two rope hoops. */
export const grainBasket = defineShape({
  name: 'grain-scraper-basket',
  about: 'A tapered stave grain basket with a folded rim, dark mouth and two rope hoops.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  float x = abs(q.x);
  // Body: wide at the mouth, narrower toward the foot, with a front-bowed base.
  float halfW = 0.62 - 0.14 * clamp((0.22 - q.y) / 0.76, 0.0, 1.0);
  float bx = q.x / 0.47;
  float bottom = -0.52 - 0.05 * (1.0 - min(bx * bx, 1.0));
  float body = max(max(x - halfW, q.y - 0.20), bottom - q.y);
  // Rim ellipse seen from above: outer band and the open mouth inside it.
  vec2 rc = q - vec2(0.0, 0.22);
  float eOut = (length(rc / vec2(0.63, 0.185)) - 1.0) * 0.185;
  float eIn = (length(rc / vec2(0.55, 0.125)) - 1.0) * 0.125;
  float dBasket = min(body, eOut);
  float lip = max(eOut, -eIn);

  // Lit timber: warm on the upper left, shaded to the right and toward the foot.
  float light = clamp(0.56 - 0.52 * q.x / 0.62, 0.0, 1.0);
  float depth = 1.0 - 0.24 * clamp((0.22 - q.y) / 0.76, 0.0, 1.0);
  vec3 wood = mix(c1, c0, clamp(0.14 + 0.86 * light, 0.0, 1.0) * depth);
  float grain = 0.5 + 0.5 * sin(q.x * 34.0 + sin(q.y * 8.0) * 1.8);
  wood *= 0.90 + 0.16 * grain;
  // Curved seams between the staves, converging toward the sides.
  float u = clamp(q.x / max(halfW, 0.05), -1.0, 1.0);
  float th = asin(u);
  float st = (th + 1.5708) / 3.1416 * 8.0;
  float seam = abs(fract(st + 0.5) - 0.5) * 0.3927 * halfW * sqrt(max(1.0 - u * u, 0.04));
  float groove = fillw(seam - 0.017, 0.05);
  wood = mix(wood, c1, 0.78 * groove);
  wood = mix(wood, c0, 0.34 * fillw(seam - 0.038, 0.05) * (1.0 - groove));
  vec3 col = wood;

  // Two twisted rope hoops bowing down across the front of the basket.
  float yA = 0.055 - 0.075 * (1.0 - min((q.x / 0.60) * (q.x / 0.60), 1.0));
  float yB = -0.33 - 0.055 * (1.0 - min((q.x / 0.55) * (q.x / 0.55), 1.0));
  float onBody = fillw(body, 0.12);
  float bandA = fillw(abs(q.y - yA) - 0.060, 0.08) * onBody;
  float bandB = fillw(abs(q.y - yB) - 0.056, 0.08) * onBody;
  float ropeA = 0.5 + 0.5 * sin(q.x * 44.0 + (q.y - yA) * 66.0);
  float ropeB = 0.5 + 0.5 * sin(q.x * 44.0 + (q.y - yB) * 66.0);
  vec3 hoopA = mix(c2, c1, 0.18);
  hoopA = mix(hoopA, c1, 0.30 * ropeA);
  hoopA = mix(hoopA, c0, 0.62 * fillw(abs(q.y - (yA + 0.032)) - 0.015, 0.04));
  vec3 hoopB = mix(c2, c1, 0.18);
  hoopB = mix(hoopB, c1, 0.30 * ropeB);
  hoopB = mix(hoopB, c0, 0.62 * fillw(abs(q.y - (yB + 0.030)) - 0.015, 0.04));
  col = mix(col, hoopA, bandA);
  col = mix(col, hoopB, bandB);
  // Soft shadow tucked under each hoop.
  float shA = fillw(abs(q.y - (yA - 0.080)) - 0.014, 0.05) * onBody;
  float shB = fillw(abs(q.y - (yB - 0.076)) - 0.014, 0.05) * onBody;
  col = mix(col, c1, 0.38 * max(shA, shB));

  // Dark open mouth behind the grain bed.
  col = mix(col, c1 * 0.42, fillw(-eIn, 0.04));
  // Folded rim lip: shaded underside and a bright glint along the top edge.
  vec3 lipCol = mix(c2, c1, 0.22 - 0.16 * smoothstep(-0.08, 0.10, rc.y));
  float glint = smoothstep(0.04, 0.09, rc.y) * (1.0 - smoothstep(0.10, 0.16, rc.y));
  lipCol = mix(lipCol, c0, 0.75 * glint);
  col = mix(col, lipCol, fillw(lip, 0.06));
  return vec4(inked(col, dBasket), fillw(dBasket, 0.09));
}`,
});

/** The grain mass: a mound inside the mouth and above the rim, shaved down to a level top behind a moving cut line. */
export const grainBed = defineShape({
  name: 'grain-scraper-bed',
  about: 'A speckled mass of kernels heaped above a basket rim, flattened behind a moving cut line.',
  params: { heap: 0.6, level: 0.19, cut: 0, grain: 7.3 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  float w = 0.56;
  float xn = clamp(q.x / w, -1.0, 1.0);
  float dome = sqrt(max(1.0 - xn * xn, 0.0));
  // Lower arc of the inner mouth: the grain sits behind the front rim band, from here up to its surface.
  float front = 0.22 - 0.125 * sqrt(max(1.0 - (q.x / 0.55) * (q.x / 0.55), 0.0));
  // Moving cut line, matching the scraper's travel.
  float xs = mix(-1.27, 1.27, p_cut);
  float ahead = smoothstep(xs - 0.05, xs + 0.05, q.x);
  float heapH = 0.70 * p_heap;
  float pile = heapH * dome * ahead;
  // A small bulge of kernels shoved ahead of the blade.
  float dr = (q.x - xs - 0.16) / 0.16;
  pile += heapH * 0.25 * ahead * exp(-dr * dr) * dome;
  float surf = p_level + pile;
  float dGrain = max(max(front - q.y, q.y - surf), abs(q.x) - 0.57);

  // Bed of kernels: one seeded kernel in each cell, so it reads as granular matter in every theme.
  vec2 guv = q * p_grain;
  vec2 cell = floor(guv);
  vec2 f = fract(guv) - 0.5;
  vec2 wrapped = mod(cell, 32.0) + vec2(PLAY * 19.0, 7.0);
  float id = hash21(wrapped);
  float id2 = hash21(wrapped + 4.1);
  vec2 off = (vec2(id, id2) - 0.5) * 0.32;
  float rad = 0.31 + 0.14 * hash21(wrapped + 8.7);
  float kd = length((f - off) * vec2(1.0, 1.12)) - rad;
  vec3 seed = mix(c0, c2, 0.35 + 0.65 * hash21(wrapped + 2.3));
  seed = mix(seed, c1, step(0.80, id2) * 0.50);
  vec3 bed = c1 * 0.78;
  vec3 col = mix(bed, seed, fillw(kd, 0.20));

  // Shade the mass: darker down in the bowl, brighter across the crown, cooler toward the right.
  float depth = clamp((q.y - 0.10) / 0.42, 0.0, 1.0);
  col *= 0.76 + 0.34 * depth;
  col *= 0.86 + 0.22 * smoothstep(-0.6, 0.45, q.x);
  // Freshly levelled top catches a pale sheen behind the blade.
  float flatTop = 1.0 - ahead;
  col = mix(col, c2, 0.16 * flatTop * smoothstep(surf - 0.07, surf - 0.01, q.y));
  // Slight pressure shadow under the blade.
  float cutShade = exp(-((q.x - xs) * (q.x - xs)) / 0.012);
  col *= 1.0 - 0.22 * cutShade;
  return vec4(inked(col, dGrain), fillw(dGrain, 0.12));
}`,
});

/** A wide wooden scraper board with a metal levelling lip and a D-handle on top. */
export const grainScraper = defineShape({
  name: 'grain-scraper-board',
  about: 'A wide wooden scraper board with a bright metal lip along its bottom edge and a D-handle.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  // Shared margin so the board, handle and lip corners never touch the quad edge.
  vec2 q = uv * 1.1;
  // Rounded board.
  vec2 bc = q - vec2(0.0, -0.14);
  vec2 bd = abs(bc) - vec2(0.85, 0.51);
  float dBoard = length(max(bd, 0.0)) + min(max(bd.x, bd.y), 0.0) - 0.07;
  // D-handle: two uprights and a grip bar across the top.
  vec2 pc = vec2(abs(q.x) - 0.32, q.y - 0.64);
  vec2 pd = abs(pc) - vec2(0.062, 0.18);
  float dPost = length(max(pd, 0.0)) + min(max(pd.x, pd.y), 0.0) - 0.04;
  vec2 gc = q - vec2(0.0, 0.86);
  vec2 gd = abs(gc) - vec2(0.42, 0.088);
  float dGrip = length(max(gd, 0.0)) + min(max(gd.x, gd.y), 0.0) - 0.06;
  float dHandle = min(dPost, dGrip);
  // Metal blade lip along the bottom edge, sticking out past the board on both sides.
  float dLip = max(abs(q.x) - 0.965, abs(q.y + 0.625) - 0.100);
  float dTool = min(min(dBoard, dHandle), dLip);

  // Timber board lit from the upper left with soft lengthwise grain.
  float light = clamp(0.58 - 0.46 * q.x / 0.92, 0.0, 1.0);
  vec3 wood = mix(c1, c0, clamp(0.16 + 0.84 * light, 0.0, 1.0));
  float wg = 0.5 + 0.5 * sin(q.y * 30.0 + sin(q.x * 6.0) * 2.0);
  wood *= 0.90 + 0.15 * wg;
  float joint = fillw(abs(q.y + 0.16) - 0.013, 0.04);
  wood = mix(wood, c1, 0.55 * joint);
  // Bright bevelled top edge and dark inset frame of the board.
  wood = mix(wood, c0, 0.55 * fillw(abs(q.y - 0.415) - 0.017, 0.04));
  float frame = fillw(dBoard + 0.030, 0.05) * (1.0 - fillw(dBoard + 0.072, 0.05));
  wood = mix(wood, c1, 0.28 * frame);
  vec3 col = wood;
  // Bright metal scraping blade along the bottom edge with a glinting cutting edge.
  float band = fillw(dLip, 0.07);
  vec3 metal = mix(c2, c1, 0.16);
  metal = mix(metal, c0, 0.30 * smoothstep(-0.72, -0.55, q.y));
  metal = mix(metal, c0, 0.85 * fillw(abs(q.y + 0.700) - 0.020, 0.04));
  metal = mix(metal, c1, 0.45 * fillw(abs(q.y + 0.548) - 0.012, 0.04));
  col = mix(col, metal, band);
  // Uprights and grip in darker accent timber.
  vec3 grip = mix(c1, c2, 0.82);
  grip = mix(grip, c0, 0.45 * smoothstep(0.78, 0.95, q.y));
  col = mix(col, grip, fillw(dHandle, 0.06));
  // Two round pegs where the handle meets the board.
  float peg = min(length(q - vec2(0.32, 0.46)), length(q - vec2(-0.32, 0.46))) - 0.040;
  col = mix(col, c2, 0.85 * fillw(peg, 0.05));
  col = mix(col, c0, 0.65 * fillw(peg + 0.014, 0.04));
  return vec4(inked(col, dTool), fillw(dTool, 0.07));
}`,
});
