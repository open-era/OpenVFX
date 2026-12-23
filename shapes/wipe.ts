// Screen-space wipe shapes for transition.wipe: a straight sweeping cover, a soft-edged coloured band behind the cut,
// and a bright leading line riding the cut. All three share one exact cut position so the edge stays locked to the
// cover, clear the screen completely at prog = 0 (start) and prog = 2 (end), and cover 100% solidly at prog = 1.
import { defineShape } from '../core/define.ts';

/**
 * Signed distance from the sweeping straight cut into the uncovered side, in round screen coordinates (height = 2).
 * prog 0..1 covers the screen along `angle` (0 = left to right); prog 1 is full cover; prog 1..2 carries the same
 * straight edge on in the same direction to uncover. Negative d is inside the cover, positive d is uncovered.
 */
const WIPE_DIST = `float wipeDist(vec2 uv) {
  vec2 dir = vec2(cos(p_angle), sin(p_angle));
  float span = abs(dir.x) * ASPECT + abs(dir.y);
  float s = dot((uv - ANCHOR) * vec2(ASPECT, 1.0), dir);
  float edgeSpan = span + p_margin;
  if (p_prog <= 1.0) {
    float cut = mix(-edgeSpan, edgeSpan, clamp(p_prog, 0.0, 1.0));
    return s - cut;
  }
  float cut = mix(-edgeSpan, edgeSpan, clamp(p_prog - 1.0, 0.0, 1.0));
  return cut - s;
}
`;

/**
 * The sweeping screen cover: opaque behind the cut (d < 0), clear ahead of it (d > 0). In theme colours it draws the
 * dark role (c0) tinted gently toward secondary (c2) by `tint`; when the effect or this part is recoloured
 * (`recol > 0.5`), it draws primary (c1) grading into secondary (c2) along the sweep so both colours of a multi-colour
 * palette read cleanly while a single colour stays unified. Flat themes keep a crisp opaque cut (zero grey feather).
 */
export const wipeCover = defineShape({
  name: 'wipe-cover',
  about:
    'Sweeping straight-edge screen cover for transition.wipe: c0 dark role tinted toward c2 (secondary) by tint, or ' +
    'c1 (primary) grading into c2 (secondary) when recoloured. Animate prog 0->1 to cover, hold at 1, then 1->2 to uncover.',
  params: {
    prog: 0,
    angle: 0,
    soft: 0.14,
    margin: 0.18,
    tint: 0.24,
    recol: 0,
    flat: 0,
    px: 0,
    calm: 0,
  },
  glsl: `${WIPE_DIST}
vec4 shape(vec2 uv) {
  vec2 dir = vec2(cos(p_angle), sin(p_angle));
  float span = max(abs(dir.x) * ASPECT + abs(dir.y), 0.01);
  float along = clamp(dot(uv * vec2(ASPECT, 1.0), dir) / span * 0.5 + 0.5, 0.0, 1.0);
  float hard = step(0.5, p_px);
  float isFlat = max(step(0.5, p_flat), hard);
  // Smooth opaque directional gradient across the cover so multi-colour recolours show both primary and secondary
  // seamlessly without any mid-screen seam (alpha stays 1.0 everywhere inside the cover, zero flat-theme ghosts).
  float toneMix = smoothstep(0.0, 1.0, along);
  vec3 themeC = mix(c0, c2, clamp(p_tint * (0.75 + 0.5 * along), 0.0, 1.0));
  vec3 recolC = mix(c1, c2, toneMix);
  vec3 colour = p_recol > 0.5 ? recolC : themeC;

  if (p_calm > 0.5) {
    return vec4(colour, 1.0);
  }
  if (p_prog <= 0.002 || p_prog >= 1.998) return vec4(colour, 0.0);
  if (p_prog >= 0.998 && p_prog <= 1.002) return vec4(colour, 1.0);
  float d = wipeDist(uv);
  float aa = max(fwidth(d), 0.002);
  float fw = max(p_soft * 0.5, aa);
  float softCov = 1.0 - smoothstep(-fw, fw, d);
  float toonCov = 1.0 - smoothstep(-aa, aa, d);
  float pixCov = step(d, 0.0);
  float flatCov = mix(toonCov, pixCov, hard);
  float cov = mix(softCov, flatCov, isFlat);
  return vec4(colour, clamp(cov, 0.0, 1.0));
}`,
});

/**
 * The soft-edged coloured trailing band riding inside the cover behind the sweeping cut (behind = -d in 0..band):
 * c0 (secondary) wider trailing wash and c1 (accent) luminous front ribbon right behind the leading line. In flat
 * themes it draws two crisp solid opaque graphic stripes (zero soft alpha or checkerboard); in soft themes it feathers
 * smoothly into the cover with subtle per-play luminance shimmer.
 */
export const wipeBand = defineShape({
  name: 'wipe-band',
  about:
    'Soft-edged coloured trailing band behind the wipe edge: c0 (secondary) wider trail and c1 (accent) bright ribbon ' +
    'inside the cover. Solid graphic stripes in flat themes, feathered wash in glowing themes.',
  params: {
    prog: 0,
    angle: 0,
    band: 0.4,
    soft: 0.14,
    margin: 0.18,
    phase: 0,
    flat: 0,
    px: 0,
  },
  glsl: `${WIPE_DIST}
vec4 shape(vec2 uv) {
  if (p_prog <= 0.002 || p_prog >= 1.998) return vec4(c0, 0.0);
  if (p_prog >= 0.998 && p_prog <= 1.002) return vec4(c0, 0.0);
  float d = wipeDist(uv);
  float behind = -d;
  // Smoothly tuck the band width to 0 right as the sweep reaches the hold seam (prog = 1) or ends (0 / 2) so the
  // cover holds completely uniform during hold even with a tight margin.
  float seg = p_prog <= 1.0 ? p_prog : p_prog - 1.0;
  float holdEnv = p_prog <= 1.0 ? (1.0 - smoothstep(0.84, 1.0, seg)) : smoothstep(0.0, 0.16, seg);
  float endEnv = p_prog <= 1.0 ? smoothstep(0.0, 0.06, seg) : (1.0 - smoothstep(0.94, 1.0, seg));
  float bw = max(p_band, 0.04) * holdEnv;
  if (bw < 0.005) return vec4(c0, 0.0);

  vec2 perp = vec2(-sin(p_angle), cos(p_angle));
  float across = dot(uv * vec2(ASPECT, 1.0), perp);
  float shim = 0.92 + 0.08 * sin(across * 3.8 + p_phase * 6.2831853 + p_prog * 3.14159265);

  float hard = step(0.5, p_px);
  float isFlat = max(step(0.5, p_flat), hard);
  float aa = max(fwidth(d), 0.002);

  // Soft themes: lush translucent gradient wash in c0 (secondary) with a bold c1 (accent) leading ribbon.
  float leadFade = smoothstep(-max(p_soft * 0.35, aa), max(p_soft * 0.12, aa), behind);
  float tailFade = 1.0 - smoothstep(bw * 0.18, bw, behind);
  float accentRibbon = smoothstep(-aa, aa * 2.0, behind) * (1.0 - smoothstep(bw * 0.32, bw * 0.72, behind));
  float softA = clamp((leadFade * tailFade * 0.85 + accentRibbon * 0.72) * shim * endEnv, 0.0, 0.96);
  vec3 softC = mix(c0, c1, clamp(accentRibbon * 0.94, 0.0, 1.0));

  // Flat themes (toon / pixel): two crisp solid opaque stripes right behind the cut (zero grey/checkerboard).
  float bwF = bw * 0.96;
  float split = bwF * 0.62;
  float inBandToon = smoothstep(-aa, aa, behind) * (1.0 - smoothstep(bwF - aa, bwF + aa, behind));
  float inBandPix = step(0.0, behind) * step(behind, bwF);
  float flatA = mix(inBandToon, inBandPix, hard) * step(0.015, bwF);
  float inAccent = mix(1.0 - smoothstep(split - aa, split + aa, behind), step(behind, split), hard);
  vec3 flatC = mix(c0, c1, inAccent);

  vec3 col = mix(softC, flatC, isFlat);
  float a = mix(softA, flatA, isFlat);
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});

/**
 * The bright leading line riding right along the straight cut (d == 0). Scales with play scale and edge part size via
 * UNIT. In theme colours (or when the edge part is recoloured on its own), draws c0 (primary) with an incandescent c1
 * (core) centre filament and c2 (accent) forward sheen; when the whole effect is recoloured (so the cover took
 * primary), switches the line body to c2 (accent) + c1 (core) so it stays crisp and distinct over any recoloured cover.
 */
export const wipeEdge = defineShape({
  name: 'wipe-edge',
  about:
    'Bright leading line riding the straight cut of transition.wipe: c0 (primary) beam with c1 (core) filament and c2 ' +
    '(accent) fringe; switches to c2+c1 when the whole effect is recoloured so it never vanishes into the cover.',
  params: {
    prog: 0,
    angle: 0,
    edge: 0.028,
    units: 4.32,
    margin: 0.18,
    phase: 0,
    whole: 0,
    flat: 0,
    px: 0,
  },
  glsl: `${WIPE_DIST}
vec4 shape(vec2 uv) {
  if (p_prog <= 0.002 || p_prog >= 1.998) return vec4(c0, 0.0);
  if (p_prog >= 0.998 && p_prog <= 1.002) return vec4(c0, 0.0);
  float d = wipeDist(uv);
  float ad = abs(d);
  float w = p_edge * (UNIT > 0.0 ? UNIT * p_units : 1.0);
  float hard = step(0.5, p_px);
  float isFlat = max(step(0.5, p_flat), hard);
  float aa = max(fwidth(d), 0.002);

  vec2 perp = vec2(-sin(p_angle), cos(p_angle));
  float across = dot(uv * vec2(ASPECT, 1.0), perp);
  float glint = 0.5 + 0.5 * sin(across * 3.2 + p_phase * 6.2831853 + p_prog * 4.0);

  // Soft themes: crisp bright beam + hot core centre + soft luminous halo.
  float beam = 1.0 - smoothstep(w * 0.45, w + aa, ad);
  float core = 1.0 - smoothstep(w * 0.15, w * 0.55 + aa, ad);
  float glowHalo = EDGE * (0.62 + 0.18 * glint) * halo(max(ad - w * 0.5, 0.0), w * 3.0 + 0.025);
  float softA = clamp(max(beam, glowHalo), 0.0, 1.0);

  // Flat themes (toon / pixel): crisp opaque leading bar with bold core highlight (zero soft halo).
  float wF = max(w, mix(aa * 1.5, PIXEL * 0.9, hard));
  float flatA = mix(1.0 - smoothstep(wF - aa, wF + aa, ad), step(ad, wF), hard);
  float flatCore = mix(1.0 - smoothstep(wF * 0.28 - aa, wF * 0.28 + aa, ad), step(ad, wF * 0.32), hard);

  // Leading-side tint picks up c2 (accent), or full c2 when the whole effect was recoloured so the edge pops over cover.
  float frontSide = mix(smoothstep(-w, w, d), step(0.0, d), isFlat);
  vec3 bodyC = p_whole > 0.5 ? c2 : mix(c0, c2, 0.42 * frontSide);
  vec3 col = mix(bodyC, c1, mix(clamp(0.22 + 0.72 * core * (0.85 + 0.15 * glint), 0.0, 1.0), flatCore * 0.85, isFlat));
  float a = mix(softA, flatA, isFlat);
  float seg = p_prog <= 1.0 ? p_prog : p_prog - 1.0;
  float endGuard = mix(smoothstep(0.002, 0.04, seg) * (1.0 - smoothstep(0.96, 0.998, seg)), 1.0, isFlat);
  return vec4(col, clamp(a * endGuard, 0.0, 1.0));
}`,
});
