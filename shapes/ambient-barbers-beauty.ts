// Shapes for the clipper fade: the stack of cut bands on the back of a head, and the clipper that cuts them.
//
// Both are pure functions of their inputs and of the quad's uv. Colour only comes in through c0, c1 and c2, the
// layer's roles; nothing here names a colour.
import { defineShape } from '../core/define.ts';

export const fadeLadder = defineShape({
  name: 'fade-ladder',
  about:
    'The back of a head after a fade: horizontal bands of cut hair, dark and long at the crown (top, c0), pale and ' +
    'short at the nape (bottom, c2), c1 between. cut is how high the clipper has got, as a share of the head (0 ' +
    'is nothing cut, 1 the whole head); clear lifts the bottom of the bands away (a y in uv).',
  params: {
    /** Number of bands. Rounded to a whole number, 1 to 12. */
    rows: 6,
    /** Height the cut has reached, as a share of the head from the nape, 0 to 1. At 0 nothing is cut. */
    cut: 0,
    /** Height the bands have been wiped away up to, as a y in uv. At or below -1 nothing is wiped. */
    clear: -1.2,
    /** Width of the nape as a share of the width of the crown, 0.3 to 1. */
    taper: 0.62,
    /** Strength of the hair strands and the seams between bands, 0 for smooth bands. */
    stub: 1,
    /** 0 draws each band in one flat colour, 1 shades the colour smoothly from nape to crown. */
    soften: 0.35,
    /** Strands across the head. */
    strands: 18, depth: 0, grain: 0,
  },
  // Its thickness is not a single width: a flat theme shrinks the whole head as it fades.
  thin: '',
  glsl: `
vec3 ladderTone(float g, vec3 dark, vec3 mid, vec3 pale) {
  return g < 0.5 ? mix(pale, mid, g * 2.0) : mix(mid, dark, (g - 0.5) * 2.0);
}
vec4 shape(vec2 uv) {
  const float TOP = 0.84;
  float rows = clamp(floor(p_rows + 0.5), 1.0, 12.0);
  // The head: a rounded crown tapering smoothly to the nape.
  float yy = clamp((uv.y + TOP) / (2.0 * TOP), 0.0, 1.0);
  float hw = mix(clamp(p_taper, 0.3, 1.0), 1.0, smoothstep(0.0, 0.72, yy)) * 0.8;
  float rr = mix(0.21, 0.44, smoothstep(0.25, 0.75, yy));
  vec2 q = vec2((abs(uv.x) - hw) * 0.92 + rr, abs(uv.y) - TOP + rr);
  float dHead = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - rr;
  // The clipper's front edge follows a gentle cranial arch; the wipe lifts away cleanly before thinning to an ink bar.
  float cut = clamp(p_cut, 0.0, 1.0);
  float arch = -0.1 * uv.x * uv.x * (1.0 - smoothstep(0.82, 1.0, cut));
  float cutY = p_cut <= 0.0005 ? -1.3 : -TOP + 2.0 * TOP * cut + arch;
  float dCut = uv.y - cutY;
  float dWipe = p_clear + 0.06 * uv.x * uv.x - uv.y;
  float d = max(dHead, max(dCut, dWipe));
  float remain = cutY - p_clear;
  if (p_clear > -1.0 && remain < 0.14) {
    d += (1.0 - smoothstep(0.02, 0.14, remain)) * 0.18;
  }
  // Which band this is, counted from the nape, and how far up it.
  float v = clamp(yy, 0.0, 0.9999);
  float r = v * rows;
  float idx = floor(r);
  float fr = r - idx;
  float g = mix(idx / max(rows - 1.0, 1.0), v, clamp(p_soften, 0.0, 1.0));
  vec3 col = ladderTone(g, c0, c1, c2);
  // Seams between the bands, and strands of hair that are coarser the longer the hair.
  float seam = (1.0 - smoothstep(0.0, 0.07, fr)) * step(0.5, idx);
  float cells = max(p_strands, 4.0);
  float strand = hash21(vec2(floor(uv.x * cells + idx * 5.0), idx + 3.0 + p_grain));
  float shade = 0.2 * seam + 0.24 * strand * (0.3 + 0.7 * g);
  col = mix(col, col * 0.55, clamp(shade * p_stub, 0.0, 0.8));
  // A lift of light along the top of each band and along the live cut line.
  col = mix(col, c1, 0.18 * smoothstep(0.82, 1.0, fr) * min(p_stub, 1.0));
  float fresh = (1.0 - smoothstep(0.0, 0.055, abs(dCut))) * step(0.02, cut) * (1.0 - step(0.99, cut));
  col = mix(col, c2, 0.35 * fresh);
  float body = fillw(d, 0.3);
  float aura = EDGE > 0.2 ? halo(max(d, 0.0), 0.09) * 0.22 : 0.0;
  if (p_depth > 0.0) return vec4(col * (1.0 - 0.44*p_depth), body);
  float a = max(body, aura);
  vec3 rgb = mix(c1, inked(col, d), clamp(body * 2.0, 0.0, 1.0));
  return vec4(rgb, a);
}`,
});

export const hairClipper = defineShape({
  name: 'hair-clipper',
  about:
    'A hair clipper pointing up: c0 its body, c1 its steel blade and highlights, c2 the comb of teeth on the blade. ' +
    'The top of the teeth is at y = 0.26 + guard.',
  params: {
    /** Height of the comb on the blade, in uv. */
    guard: 0.18,
    /** Teeth in the comb. Rounded to a whole number. */
    teeth: 7,
    /** Where a streak of light is on the blade, -1 to 1 across it. */
    shine: 0, back: 0,
  },
  glsl: `
float clipBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  float g = clamp(p_guard, 0.04, 0.48);
  float bodyW = mix(0.23, 0.29, smoothstep(-0.76, 0.04, uv.y)) - 0.04*p_back*p_back;
  float dBody = clipBox(uv - vec2(0.0, -0.36), vec2(bodyW, 0.4), 0.11);
  float dBlade = clipBox(uv - vec2(0.0, 0.16), vec2(0.38, 0.1), 0.025);
  float teeth = max(floor(p_teeth + 0.5), 2.0);
  float pitch = 0.76 / teeth;
  float lx = (fract((uv.x + 0.38) / pitch) - 0.5) * pitch;
  float dTooth = max(max(abs(lx) - pitch * 0.35, abs(uv.y - (0.26 + g * 0.5)) - g * 0.5), abs(uv.x) - 0.38);
  float dBig = min(dBody, dBlade);
  float d = min(dBig, dTooth);
  if (p_back > 0.0) return vec4((dBlade < dBody ? c1 : c0) * (0.8 - 0.4*p_back), fillw(dBig,0.25));
  vec3 col = c0;
  // A ridge of light down the body, and a round switch on it.
  col = mix(col, c1, 0.3 * (1.0 - smoothstep(0.0, 0.04, abs(uv.x + 0.13))));
  col = length(uv - vec2(0.0, -0.16)) < 0.06 ? c1 : col;
  // The blade, and over it a streak of light that crosses it.
  float streak = 1.0 - smoothstep(0.0, 0.085, abs(uv.x - p_shine * 0.35));
  col = dBlade < dBody ? mix(c1, c1 * 0.7 + 0.3, streak) : col;
  col = dTooth < dBig ? c2 : col;
  float body = max(fillw(dBig, 0.25), fillw(dTooth, 0.16));
  float aura = EDGE > 0.2 ? halo(max(d, 0.0), 0.08) * 0.18 : 0.0;
  float a = max(body, aura);
  vec3 rgb = mix(c0, inked(col, d), clamp(body * 2.0, 0.0, 1.0));
  return vec4(rgb, a);
}`,
});
