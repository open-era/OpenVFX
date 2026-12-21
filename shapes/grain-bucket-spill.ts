// Shapes for ambient.grain-bucket-spill: a leaning pail with a rolled rim and hoops, and the mounded
// grain crest that heaps above the mouth and slips over the right lip as a drooping tongue.
import { defineShape } from '../core/define.ts';

/** Tapered pail with a rolled lip, two hoops and a riveted rim, drawn around its body centre. */
export const grainPail = defineShape({
  name: 'grain-bucket-pail',
  about: 'A tapered metal pail with a rolled rim, two curved hoops and a highlighted side.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  float x = abs(q.x);
  // Body: wide at the mouth, narrower at the base, bottom edge bowed like a ring seen from above.
  float halfW = 0.86 - 0.16 * clamp((0.38 - q.y) / 1.16, 0.0, 1.0);
  float bx = q.x / 0.70;
  float bottom = -0.80 + 0.16 * bx * bx;
  float body = max(max(x - halfW, q.y - 0.38), bottom - q.y);
  // Rolled rim: outer ellipse and the inner mouth ellipse.
  vec2 rc = q - vec2(0.0, 0.38);
  float eOut = (length(rc / vec2(0.88, 0.235)) - 1.0) * 0.235;
  float eIn = (length(rc / vec2(0.735, 0.165)) - 1.0) * 0.165;
  float dPail = min(body, eOut);
  float lip = max(eOut, -eIn);

  // Body paint: lit from the upper left, shaded toward the right and the foot.
  float shade = clamp(0.5 - 0.5 * q.x / 0.86, 0.0, 1.0);
  float foot = 1.0 - 0.22 * clamp((0.40 - q.y) / 1.2, 0.0, 1.0);
  vec3 metal = mix(c1, c0, clamp(0.18 + 0.82 * shade, 0.0, 1.0) * foot);
  // Stave highlight and a soft accent gleam down the lit side.
  metal = mix(metal, c2, 0.58 * fillw(abs(q.x + 0.36) - 0.07, 0.10));
  metal = mix(metal, c0, 0.32 * fillw(abs(q.x - 0.30) - 0.018, 0.05));
  // Hoops curve up toward the sides like rings on a cylinder.
  float cx = q.x / 0.80;
  float y1 = 0.10 + 0.11 * cx * cx;
  float y2 = -0.46 + 0.09 * cx * cx;
  float hoop = min(abs(q.y - y1), abs(q.y - y2)) - 0.055;
  float hoopIn = min(abs(q.y - y1), abs(q.y - y2)) - 0.030;
  metal = mix(metal, c2, 0.86 * fillw(hoop, 0.10));
  metal = mix(metal, c1, 0.55 * fillw(hoopIn, 0.06));
  // Foot shadow and subtle vertical body seam.
  metal *= 1.0 - 0.34 * (1.0 - smoothstep(-0.82, -0.50, q.y));
  metal = mix(metal, c1, 0.30 * fillw(abs(q.x - 0.02) - 0.012, 0.04));

  // Lip band: folded rim catches light on its upper edge.
  vec3 lipCol = mix(c1, c2, 0.22 + 0.62 * smoothstep(-0.16, 0.16, rc.y));
  // Dark interior of the open mouth, mostly hidden behind the grain crest.
  vec3 col = mix(c1 * 0.30, metal, fillw(-eIn, 0.05));
  col = mix(col, lipCol, fillw(lip, 0.08));
  // A small rivet on each end of the rim.
  float rivet = length((q - vec2(0.74, 0.38)) * vec2(1.0, 1.2)) - 0.045;
  col = mix(col, c1, 0.9 * fillw(rivet, 0.06));
  col = mix(col, c2, 0.7 * fillw(rivet - 0.016, 0.04));
  return vec4(inked(col, dPail), fillw(dPail, 0.16));
}`,
});

/** The heaped grain: a domed mound above the rim, speckled with kernels, and a tongue drooping over the lip. */
export const grainCrest = defineShape({
  name: 'grain-bucket-crest',
  about: 'A rounded heap of kernels above the rim with a granular texture and a tongue sliding over the lip.',
  params: { heap: 0.55, spill: 1, grain: 14 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  // Mound rising from the mouth, clipped to stay above the front lip arc.
  float ry = 0.20 + 0.36 * p_heap;
  vec2 mc = q - vec2(0.06, 0.40);
  float mound = (length(vec2(mc.x / 0.70, mc.y / ry)) - 1.0) * min(0.70, ry);
  float front = 0.38 - 0.165 * sqrt(max(1.0 - (q.x / 0.735) * (q.x / 0.735), 0.0));
  float above = front - q.y;
  float mouth = (length((q - vec2(0.0, 0.38)) / vec2(0.76, 0.19)) - 1.0) * 0.19;
  float dMound = min(mouth, max(mound, above));

  // Tongue of kernels slipping over the right lip and hanging down the side.
  vec2 p0 = vec2(0.40, 0.56);
  vec2 p1 = vec2(0.86, 0.50);
  vec2 tail = vec2(0.78, 0.38 - 0.72 * p_spill);
  vec2 p2 = mix(p0, tail, clamp(p_spill, 0.0, 1.0));
  float tongue = 1.0;
  for (int i = 0; i <= 4; i++) {
    float t = float(i) * 0.25;
    float w = 1.0 - t;
    vec2 c = w * w * p0 + 2.0 * w * t * p1 + t * t * p2;
    float r = mix(0.220, 0.145, t);
    tongue = min(tongue, length(q - c) - r);
  }
  float dGrain = min(dMound, tongue);

  // Scrolling bed of kernels, quantized per cell so it reads as granular matter in every theme.
  vec2 guv = q * vec2(p_grain, p_grain * 1.22) + vec2(-T * 0.55, 0.0);
  vec2 cell = floor(guv);
  vec2 f = fract(guv) - 0.5;
  vec2 wrapped = mod(cell, 48.0) + vec2(PLAY * 17.0, 5.0);
  float id = hash21(wrapped);
  float id2 = hash21(wrapped + 3.7);
  vec2 off = (vec2(id, id2) - 0.5) * 0.52;
  float rad = 0.22 + 0.12 * hash21(wrapped + 9.3);
  float seedD = length(f - off) - rad;
  vec3 bed = mix(c1 * 0.55, c1, 0.45);
  vec3 kernel = mix(c1, c0, 0.28 + 0.72 * hash21(wrapped + 2.1));
  kernel = mix(kernel, c2, step(0.66, id2));
  kernel = mix(kernel, c2, 0.55 * fillw(seedD + 0.09, 0.10));
  vec3 col = mix(bed, kernel, fillw(seedD, 0.20));
  // Shade the heap: brighter on the crown and left, tucked dark under the tongue and along the rim.
  col *= 0.64 + 0.50 * clamp((q.y - 0.30) / 0.55, 0.0, 1.0) - 0.12 * q.x;
  col *= 0.82 + 0.30 * smoothstep(-0.9, 0.3, q.x);
  return vec4(inked(col, dGrain), fillw(dGrain, 0.12));
}`,
});
