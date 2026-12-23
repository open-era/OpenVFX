// Shapes for Focus Mitt Ripple Slap: a padded leather focus mitt whose face dimples inward and
// rebounds on strike, a textured rolling chalk-dust ring that thins out before reaching the rim,
// and a crisp sweet-spot clap strike flash.
// All GLSL is WGSL-portable (no break/continue/while/switch/discard, no loops > 8, guarded math).
import { defineShape } from '../core/define.ts';

/** Padded leather focus mitt with stitched rim piping, wrist cuff, and live concave impact dimple + foam rebound wave. */
export const focusMittPad = defineShape({
  name: 'focus-mitt-pad',
  about:
    'A padded leather focus mitt face-on with wrist cuff and live impact dimple: c0 leather face, c1 stitched outer piping, cuff and concave dimple shadow, c2 specular leather sheen and centre target pip.',
  params: {
    /** Half-height of the mitt pad inside the quad, in uv units. */
    radius: 0.74,
    /** Live concave dimple depth 0..1.85 at the centre sweet spot. */
    dimple: 0,
    /** Expanding foam-rebound flex wave radius in uv units. */
    waveR: 0,
    /** Foam-rebound flex wave amplitude 0..1. */
    waveAmp: 0,
    /** 1 for flat themes, 0 for soft themes. */
    solid: 0,
  },
  thin: '',
  glsl: `
float sdMittOval(vec2 p, float R) {
  // Slightly pear-shaped ergonomic focus mitt: wider padded crown at top, gently tapered toward the wrist.
  float taper = mix(0.84, 1.06, clamp((p.y / max(R, 0.1)) * 0.5 + 0.5, 0.0, 1.0));
  vec2 q = vec2(p.x / (0.82 * taper), p.y / 1.0);
  return (length(q) - R) * 0.82;
}

float sdCuffBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - (b - vec2(r));
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float R = clamp(p_radius, 0.25, 0.86);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  // Pad shifted slightly up so the bottom wrist cuff sits naturally inside the quad with generous margin.
  vec2 padP = uv - vec2(0.0, 0.07);
  float dPad = sdMittOval(padP, R * 0.88);

  // Stitched wrist-pocket cuff extending neatly beneath the padded palm.
  vec2 cuffP = uv - vec2(0.0, -R * 0.84);
  float dCuff = sdCuffBox(cuffP, vec2(R * 0.44, R * 0.24), R * 0.10);

  float dAll = min(dPad, dCuff);
  float body = fillw(dAll, 0.2);

  // Convex padded dome normal across the leather face, pushed inward into a concave dimple on impact!
  vec2 cLocal = padP / max(R * 0.88, 0.1);
  float rFace = length(cLocal);
  float dimp = clamp(p_dimple, 0.0, 1.85);
  float craterR = 0.44;
  float inCrater = exp(-pow(rFace / craterR, 2.0));
  // Radial slope of the dimple crater (points inward toward impact centre, flipping normal lighting!).
  vec2 dirRad = rFace > 1e-4 ? (cLocal / rFace) : vec2(0.0, 0.0);
  float slopeCrater = -2.0 * (rFace / (craterR * craterR)) * inCrater * dimp * 0.58;
  // Subtle outward foam-rebound flex wave rippling across the leather face after impact.
  float wBand = exp(-pow(abs((length(padP) - p_waveR) / max(0.09, 1.8 * px)), 2.0)) * clamp(p_waveAmp, 0.0, 1.0);
  float slopeWave = -sin((length(padP) - p_waveR) * 28.0) * wBand * 0.25;

  // Compute pseudo-3D leather surface normal for rich, unmistakable concave dimple shading!
  vec2 nXY = cLocal * 0.65 + dirRad * (slopeCrater + slopeWave);
  float nZ = sqrt(max(1.0 - min(dot(nXY, nXY), 0.94), 0.06));
  vec3 norm = normalize(vec3(nXY, nZ));
  vec3 lightDir = normalize(vec3(-0.48, 0.62, 0.62));
  vec3 halfDir = normalize(vec3(lightDir.x, lightDir.y, lightDir.z + 1.0));
  float diff = clamp(dot(norm, lightDir), 0.0, 1.0);
  float spec = pow(clamp(dot(norm, halfDir), 0.0, 1.0), 14.0);

  // Subtle matte leather pebble grain texture.
  float grain = 0.94 + 0.06 * vnoise(padP * 24.0);
  vec3 faceCol = mix(c0 * 0.56, mix(c0, c2, 0.24), diff) * grain;
  faceCol = mix(faceCol, c2, spec * 0.42);

  // Deepen the concave impact pocket shadow in c1 + add subtle radial leather compression creases during dimple!
  float ang = atan(cLocal.y, cLocal.x);
  float crease = (0.5 + 0.5 * cos(ang * 10.0 + sin(rFace * 12.0))) * smoothstep(0.12, 0.42, rFace) * (1.0 - smoothstep(0.42, 0.72, rFace));
  faceCol = mix(faceCol, c1 * 0.36, clamp(inCrater * dimp * 0.72 + crease * dimp * 0.28, 0.0, 0.84));
  // Grazing bright catchlight on the bottom-right rim of the concave dimple!
  float rimCatch = clamp(dot(dirRad, vec2(0.55, -0.65)), 0.0, 1.0) * smoothstep(0.16, 0.42, rFace) * (1.0 - smoothstep(0.42, 0.66, rFace));
  faceCol = mix(faceCol, c2, rimCatch * dimp * 0.62);

  // Thick stitched outer leather piping border around the mitt rim in c1; inside (dPad < -pipingW) shows the dimpling c0 leather face!
  float pipingW = max(0.095, 1.35 * px);
  float inFace = fillw(dPad + pipingW, 0.2);
  vec3 pipingCol = mix(c1 * 0.62, mix(c1, c2, 0.28), diff);
  // Delicate dashed stitch line running just inside the piping seam.
  float stitchRing = stroke(dPad + pipingW, max(0.014, 0.7 * PIXEL));
  float stitchDash = step(0.42, fract(ang * 6.0));
  vec3 padCol = mix(pipingCol, faceCol, inFace);
  padCol = mix(padCol, c2, stitchRing * stitchDash * 0.62);

  // Wrist cuff painted in c1 with stitched wrist strap band.
  float padMask = fillw(dPad, 0.18);
  vec3 cuffCol = mix(c1 * 0.54, c1 * 0.92, clamp(0.5 - cuffP.x * 1.1 + cuffP.y * 1.4, 0.0, 1.0));
  float strapBand = fillw(abs(cuffP.y + 0.02) - 0.045, 0.14);
  cuffCol = mix(cuffCol, mix(c0 * 0.85, c2, 0.3), strapBand * 0.72);
  vec3 col = mix(cuffCol, padCol, padMask);

  // Painted sweet-spot centre target pip on the leather palm.
  float dDot = length(padP) - max(0.055, 0.95 * px);
  float dotM = fillw(dDot, 0.14) * padMask;
  col = mix(col, mix(c2, c1, 0.22 * dimp), dotM * 0.82);

  float a = max(body, (1.0 - S) * EDGE * 0.14 * halo(max(dAll, 0.0), 0.075));
  return vec4(inked(col, dAll), a);
}`,
});

/** Textured pale ring of gym dust rolling outward across the focus mitt face and thinning into nothing before the rim. */
export const focusMittDustRing = defineShape({
  name: 'focus-mitt-dust-ring',
  about:
    'A rolling chalk-dust ring skimming across the focus mitt face with subtle billowing texture: c0 dust ring body, c1 bright leading crest, c2 trailing wisps.',
  params: {
    /** Current ring radius in uv units. */
    radius: 0.45,
    /** Current band width in uv units (thins to 0 before reaching the rim). */
    width: 0.12,
    /** Billowing texture phase so dust rolls dynamically as it expands. */
    roll: 0,
    /** 1 for flat themes, 0 for soft themes. */
    solid: 0,
  },
  thin: 'width',
  glsl: `
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float w = p_width;
  if (w <= mix(0.002, 1.15 * px, S)) return vec4(c0, 0.0);

  // Ergonomic oval contour matching the focus mitt face (centred slightly above origin at y = +0.07).
  vec2 p = vec2((uv.x) / 0.86, uv.y - 0.07);
  float r = length(p);
  float ang = atan(p.y, p.x);

  // Organic rolling chalk-puff modulation along the circumference so it reads as fine dust, not a hard wire!
  vec2 nCoord = vec2(cos(ang), sin(ang)) * 3.2 + vec2(p_roll * 1.4, -p_roll * 0.9);
  float puff = vnoise(nCoord) * 0.65 + vnoise(nCoord * 2.3 + 4.1) * 0.35;
  float rMod = p_radius + (puff - 0.5) * w * 0.45;
  float wMod = w * (0.72 + 0.56 * puff);
  float d = abs(r - rMod) - wMod * 0.5;

  // Inner trailing dust edge softens behind the crisp leading crest.
  float crest = smoothstep(-wMod * 0.5, wMod * 0.45, r - rMod);
  vec3 col = mix(mix(c2, c0, 0.65), mix(c0, c1, 0.72), crest);

  float body = S > 0.5 ? stroke(r - rMod, max(wMod * 0.5, 0.75 * PIXEL)) : fillw(d, 0.35);
  float softGlow = (1.0 - S) * EDGE * 0.58 * halo(max(d, 0.0), wMod * 1.35 + 0.03);
  float a = max(body, softGlow);
  float inkD = d * max(1.0, 0.14 / max(wMod * 0.5, 1e-4));
  return vec4(inked(col, inkD), a);
}`,
});

/** Crisp sweet-spot target bullseye & radial clap strike flash centred on the focus mitt impact point. */
export const focusMittStrike = defineShape({
  name: 'focus-mitt-strike',
  about:
    'A painted target bullseye ring and radial clap-slap burst at the focus mitt impact point: c0 bullseye and slap rays, c1 hot strike core.',
  params: {
    /** Bullseye target ring radius in uv units. */
    targetR: 0.24,
    /** Flash burst intensity 0..1 (peaks at impact, fades quickly while leaving the painted bullseye crisp). */
    burst: 1,
    /** Radial slap ray reach in uv units. */
    rayReach: 0.62,
    /** 1 for flat themes, 0 for soft themes. */
    solid: 0,
  },
  thin: '',
  glsl: `
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  vec2 p = uv - vec2(0.0, 0.07);
  float r = length(p);
  float ang = atan(p.y, p.x);

  // Crisp painted focus-mitt target bullseye ring (stays legible on the mitt face).
  float ringW = max(0.046, 1.05 * PIXEL);
  float dRing = abs(r - p_targetR) - ringW * 0.5;
  float ringM = fillw(dRing, 0.16);

  // Radial clap-slap impact spikes bursting out from the sweet spot at impact (0 when burst == 0).
  float b = clamp(p_burst, 0.0, 1.0);
  float sector = 0.78539816; // 8 crisp slap rays
  float aFold = abs(mod(ang + sector * 0.5 + 0.19, sector) - sector * 0.5);
  vec2 q = vec2(cos(aFold), sin(aFold)) * r;
  float innerR = p_targetR * 0.55;
  float outerR = mix(innerR, p_rayReach, b);
  float rayT = clamp((q.x - innerR) / max(outerR - innerR, 1e-4), 0.0, 1.0);
  float rayW = mix(max(0.048, 0.9 * px), 0.005, rayT) * b;
  float dRay = max(max(innerR - q.x, q.x - outerR), abs(q.y) - rayW);
  float rayM = b > 0.04 ? fillw(dRay, 0.18) : 0.0;

  // Hot knuckle-contact core pop inside the bullseye at impact.
  float coreR = p_targetR * 0.78 * b;
  float dCore = r - coreR;
  float coreM = b > 0.04 ? fillw(dCore, 0.22) : 0.0;

  float dAll = min(dRing, b > 0.04 ? min(dRay, dCore) : 10.0);
  float mask = max(ringM, max(rayM, coreM));
  vec3 col = mix(c0, c1, clamp(coreM * 0.85 + rayM * 0.45 + b * 0.35, 0.0, 1.0));
  float haloA = (1.0 - S) * EDGE * (0.20 + 0.50 * b) * halo(max(dAll, 0.0), 0.12);
  float a = max(mask, haloA);
  float inkD = dAll * max(1.0, 0.12 / max(ringW, 1e-4));
  return vec4(inked(col, inkD), a);
}`,
});
