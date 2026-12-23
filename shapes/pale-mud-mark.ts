import { defineShape } from '../core/index.ts';

// Both shapes share the slab outline in the same local frame, so a smear stops cleanly at the stone's top edge.
const slab = `
float slabTop(vec2 p) {
  vec2 a = abs(p * vec2(1.0, 1.05));
  float cut = (a.x + a.y) * 0.80;
  float box = max(max(a.x, a.y), cut) - 0.80;
  float lump = vnoise(p * 1.9 + vec2(PLAY * 9.0, PLAY * 5.0)) - 0.5;
  float chip = vnoise(p * 4.9 + vec2(PLAY * 13.0, PLAY * 3.0)) - 0.5;
  float nook = vnoise(p * 11.0 + vec2(PLAY * 5.0, PLAY * 17.0)) - 0.5;
  return box + 0.14 * lump + 0.07 * chip + 0.03 * nook;
}`;

export const paleRock = defineShape({
  name: 'pale-mud-rock',
  about: 'A weathered stone slab with chipped facets, a worn bevel, pale flecks and hairline fissures.',
  params: { grain: 1 },
  glsl: slab + `
vec4 shape(vec2 uv) {
  vec2 seed = vec2(PLAY * 11.0, PLAY * 7.0);
  float dTop = slabTop(uv);
  float dSide = slabTop(uv + vec2(0.0, 0.08));
  float edge = min(dTop, dSide);
  float lumps = vnoise(uv * 2.7 + seed);
  float bands = vnoise(uv * vec2(4.2, 6.8) + seed * 1.7);
  float fine = vnoise(uv * 21.0 + seed * 2.3);
  float pores = vnoise(uv * 54.0 + seed * 3.1);
  float sun = dot(uv, vec2(-0.58, 0.81));
  float g = p_grain;
  // Chipped facet planes: stepped broad noise blended with fine grain.
  float facet = floor(lumps * 5.0) / 4.0;
  float tone = 0.50 + 0.20 * (facet - 0.5) + 0.16 * (bands - 0.5) + 0.10 * sun;
  tone += g * ((fine - 0.5) * 0.22 + (pores - 0.5) * 0.09);
  vec3 body = mix(c1, c0, clamp(tone, 0.0, 1.0));
  // Pale weathered patches and dark fissures.
  float fleck = smoothstep(0.62, 0.86, vnoise(uv * 6.5 + seed * 4.0)) * smoothstep(0.30, 0.62, lumps);
  body = mix(body, mix(c0 * 1.18, c2, 0.22), 0.45 * fleck);
  float vein = vnoise(vec2(uv.x * 1.6 - uv.y * 0.7, uv.y * 2.3 + uv.x * 0.5) * 1.9 + seed * 2.0);
  float fissure = (1.0 - smoothstep(0.0, 0.034, abs(vein - 0.5))) * smoothstep(0.16, 0.5, bands);
  body *= 1.0 - 0.48 * fissure;
  // Chipped bevel along the top edge, lit from the upper left with the stone's own tones.
  float roll = smoothstep(-0.10, -0.012, dTop);
  float litSide = smoothstep(-0.35, 0.6, uv.y + 0.4 * uv.x);
  body = mix(body, c1 * (0.74 + 0.34 * litSide), roll * 0.80);
  // Front side face below the top edge.
  float sideShade = 0.52 + 0.22 * litSide + g * 0.16 * (fine - 0.5) * 2.0;
  vec3 side = c1 * sideShade;
  side = mix(side, c0 * 0.62, 0.25 * smoothstep(-0.2, 0.4, sun));
  vec3 paint = mix(side, body, fillw(dTop, 0.045));
  return vec4(inked(paint, edge * 1.35), fillw(edge, 0.06));
}`,
});

export const paleMudMark = defineShape({
  name: 'pale-mud-mark',
  about: 'A dragged smear of mud across stone that dries from wet clay to a pale chalky mark with cracks.',
  params: { pass: 0, spread: 1, dry: 0, length: 0.6, breadth: 0.25, bend: 0.1, ridges: 5, angle: 0.16, crackle: 1, grain: 1 },
  glsl: slab + `
vec4 shape(vec2 uv) {
  vec2 seed = vec2(PLAY * 11.0, PLAY * 7.0);
  vec2 p = rot2(p_angle) * uv;
  float len = max(p_length, 0.05);
  float breadth = max(p_breadth, 0.04);
  float t = (p.x + len) / (2.0 * len);
  float span = clamp(t, 0.0, 1.0);
  float arc = p_bend * (1.0 - 4.0 * (t - 0.5) * (t - 0.5));
  arc += 0.06 * (vnoise(vec2(t * 3.0, 0.3) + seed) - 0.5);
  float across = p.y - arc;
  // Irregular dragged smear: a fat pressed end tapering to a thin dragged tail, with a ragged cloth edge.
  float env = clamp(pow(span, 0.30) * pow(1.0 - span, 1.05) / 0.49, 0.0, 1.0);
  float swell = 0.60 + 0.40 * vnoise(vec2(t * 3.3, 2.1) + seed);
  float halfW = breadth * (0.10 + 0.90 * env * swell);
  float ragN = (vnoise(vec2(t * 6.5, 1.7) + seed) - 0.5) * 0.85
    + (vnoise(vec2(t * 17.0, 4.1) + seed * 1.9) - 0.5) * 0.55
    + (vnoise(vec2(t * 41.0, 7.3) + seed * 2.7) - 0.5) * 0.25;
  float bandD = abs(across) - (halfW + breadth * 0.50 * p_grain * ragN);
  float spanCut = max(-t, t - 1.0) * 2.0 * len;
  bandD = max(bandD, spanCut);
  // The mud arrives as a ragged front pushed along the stroke.
  float reach = mix(-0.12, 1.14, p_spread);
  float frontN = 0.10 * (vnoise(vec2(across / breadth * 3.0, 2.3) + seed) - 0.5);
  float frontD = (t - reach + frontN) * 2.0 * len;
  // Stay on the stone's top face; it clips at the chipped rim.
  float d = max(max(bandD, frontD), slabTop(uv) + 0.008);
  float dry = clamp(p_dry, 0.0, 1.6);
  float df = clamp(dry, 0.0, 1.0);
  float gr = vnoise(p * 15.0 + seed * 1.3);
  float gr2 = vnoise(p * 39.0 + seed * 2.7);
  float gr3 = vnoise(p * 5.2 + seed * 3.9);
  float grainN = (gr - 0.5) * 0.5 + (gr2 - 0.5) * 0.35 + (gr3 - 0.5) * 0.4;
  // Furrows combed along the stroke by the dragging cloth.
  float gc = across / breadth * 0.5 * p_ridges;
  gc += 0.50 * (vnoise(vec2(t * 2.4, 0.4) + seed) - 0.5) + 0.75 * p_bend * (t - 0.5);
  float gcell = fract(gc);
  float edgeFrac = abs(across) / max(halfW, 0.001);
  float raised = smoothstep(0.45, 1.0, edgeFrac);
  // Crazing lines that wander across the coat and open as it dries.
  float warpA = 0.60 * (vnoise(p * 3.4 + seed * 1.3) - 0.5) + 0.24 * (vnoise(p * 8.0 + seed * 2.9) - 0.5);
  float warpB = 0.60 * (vnoise(p * 3.0 + seed * 2.2 + 7.3) - 0.5) + 0.24 * (vnoise(p * 7.4 + seed * 1.7) - 0.5);
  float fa = p.x * (2.4 + 1.8 * p_crackle) + p.y * 0.9 + warpA * 4.2;
  float fb = p.y * (2.2 + 1.7 * p_crackle) - p.x * 0.8 + warpB * 4.2;
  float ca = 1.0 - smoothstep(0.0, max(0.045 + 0.025 * p_crackle, fwidth(fa) * 0.75), abs(fract(fa) - 0.5));
  float cb = 1.0 - smoothstep(0.0, max(0.040 + 0.022 * p_crackle, fwidth(fb) * 0.75), abs(fract(fb + 0.37) - 0.5));
  float cr = max(ca, cb * 0.8);
  cr *= smoothstep(0.22, 0.56, vnoise(p * 2.6 + seed * 3.3));
  float crackAmt = cr * smoothstep(0.12, 0.6, dry);
  if (p_pass < 0.5) {
    vec3 wet = mix(c2, c0, 0.36 + 0.22 * grainN + 0.08 * sin(gcell * 6.2831853));
    vec3 chalk = mix(c0, c1, 0.58 + 0.30 * grainN + 0.12 * (gr3 - 0.5));
    chalk = mix(chalk, c1, 0.24 * raised + 0.20 * smoothstep(0.62, 0.95, gr));
    chalk *= 0.92 + 0.16 * gr3;
    chalk *= 1.0 - 0.40 * crackAmt;
    vec3 paint = mix(wet, chalk, df);
    paint *= 1.0 - df * 0.20 * smoothstep(0.72, 0.92, gr2);
    return vec4(inked(paint, d), fillw(d, 0.055));
  }
  if (p_pass < 1.5) {
    float fwG = fwidth(gc);
    float furrow = 1.0 - smoothstep(0.0, max(0.20, fwG * 1.1), abs(gcell - 0.5));
    float crest = 1.0 - smoothstep(0.0, max(0.16, fwG * 0.9), abs(gcell - 0.20));
    float gid = 0.55 + 0.45 * hash21(vec2(floor(gc), floor(PLAY * 37.0) + 1.3));
    float broken = smoothstep(0.34, 0.72, vnoise(vec2(t * 5.0, gcell * 2.1) + seed * 1.7));
    float inside = (1.0 - smoothstep(0.6, 0.95, edgeFrac));
    float line = max(furrow, crest * 0.62) * broken * inside * gid;
    float cov = fillw(d, 0.035) * line * 0.85;
    vec3 paint = mix(c0 * 0.78, c1, crest * (0.50 + 0.35 * df));
    paint = mix(paint, c2, (1.0 - df) * crest * 0.55);
    paint *= 0.92 + 0.16 * grainN;
    return vec4(paint, cov);
  }
  // Dry crack cores, lifted pale crust at the margin and small flakes.
  float dryAmt = smoothstep(0.10, 0.55, dry);
  float crackCore = cr * dryAmt;
  float rimCrust = smoothstep(-0.095, -0.030, bandD) * (0.55 + 0.45 * vnoise(p * 17.0 + seed * 1.9));
  float flake = smoothstep(0.64, 0.88, vnoise(p * 12.0 + seed * 4.1)) * (0.25 + 0.75 * raised);
  float pale = clamp(max(rimCrust * smoothstep(0.14, 0.50, dry), flake * smoothstep(0.10, 0.42, dry)), 0.0, 1.0)
    * (1.0 - 0.65 * crackCore);
  float dark = crackCore * 0.90;
  float cov = fillw(d, 0.030) * clamp(max(pale, dark), 0.0, 1.0);
  float isPale = smoothstep(0.0, 0.10, pale - dark);
  vec3 paint = mix(c0 * 0.52, mix(c2, c1, 0.55 + 0.35 * grainN), isPale);
  return vec4(paint, cov);
}`,
});
