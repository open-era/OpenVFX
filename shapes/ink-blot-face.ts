// Shapes for the ink blot face: a lumpy ink body splattered down, plus eyes, brows and mouth that grow on it
// and turn from a wide, curious look into an angry scowl. All four share one quad frame (uv -1..1) so they line up.
import { defineShape } from '../core/define.ts';

const SEG = `
float segDist(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}
`;

/** The main ink blot: a union of lobes softened by noise, with a wet gloss and rim ink outline. `flare` pushes spikes out. */
export const inkBlot = defineShape({
  name: 'ink-blot',
  about: 'An organic, lumpy ink blot with a wet gloss highlight and pooled darker ink; flare pushes spikes out around its rim.',
  params: { wobble: 0.55, flare: 0, sheen: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv;
  float ang = atan(p.y, p.x);
  // Union of soft lobes gives a true blot silhouette rather than a plain circle.
  float d0 = length(vec2(p.x * 0.94, p.y * 1.05)) - 0.640;
  float d1 = length(p - vec2(-0.32, 0.29)) - 0.275;
  float d2 = length(p - vec2(0.34, -0.26)) - 0.255;
  float d3 = length(p - vec2(0.29, 0.33)) - 0.215;
  float d4 = length(p - vec2(-0.36, -0.27)) - 0.205;
  float d = min(min(d0, d1), min(min(d2, d3), d4));
  // Organic boundary: 2D noise so the rim has no angular seam.
  float n = fbm(p * 2.6 + vec2(PLAY * 6.1, PLAY * 9.7));
  float nf = vnoise(p * 7.2 + PLAY * 13.3);
  d += p_wobble * (0.105 * (n - 0.5) + 0.042 * (nf - 0.5));
  // Flare: pointed ink splays pushed out around the rim as the blot snarls.
  float spikes = pow(max(0.0, cos(ang * 5.0 + PLAY * 6.2831853)), 5.0);
  float fine = pow(max(0.0, cos(ang * 9.0 - PLAY * 4.7)), 7.0) * 0.45;
  d -= p_flare * (0.085 * spikes + 0.050 * fine);

  // Deep ink shading toward the rim and under the belly, plus pooled darker patches.
  float rim = smoothstep(-0.34, -0.015, d);
  vec3 col = mix(c0, c1, 0.68 * rim * rim);
  float belly = 1.0 - smoothstep(-0.60, 0.05, p.y);
  col = mix(col, c1, 0.50 * belly);
  float pool = smoothstep(0.50, 0.82, fbm(p * 3.7 + vec2(PLAY * 11.0, PLAY * 2.3)));
  col = mix(col, c1, 0.40 * pool);

  // Wet rim: a lighter sheen hugging the upper rim of the ink.
  float rimD = max(max(d, -d - 0.10), 0.02 - p.y);
  col = mix(col, c2, 0.52 * fillw(rimD, 0.30) * clamp(p_sheen, 0.0, 1.0));
  // Wet gloss: a tilted highlight streak and a small bead highlight on the upper-right rim in the accent role.
  vec2 q = p - vec2(0.24, 0.47);
  float cr = cos(0.35), sr = sin(0.35);
  vec2 qr = vec2(q.x * cr - q.y * sr, q.x * sr + q.y * cr);
  float gl = length(vec2(qr.x / 0.110, qr.y / 0.030)) - 1.0;
  float gb = length(vec2((p.x - 0.40) / 0.028, (p.y - 0.44) / 0.042)) - 1.0;
  float sheen = max(fillw(gl, 0.10), fillw(gb, 0.06) * 0.85) * clamp(p_sheen, 0.0, 1.0);
  col = mix(col, c2, clamp(sheen, 0.0, 1.0) * 0.92);

  return vec4(inked(col, d), fill(d));
}`,
});

/** Two eyes on the blot: wide and round when curious, squinting under a slanted lid when angry. */
export const inkEyes = defineShape({
  name: 'ink-eyes',
  about: 'Two bold cartoon eyes with dark pupils and a small catchlight that narrow into an angry slant under a lowering lid.',
  params: { anger: 0, scowl: 1, glint: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float a = clamp(p_anger * p_scowl, 0.0, 1.6);
  float ax = abs(uv.x);
  float x = ax - 0.232;
  float y = uv.y - 0.145;
  float rx = 0.175 * (1.0 - 0.035 * a);
  float ry = 0.132 * max(0.44, 1.0 - 0.34 * a);
  float q = x / rx;
  // The upper lid slants down toward the nose as the anger rises.
  float lidY = 0.135 + 0.045 * (0.5 + 0.5 * q) - 0.112 * a * (0.5 - 0.5 * q);
  float oval = length(vec2(x / rx, y / ry)) - 1.0;
  float dOval = oval * min(rx, ry);
  float dEye = max(dOval, y - lidY);
  float eyeCover = fillw(dEye, 0.24);

  // Iris and pupil: darker shade of the ink, narrowing into a fierce pinpoint.
  float ri = mix(0.070, 0.048, clamp(a, 0.0, 1.2));
  vec2 ip = vec2(x, y - mix(0.0, -0.006, clamp(a, 0.0, 1.0)));
  float dIris = length(ip) - ri;
  float dPupil = max(dIris, dEye);
  float glintR = mix(0.018, 0.012, clamp(a, 0.0, 1.0));
  float dGlint = max(length(ip - vec2(-0.020, 0.020)) - glintR, dEye);

  // Sclera, slightly shaded under the lid for depth.
  vec3 sclera = mix(c0, c0 * 0.78, smoothstep(lidY - 0.05, lidY + 0.01, y));
  vec3 col = mix(sclera, c1 * 0.36, fillw(dPupil, 0.20));
  col = mix(col, c2, fillw(dGlint, 0.10) * clamp(p_glint, 0.0, 1.0));
  return vec4(col, eyeCover);
}`,
});

/** Two heavy ink brows above the eyes: lifted in curiosity, then slammed down into a scowl with a crease between. */
export const inkBrows = defineShape({
  name: 'ink-brows',
  about: 'Two heavy ink brows that arch up in curiosity and slam down into a steep angry V with a little crease between them.',
  params: { anger: 0, scowl: 1 },
  glsl: `${SEG}vec4 shape(vec2 uv) {
  float a = clamp(p_anger * p_scowl, 0.0, 1.6);
  vec2 local = vec2(abs(uv.x), uv.y);
  vec2 inner = vec2(0.105, 0.345 - 0.130 * a);
  vec2 outer = vec2(0.395, 0.325 + 0.022 * a);
  vec2 mid = mix(inner, outer, 0.5) + vec2(0.0, mix(0.050, 0.0, clamp(a, 0.0, 1.0)));
  float r = 0.046 + 0.018 * a;
  float dBrow = min(segDist(local, inner, mid), segDist(local, mid, outer)) - r;

  // Frown crease between the brows, fading in with the scowl.
  float creaseOn = smoothstep(0.15, 0.55, a);
  float dc = min(segDist(local, vec2(0.022, 0.250 + 0.025 * a), vec2(0.052, 0.330)),
                 segDist(local, vec2(0.022, 0.250 + 0.025 * a), vec2(0.010, 0.185)));
  float dCrease = dc - 0.014 * creaseOn + (1.0 - creaseOn) * 0.50;

  float cover = max(fillw(dBrow, 0.20), fillw(dCrease, 0.10));
  // Darker ink tone so the brows read on the lighter blot body.
  return vec4(c0 * 0.33, cover);
}`,
});

/** The mouth: a small curious 'o' that stretches into a wide, downturned scowl with gritted teeth. */
export const inkMouth = defineShape({
  name: 'ink-mouth',
  about: 'A small round mouth that stretches wide and downturned into a snarl, showing a lower tongue and a row of gritted teeth.',
  params: { anger: 0, scowl: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float a = clamp(p_anger * p_scowl, 0.0, 1.6);
  float hw = 0.095 + 0.165 * a;
  float hh = 0.056 + 0.036 * a;
  float ex = uv.x / hw;
  float yc = mix(-0.235, -0.195, clamp(a, 0.0, 1.0)) - 0.128 * a * ex * ex;
  float ey = (uv.y - yc) / hh;
  float oval = length(vec2(ex, ey)) - 1.0;
  float dM = oval * min(hw, hh);

  // Dark mouth cavity, a deeper shade of the ink.
  vec3 col = c0 * 0.30;
  // Lower mouth and tongue in the second role.
  float dTongue = max(dM, (uv.y - yc) + hh * 0.02);
  col = mix(col, c1 * 0.75, fillw(dTongue, 0.16));
  // Clenched teeth across the upper mouth in the accent role, only when the scowl is on.
  float teethOn = smoothstep(0.20, 0.55, a);
  float ty = (uv.y - yc) / hh;
  float dBand = max(dM, max((-0.05 - ty) * hh, (ty - 0.68) * hh));
  float gap = abs(fract(ex * 2.5 + 0.5) - 0.5) / 2.5 * hw;
  float dTeeth = max(dBand, max(0.016 - gap, (abs(ex) - 0.86) * hw));
  float dTeethOn = dTeeth + (1.0 - teethOn) * 0.50;
  col = mix(col, c2, fillw(dTeethOn, 0.16));

  return vec4(col, fillw(dM, 0.28));
}`,
});
