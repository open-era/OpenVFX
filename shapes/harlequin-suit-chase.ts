import { defineShape } from '../core/define.ts';

/**
 * Shared 3D geometry of the jester suit: a rounded doublet torso, two tapered sleeves leaning out from the shoulders
 * and a raised collar, all considered as front halves of cylinders wrapped around the body. Every layer draws the same
 * surface projection (arc coordinate around the body, world height) so the cloth, the lit lozenges and the chasing
 * crest stay registered in both the flat and the 3D view.
 */
const GEOMETRY = `
struct Surf {
  float d;      // signed distance to the frontmost surface in uv units (negative inside)
  float arc;    // arc coordinate around the local cylinder, in uv units
  float shade;  // 0..1 diffuse light on the 3D surface
  float part;   // 1 torso, 2 left sleeve, 3 right sleeve, 4 collar
  float trim;   // 0..1 cloth trim: cuffs, hem, collar rim, placket
};

float torsoRx(float y) {
  float chest = smoothstep(0.58, 1.08, y);
  float sh = smoothstep(1.06, 1.42, y);
  float fl = 1.0 - smoothstep(0.10, 0.66, y);
  return 0.375 + 0.065 * fl + 0.085 * chest + 0.115 * sh;
}

float torsoRz(float y) {
  float chest = smoothstep(0.58, 1.08, y);
  float sh = smoothstep(1.06, 1.42, y);
  float fl = 1.0 - smoothstep(0.10, 0.66, y);
  return 0.225 + 0.045 * fl + 0.060 * chest - 0.040 * sh;
}

float torsoTop(float x) {
  return 1.60 - 0.22 * smoothstep(0.14, 0.60, abs(x));
}

float collarRx(float y) { return mix(0.300, 0.235, clamp((y - 1.47) / 0.27, 0.0, 1.0)); }
float collarRz(float y) { return mix(0.215, 0.165, clamp((y - 1.47) / 0.27, 0.0, 1.0)); }

vec3 suitLight() { return normalize(vec3(-0.42, 0.55, 0.72)); }

vec4 sleeve(vec2 p, float side, vec3 lamp) {
  vec2 a0 = vec2(side * 0.455, 1.335);
  vec2 dir = vec2(side * 0.4427, -0.8967);
  vec2 perp = vec2(side * 0.8967, 0.4427);
  vec2 r = p - a0;
  float along = dot(r, dir);
  float across = dot(r, perp);
  float len = 0.800;
  float tc = clamp(along, 0.0, len);
  float t = tc / len;
  float rad = 0.178 - 0.056 * t;
  float d = length(vec2(along - tc, across)) - rad;
  float q = clamp(across / max(rad, 0.001), -1.0, 1.0);
  float arc = asin(q) * rad;
  vec3 n = normalize(vec3(perp.x * q, perp.y * q, sqrt(max(0.0, 1.0 - q * q))));
  float dif = clamp(dot(n, lamp), 0.0, 1.0);
  float trim = smoothstep(0.700, 0.715, along);
  return vec4(d, arc, dif, trim);
}

/** Fades whatever a suit shape draws to nothing near its own quad edge, so the quad never clips it. */
float edgeFade(vec2 uv) {
  return (1.0 - smoothstep(0.945, 0.968, abs(uv.x))) * (1.0 - smoothstep(0.945, 0.968, abs(uv.y)));
}

Surf suitSurf(vec2 p) {
  Surf s;
  vec3 lamp = suitLight();
  float crx = collarRx(p.y);
  float crz = collarRz(p.y);
  float dCollar = max(abs(p.x) - crx, max(1.47 - p.y, p.y - 1.745));
  float tc = clamp(p.x / max(crx, 0.001), -1.0, 1.0);
  float arcC = asin(tc) * 0.245;
  vec3 nC = normalize(vec3(p.x / crx, 0.12, sqrt(max(0.0, 1.0 - tc * tc))));
  float difC = clamp(dot(nC, lamp), 0.0, 1.0);
  float trimC = smoothstep(1.675, 1.700, p.y);

  vec4 sL = sleeve(p, -1.0, lamp);
  vec4 sR = sleeve(p, 1.0, lamp);

  float rx = torsoRx(p.y);
  float rz = torsoRz(p.y);
  float top = torsoTop(p.x);
  float dTorso = max(abs(p.x) - rx, max(0.100 - p.y, p.y - top));
  float tt = clamp(p.x / max(rx, 0.001), -1.0, 1.0);
  float arcT = asin(tt) * 0.372;
  vec3 nT = normalize(vec3(p.x / rx, 0.20, sqrt(max(0.0, 1.0 - tt * tt))));
  float difT = clamp(dot(nT, lamp), 0.0, 1.0);
  float trimT = 1.0 - smoothstep(0.185, 0.205, p.y);
  trimT = max(trimT, 1.0 - smoothstep(0.011, 0.017, abs(p.x)));

  s.d = min(min(dCollar, dTorso), min(sL.x, sR.x));
  s.arc = arcT;
  s.shade = difT;
  s.part = 1.0;
  s.trim = trimT;
  if (dCollar < 0.0) {
    s.arc = arcC; s.shade = difC; s.part = 4.0; s.trim = trimC;
  } else if (sL.x < 0.0) {
    s.arc = sL.y; s.shade = sL.z; s.part = 2.0; s.trim = sL.w;
  } else if (sR.x < 0.0) {
    s.arc = sR.y; s.shade = sR.z; s.part = 3.0; s.trim = sR.w;
  }
  return s;
}
`;

/** The cut cloth of the suit: two-tone dark lozenges, accent piping and raglan trim, shaded as a 3D body. */
export const harlequinCloth = defineShape({
  name: 'harlequin-suit-cloth',
  about: 'A 3D jester doublet with two hanging sleeves and a raised collar, cut into diamond lozenges with accent piping.',
  params: { cells: 4 },
  glsl: `${GEOMETRY}
vec4 shape(vec2 uv) {
  vec2 p = vec2(uv.x, uv.y + 1.0);
  Surf s = suitSurf(p);
  float tile = 1.12 / max(p_cells, 1.0);
  float pp = (s.arc + p.y) / tile;
  float qq = (s.arc - p.y) / tile;
  float ci = floor(pp);
  float cj = floor(qq);
  vec2 f = vec2(pp - ci, qq - cj) - 0.5;
  float dLoz = (0.5 - (abs(f.x) + abs(f.y))) * tile * 0.7071;
  float alt = mod(ci + cj, 2.0);
  float sh = 0.30 + 0.70 * s.shade;
  vec3 toneA = c0 * (0.31 + 0.35 * sh);
  vec3 toneB = c1 * (0.21 + 0.27 * sh);
  vec3 col = mix(toneA, toneB, alt);
  col *= mix(0.91, 1.06, step(0.0, f.x * f.y));
  float edge = 1.0 - smoothstep(0.0, 0.016, abs(dLoz));
  col = mix(col, c2 * (0.46 + 0.36 * sh), edge * 0.78);
  col = mix(col, c2 * (0.52 + 0.40 * sh), s.trim);
  col *= 0.91 + 0.11 * sin(s.arc * 19.0 + p.y * 3.1);
  return vec4(inked(col, s.d), fill(s.d) * edgeFade(uv));
}`,
});

/** The lit diamond lozenges: each one wakes as the diagonal front reaches it and glows hot while the crest passes. */
export const harlequinLights = defineShape({
  name: 'harlequin-suit-lights',
  about: 'Luminous diamond lozenges lighting in sequence up a jester suit, brightest under the passing crest.',
  params: { cells: 4, front: 0, flicker: 0.45, lit: 0.78, crest: 0.55 },
  glsl: `${GEOMETRY}
vec4 shape(vec2 uv) {
  vec2 p = vec2(uv.x, uv.y + 1.0);
  Surf s = suitSurf(p);
  float tile = 1.12 / max(p_cells, 1.0);
  float pp = (s.arc + p.y) / tile;
  float qq = (s.arc - p.y) / tile;
  float ci = floor(pp);
  float cj = floor(qq);
  vec2 f = vec2(pp - ci, qq - cj) - 0.5;
  float dLoz = (0.5 - (abs(f.x) + abs(f.y))) * tile * 0.7071;
  float alt = mod(ci + cj, 2.0);
  float dc = (ci + 0.5) * tile;
  float jig = (hash21(vec2(ci, cj) + PLAY * 13.7) - 0.5) * p_flicker * tile * 1.15;
  float sTile = (p_front - dc - jig) / tile;
  float litM = smoothstep(-0.05, 0.30, sTile);
  float cw = max(p_crest, 0.12);
  float k = sTile / cw;
  float hot = exp(-k * k * 1.4) * smoothstep(-0.5 * cw, 0.03, sTile);
  vec3 base = mix(c0, c1, alt);
  vec3 col = mix(base, c2, clamp(0.22 * litM * p_lit + 0.88 * hot, 0.0, 1.0));
  float bevel = 0.84 + 0.22 * smoothstep(0.0, 0.030, dLoz);
  col *= bevel * mix(0.90, 1.06, step(0.0, f.x * f.y));
  float awake = clamp(litM * 1.10 + hot * 0.35, 0.0, 1.0);
  float alpha = fill(-dLoz) * fill(s.d) * awake * (1.0 - smoothstep(0.35, 0.55, s.trim)) * edgeFade(uv);
  return vec4(col, alpha);
}`,
});

/** The travelling crest: a bright curved band wrapping the body along the lozenge diagonal as the chase climbs. */
export const harlequinCrest = defineShape({
  name: 'harlequin-suit-crest',
  about: 'A bright wrapping wave of light that climbs a jester suit along the diagonal of its diamond lattice.',
  params: { cells: 4, front: 0, crest: 0.55 },
  glsl: `${GEOMETRY}
vec4 shape(vec2 uv) {
  vec2 p = vec2(uv.x, uv.y + 1.0);
  Surf s = suitSurf(p);
  float tile = 1.12 / max(p_cells, 1.0);
  float halfW = max(p_crest, 0.12) * tile * 0.78;
  float line = (s.arc + p.y - p_front) * 0.7071;
  float k = line / halfW;
  float band = exp(-k * k * 1.4);
  float glowBand = exp(-k * k * 0.32);
  float hard = step(EDGE, 0.2);
  float sharp = smoothstep(0.30, 0.46, band);
  vec3 col = mix(c2, c1, smoothstep(0.04, 0.60, band));
  col = mix(col, c0, smoothstep(0.62, 0.96, band));
  float softA = clamp(band * 0.90 + glowBand * 0.17, 0.0, 1.0);
  float a = fill(s.d) * mix(softA, sharp, hard) * edgeFade(uv);
  a *= mix(1.0 - s.trim, 1.0 - smoothstep(0.30, 0.70, s.trim), hard);
  return vec4(col, a);
}`,
});

/** The floor spill: a flat pool of light under the suit, soft in a soft theme and a solid patch in a flat one. */
export const harlequinPool = defineShape({
  name: 'harlequin-suit-pool',
  about: 'A flat pool of light on the floor under a suit, with a soft falloff in soft themes and a solid rim in flat ones.',
  params: { radius: 0.86, bright: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float hard = step(EDGE, 0.2);
  float core = clamp(1.0 - r, 0.0, 1.0);
  float softA = pow(core, 1.8) * (0.30 + 0.50 * p_bright);
  float hardA = fillw(r - p_radius, 0.35);
  float a = mix(softA, hardA, hard);
  vec3 col = mix(c0, c1, smoothstep(0.45, 1.0, core) * (0.35 + 0.40 * p_bright));
  float rim = smoothstep(p_radius - 0.055, p_radius - 0.02, r) * hardA * hard;
  col = mix(col, c2, rim * 0.28);
  return vec4(col, a);
}`,
});
