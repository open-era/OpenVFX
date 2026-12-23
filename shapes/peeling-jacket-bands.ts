import { defineShape } from '../core/define.ts';

// Shared jacket silhouette in shape coordinates (uv -1..1, y up): a zip jacket with a V collar,
// puffed sleeve caps, ribbed cuffs and a straight hem. Signed distances are negative inside.
const FABRIC = `
float torsoW(float y) {
  return 0.435 + 0.115 * smoothstep(-0.72, 0.34, y) + 0.02 * smoothstep(0.28, 0.42, y);
}
float torsoD(vec2 p) {
  float ax = abs(p.x);
  float top = 0.505 - 0.30 * max(ax - 0.20, 0.0);
  return max(max(ax - torsoW(p.y), p.y - top), -0.80 - p.y);
}
float sleeveT(vec2 p) {
  return dot(vec2(abs(p.x) - 0.50, p.y - 0.36), vec2(0.4474, -0.8947));
}
float sleeveA(vec2 p) {
  return abs(dot(vec2(abs(p.x) - 0.50, p.y - 0.36), vec2(0.8947, 0.4474)));
}
float sleeveD(vec2 p) {
  float t = sleeveT(p);
  float hw = 0.125 + 0.045 * (1.0 - smoothstep(0.0, 0.72, t));
  return max(sleeveA(p) - hw, max(-t - 0.06, t - 0.76));
}
float collarD(vec2 p) {
  float ax = abs(p.x);
  float outer = ax - (0.19 + 0.06 * max(p.y - 0.46, 0.0));
  float notch = 0.42 * max(p.y - 0.50, 0.0) - ax;
  return max(max(outer, p.y - 0.665), max(0.455 - p.y, notch));
}
float fabricD(vec2 p) {
  return min(min(torsoD(p), sleeveD(p)), collarD(p));
}
`;

// The outer cloth, cut off above the peeling crease: what is left of the jacket shell plus the
// rolled fold that runs along the crease.
export const jacketShell = defineShape({
  name: 'peeling-jacket-shell',
  about: 'The outer cloth shell of a zip jacket, peeled back from the hem with a curled fold.',
  params: { peel: 0, roll: 1 },
  glsl: `${FABRIC}
vec4 shape(vec2 uv) {
  float d = fabricD(uv);
  float yb = p_peel + 0.055 * sin(uv.x * 2.6 + 0.7);
  float shellD = yb - uv.y;
  float roll = 0.018 + 0.092 * p_roll;
  float ax = abs(uv.x);
  float t = sleeveT(uv);
  float across = sleeveA(uv);
  float mSleeve = fillw(sleeveD(uv), 0.06);

  // Outer cloth: secondary ground lightened toward primary over chest and shoulders.
  float fold = 0.5 + 0.5 * cos(uv.x * 11.0 + 1.7 * sin(uv.y * 4.2));
  float lit = 0.78 + 0.11 * smoothstep(-0.6, 0.5, uv.y) + 0.07 * (fold - 0.5);
  vec3 cloth = mix(c0, c1, 0.30 + 0.22 * smoothstep(0.0, 0.42, uv.y) + 0.12 * (fold - 0.5)) * lit;
  // Form shading: darker toward the torso sides and along the underside of each sleeve.
  float torsoEdge = 1.0 - 0.20 * (1.0 - smoothstep(0.0, 0.10, torsoW(uv.y) - ax));
  cloth *= mix(1.0, torsoEdge, fillw(torsoD(uv), 0.07));
  float underArm = dot(vec2(ax - 0.50, uv.y - 0.36), vec2(0.8947, 0.4474));
  cloth *= 1.0 - 0.20 * smoothstep(-0.03, 0.13, -underArm) * mSleeve;

  // Raised collar with accent piping near its rim.
  float mCollar = fillw(collarD(uv), 0.07);
  cloth = mix(cloth, mix(c1, c0, 0.35) * 1.02, mCollar);
  float collarRim = fillw(max(-0.032 - collarD(uv), collarD(uv)), 0.05);
  cloth = mix(cloth, c2, collarRim * 0.82);

  // Ribbed hem.
  float hem = fillw(uv.y + 0.70, 0.04);
  float ribs = 0.82 + 0.18 * cos(uv.x * 92.0);
  cloth = mix(cloth, c0 * (0.62 + 0.30 * ribs), hem);

  // Ribbed cuffs.
  float cuff = fillw(0.655 - t, 0.03) * mSleeve;
  float cuffRibs = 0.80 + 0.20 * cos(across * 88.0);
  cloth = mix(cloth, c0 * (0.66 + 0.28 * cuffRibs), cuff);

  // Armhole and shoulder seams.
  float armSeam = fillw(max(abs(t - 0.035) - 0.011, sleeveD(uv) + 0.005), 0.03);
  cloth = mix(cloth, c0 * 0.55, armSeam * 0.72);
  float shoulderLine = uv.y - (0.505 - 0.30 * max(ax - 0.20, 0.0));
  float shSeam = fillw(max(abs(shoulderLine + 0.042) - 0.010, torsoD(uv) + 0.05), 0.03);
  cloth = mix(cloth, c0 * 0.55, shSeam * 0.72);

  // Front zip with dashed accent teeth.
  float zipD = max(ax - 0.026, max(-0.79 - uv.y, uv.y - 0.46));
  cloth = mix(cloth, c0 * 0.32, fillw(zipD, 0.035));
  float teethD = max(ax - 0.011, max(-0.79 - uv.y, uv.y - 0.46));
  float dash = 0.42 + 0.42 * step(0.5, fract(uv.y * 36.0));
  cloth = mix(cloth, c2 * dash, fillw(teethD, 0.02));

  // Slanted pocket welts on the lower front.
  float weltLine = uv.y + 0.40 - 0.55 * (ax - 0.20);
  float welt = fillw(max(abs(weltLine) - 0.012, max(abs(ax - 0.30) - 0.095, torsoD(uv) + 0.02)), 0.03);
  cloth = mix(cloth, c2 * 0.85, welt * 0.8);

  // Rolled fold: the back of the peeled cloth catching light, with a ridge along its crown.
  float rollD = max(yb - uv.y, uv.y - yb - roll);
  float mRoll = fillw(rollD, 0.045);
  float g = clamp((uv.y - yb) / max(roll, 1e-3), 0.0, 1.0);
  float ridge = sin(g * 3.14159);
  vec3 flap = mix(c1 * 0.48, c1 * 0.96, 0.25 + 0.75 * ridge);
  flap = mix(flap, c2, 0.28 + 0.24 * ridge + 0.22 * (1.0 - g));
  flap *= 0.62 + 0.38 * ridge;
  cloth = mix(cloth, flap, mRoll);
  // Dark crease at the crown of the fold, where the roll meets still-stuck cloth.
  cloth *= 1.0 - 0.34 * (1.0 - smoothstep(0.0, 0.034, abs(uv.y - yb - roll)));
  // Bright rolled lip right above the crease.
  cloth = mix(cloth, c2, 0.48 * (1.0 - smoothstep(0.0, 0.016, abs(uv.y - yb - 0.004))));

  float a = fillw(d, 0.09) * fillw(shellD, 0.045);
  return vec4(inked(cloth, d * 2.0), a);
}`,
});

// The revealed inner jacket with its glowing reflective bands: torso stripes, cuff bands and a
// travelling reflective sheen.
export const jacketBands = defineShape({
  name: 'peeling-jacket-bands',
  about: 'Revealed jacket lining with glowing reflective torso stripes and cuff bands.',
  params: { peel: 0, stripes: 3, band: 0.105, shine: 1, phase: 0 },
  glsl: `${FABRIC}
vec4 shape(vec2 uv) {
  float dF = fabricD(uv);
  float dT = torsoD(uv);
  float dS = sleeveD(uv);
  float dC = collarD(uv);
  float yb = p_peel + 0.055 * sin(uv.x * 2.6 + 0.7);
  float t = sleeveT(uv);
  float across = sleeveA(uv);

  // Lining: accent and primary mixed into a deeper cloth with faint vertical quilting.
  float quilt = 0.5 + 0.5 * cos(uv.x * 21.0 + 0.8 * sin(uv.y * 5.0));
  float depth = 0.40 + 0.11 * smoothstep(-0.7, 0.55, uv.y) + 0.05 * (quilt - 0.5);
  vec3 lining = mix(c2, c1, 0.18) * depth;
  lining = mix(lining, mix(c1, c2, 0.30) * (depth + 0.16), fillw(dC, 0.08));
  float ribs = 0.82 + 0.18 * cos(uv.x * 92.0);
  lining = mix(lining, lining * 1.35 * ribs, fillw(uv.y + 0.70, 0.04));
  float cuffRibs = 0.80 + 0.20 * cos(across * 88.0);
  lining = mix(lining, lining * 1.35 * cuffRibs, fillw(0.655 - t, 0.03) * fillw(dS, 0.06));

  // Reflective band distance: horizontal torso stripes plus one band on each cuff.
  float bandD = 1.0;
  float n = max(1.0, floor(p_stripes + 0.5));
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    float on = step(fi, n - 0.5);
    float yi = -0.06 + (fi - 0.5 * (n - 1.0)) * 0.25;
    bandD = min(bandD, mix(1.0, max(dT + 0.018, abs(uv.y - yi) - p_band), on));
  }
  bandD = min(bandD, max(dS + 0.012, abs(t - 0.60) - p_band * 0.95));

  // Travelling diagonal sheen and fine glass-bead ribbing inside the tape.
  float sw = fract((uv.x * 0.9 + uv.y * 0.45) * 0.85 - p_phase * 2.0 + PLAY * 0.9);
  float glint = pow(1.0 - abs(sw - 0.5) * 2.0, 5.0);
  float bead = 0.78 + 0.22 * sin((uv.x + 0.4 * uv.y) * 54.0 + 2.2 * sin(uv.y * 9.0));
  float rim = smoothstep(-0.030, 0.0, bandD);
  float lit = clamp(0.16 + 0.95 * glint + 0.45 * (bead - 0.78), 0.0, 1.0);
  vec3 bandCol = mix(c1, c0, lit);
  bandCol = mix(bandCol, c2, rim * 0.86);
  bandCol = clamp(bandCol * (0.80 + 0.35 * p_shine * (0.45 + 0.55 * glint)), 0.0, 1.0);

  float bm = fillw(bandD, 0.085);
  float gl = halo(max(bandD, 0.0), 0.11 + 0.05 * p_shine) * min(1.0, EDGE * p_shine * 1.35);
  vec3 col = mix(lining, bandCol, bm);
  col = mix(col, mix(c1, c0, 0.35) * (0.75 + 0.35 * p_shine), gl * (1.0 - bm) * 0.90);

  // Shadow the rolled fold casts on the revealed lining just below the crease.
  float foldShade = (1.0 - smoothstep(0.0, 0.17, yb - uv.y)) * step(uv.y, yb);
  col *= 1.0 - 0.42 * foldShade;
  col = clamp(col, 0.0, 1.0);
  return vec4(inked(col, dF * 2.0), fillw(dF, 0.09));
}`,
});
