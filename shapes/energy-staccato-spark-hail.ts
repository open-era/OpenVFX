// Shapes for energy.staccato-spark-hail:
// - chanterBowl: carved wooden ritual bowl in 3/4 profile with inlaid rune belly band and resonant flashing lip
// - boneWand: tapered carved bone ritual wand with bound handle grip and luminous rune-inlaid tapping tip
import { defineShape } from '../core/define.ts';

export const chanterBowl = defineShape({
  name: 'chanter-bowl',
  about:
    'A carved wooden ritual bowl in three-quarter profile (c0 wood body and foot, c1 rim and lip, c2 inlaid rune band and strike sheen).',
  params: {
    /** Harmonic strike flash intensity along the bowl lip and rune inlay (0..1.5). */
    rimFlash: 0.0,
    /** Overall bowl rim glow multiplier (0.4..1.8). */
    glow: 1.0,
  },
  thin: '',
  glsl: `
float sdBoxB(vec2 p, vec2 b, float r) {
  vec2 d = abs(p) - (b - vec2(r));
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  // Three-quarter view carved wooden bowl (kept comfortably inside uv +-0.72 so soft rim halo never touches quad edge):
  // 1) Rounded wooden belly curving down from rim y = 0.24 to base y = -0.54
  vec2 bellyP = vec2(uv.x, (uv.y - 0.24) * 0.92);
  float dBelly = max(length(bellyP) - 0.70, uv.y - 0.24);

  // 2) Pedestal foot anchoring the bottom of the bowl
  float dFoot = sdBoxB(uv - vec2(0.0, -0.58), vec2(0.32, 0.115), 0.04);

  // 3) Outer foreshortened wooden rim ellipse at y = 0.24
  vec2 rimP = vec2(uv.x / 0.72, (uv.y - 0.24) / 0.195);
  float dRim = (length(rimP) - 1.0) * 0.195;

  // 4) Recessed hollow interior of the bowl opening
  vec2 inP = vec2(uv.x / 0.59, (uv.y - 0.25) / 0.13);
  float dHollow = (length(inP) - 1.0) * 0.13;

  float dBowl = min(min(dBelly, dRim), dFoot);
  float bowlA = fillw(dBowl, 0.09);
  float hollowA = fillw(dHollow, 0.08);
  float rimLipA = fillw(dRim, 0.08) * (1.0 - hollowA * 0.92);

  // Decorative carved ritual band across the bowl belly (y = -0.04 .. -0.22)
  float bandY = abs(uv.y + 0.12) - 0.092;
  float bellyMask = fillw(dBelly, 0.06) * (1.0 - fillw(dRim, 0.05));
  float bandA = (1.0 - smoothstep(-0.015, 0.018, bandY)) * bellyMask;
  // Repeating carved ritual notch glyphs along the band
  float glyphWave = sin(uv.x * 25.0);
  float glyphMask = smoothstep(-0.15, 0.25, glyphWave) * bandA;

  // Turned wood-lathe grain shading in rich c0 (secondary)
  float grain = 0.80 + 0.20 * sin(uv.y * 32.0 + sin(uv.x * 5.0) * 0.8);
  float curveShade = 0.78 + 0.22 * (1.0 - abs(uv.x) * 0.95);
  vec3 woodCol = c0 * (grain * curveShade);

  // Strike pulse concentrates near the right-hand wand knock point (uv = 0.30, 0.24) and ripples along the rim
  float fl = clamp(p_rimFlash, 0.0, 1.5);
  float g = clamp(p_glow, 0.4, 1.8);
  float hitSpot = exp(-pow(length((uv - vec2(0.30, 0.24)) * vec2(1.5, 2.3)) / 0.38, 2.0));

  // Bowl interior: warm resonant c1/c0 cavity that brightens with the knock flash
  vec3 hollowCol = mix(c0 * 0.72, c1 * 0.96, 0.36 + 0.45 * hitSpot * fl);
  // Rim lip in crisp c1 (primary), flaring bright c2 (accent) on strike
  vec3 rimCol = mix(c1 * 0.96, c2 * min(1.35, 1.0 + 0.3 * g), clamp(0.22 + 0.72 * fl * (0.45 + 0.55 * hitSpot), 0.0, 1.0));
  // Carved belly band alternates bright c1 (primary) & c2 (accent) so all three theme roles read clearly
  vec3 inlayCol = mix(c1 * 0.92, c2 * (0.98 + 0.25 * fl), glyphMask * 0.88 + 0.12);

  vec3 bodyCol = mix(woodCol, inlayCol, bandA * 0.92);
  bodyCol = mix(bodyCol, rimCol, rimLipA * 0.95);
  bodyCol = mix(bodyCol, hollowCol, hollowA * 0.95);
  bodyCol = mix(bodyCol, mix(c2, vec3(1.0), 0.35), hitSpot * fl * 0.55 * bowlA);

  float edgeGuard = 1.0 - smoothstep(0.76, 0.97, length(uv));
  float haloA = EDGE * (0.22 + 0.46 * fl) * g * halo(max(dRim, 0.0), 0.14) * edgeGuard;
  float a = clamp(max(bowlA, haloA), 0.0, 1.0);
  if (a <= 0.001) return vec4(0.0);

  vec3 col = mix(c2, inked(bodyCol, dBowl), clamp(bowlA / max(a, 1e-4), 0.0, 1.0));
  return vec4(col, a);
}`,
});

export const boneWand = defineShape({
  name: 'bone-wand',
  about:
    'A carved tapered bone ritual wand oriented along x with striking tip at -x (c0 wrapped grip, c1 carved bone shaft, c2 glowing rune tip).',
  params: {
    /** Luminous strike flash at the wand tip (0..1.5). */
    tipGlow: 0.0,
    /** Overall tip bloom intensity (0.4..1.8). */
    glow: 1.0,
  },
  thin: '',
  glsl: `
vec4 shape(vec2 uv) {
  // Tapered bone shaft from striking tip (x = -0.82) to carved pommel (x = +0.82)
  float t = clamp((uv.x + 0.82) / 1.64, 0.0, 1.0);
  // Pronounced carved bone knuckle ridge near grip transition (t ~ 0.60) and rounded pommel (t ~ 0.94)
  float knuckle = 0.055 * exp(-pow(abs((t - 0.60) / 0.06), 2.0)) + 0.075 * exp(-pow(abs((t - 0.94) / 0.08), 2.0));
  float halfThick = mix(0.16, 0.27, t) + knuckle;

  // Rounded capsule-like distance along tapered shaft
  float dx = max(abs(uv.x) - 0.76, 0.0);
  float dShaft = length(vec2(dx, max(abs(uv.y) - halfThick * 0.52, 0.0))) - halfThick * 0.48;
  float shaftA = fillw(dShaft, 0.09);

  // Cylindrical highlight across y
  float cyl = 0.76 + 0.24 * (1.0 - clamp(abs(uv.y) / max(halfThick, 0.05), 0.0, 1.0));

  // Regions along the wand:
  // - Striking rune tip: t < 0.27 (c2 accent, flashes brightly on knock)
  // - Carved ivory/bone shaft: 0.27 .. 0.64 (c1 primary)
  // - Bound leather/wood grip: t > 0.64 (c0 secondary with cord wrapping grooves)
  float tipMask = 1.0 - smoothstep(0.22, 0.28, t);
  float gripMask = smoothstep(0.61, 0.66, t);
  float cordWrap = 0.80 + 0.20 * sin(uv.x * 38.0);

  float tg = clamp(p_tipGlow, 0.0, 1.5);
  float g = clamp(p_glow, 0.4, 1.8);

  vec3 boneCol = c1 * (0.88 + 0.18 * cyl);
  vec3 gripCol = c0 * (0.80 + 0.22 * cordWrap * cyl);
  vec3 tipCol = mix(c2 * (0.96 + 0.26 * cyl), mix(c2, vec3(1.0), 0.52), clamp(tg * 0.88, 0.0, 1.0));

  vec3 wandCol = mix(boneCol, gripCol, gripMask);
  wandCol = mix(wandCol, tipCol, tipMask);

  // Carved collar ring separating bone shaft and glowing rune tip
  float collar = exp(-pow(abs((t - 0.27) / 0.032), 2.0));
  wandCol = mix(wandCol, c0 * 0.92, collar * 0.72);

  float tipDist = length((uv - vec2(-0.76, 0.0)) * vec2(1.0, 1.2));
  float edgeGuard = 1.0 - smoothstep(0.86, 0.99, max(abs(uv.x), abs(uv.y)));
  float haloA = EDGE * (0.30 + 0.68 * tg) * g * halo(max(tipDist - 0.14, 0.0), 0.26) * edgeGuard;
  float a = clamp(max(shaftA, haloA), 0.0, 1.0);
  if (a <= 0.001) return vec4(0.0);

  vec3 col = mix(c2, inked(wandCol, dShaft), clamp(shaftA / max(a, 1e-4), 0.0, 1.0));
  return vec4(col, a);
}`,
});
