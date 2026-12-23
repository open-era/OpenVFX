// Custom WGSL-portable shapes for light.cobble-bob-shadow:
// 1. cobbleBed: staggered rounded cobblestone pavement with dome normals lit dynamically by a bobbing 3D light.
// 2. bobbingLightPool: warm bobbing pool of lamplight that widens as the lamp rises and sharpens as it dips.
// 3. cobbleCastShadow: swinging radial lantern-cage shadow bars and bearer shadow wedge stepping over cobble relief.
import { defineShape } from '../core/define.ts';

/**
 * Staggered rounded cobblestone bed with dynamic raking light from a bobbing 3D lantern (p_lx, p_ly, p_lz).
 * c0 is the lit stone face, c1 the shaded bevel and recessed mortar, c2 the wet crown catchlight.
 */
export const cobbleBed = defineShape({
  name: 'cobble-bed',
  about: 'Staggered rounded cobblestones lit by a moving 3D light, with dome shading, mortar joints and wet crown highlights.',
  thin: '',
  params: {
    radius: 1.75,
    cobble: 0.46,
    lx: 0,
    ly: 0,
    lz: 0.9,
    flick: 0,
    scale: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  if (p_scale < 0.02) return vec4(c0, 0.0);
  vec2 u = uv / max(p_scale, 0.02);
  float rUv = length(u);
  if (rUv > 1.02) return vec4(c0, 0.0);

  vec2 w = u * p_radius;
  float cs = max(p_cobble, 0.16);
  vec2 g = w / cs;

  // Organic curved street-course rows so stones read as hand-laid old-town cobbles.
  float phase = PLAY * 6.2831853;
  float bend = sin(g.x * 0.38 + phase) * 0.18 + cos(g.x * 0.21 - phase) * 0.09;
  vec2 cg = vec2(g.x, g.y + bend);

  float ry = floor(cg.y);
  float ryWrap = mod(ry + 64.0, 128.0);
  float rowH1 = hash21(vec2(ryWrap, 1.37 + floor(PLAY * 31.0)));
  float rowH2 = hash21(vec2(ryWrap, 7.91 + floor(PLAY * 19.0)));
  float wScale = 0.78 + 0.40 * rowH2;
  float gx = cg.x * wScale + mod(ry, 2.0) * 0.5 + (rowH1 - 0.5) * 0.36;

  float rx = floor(gx);
  vec2 id = vec2(mod(rx + 64.0, 128.0), ryWrap);
  float h1 = hash21(id + vec2(0.17, 0.63));
  float h2 = hash21(id + vec2(3.41, 2.19));
  float h3 = hash21(id + vec2(7.83, 5.27));

  vec2 f = vec2(fract(gx) - 0.5, fract(cg.y) - 0.5);
  vec2 cOff = (vec2(h1, h2) - 0.5) * 0.10;
  vec2 lf = f - cOff;

  // Rounded pillowed cobblestone SDF inside its recessed mortar cell.
  vec2 he = vec2(0.35 + 0.05 * h3, 0.34 + 0.05 * h1);
  float cr = 0.15 + 0.035 * h2;
  vec2 q = abs(lf) - (he - cr);
  float sd = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - cr;

  // Irregular street-patch stone-by-stone boundary (slightly wider along lane x, broken by stone noise).
  vec2 stoneCenter = w - vec2(lf.x / wScale, lf.y) * cs;
  vec2 patchCoord = vec2(stoneCenter.x * 0.92, stoneCenter.y * 1.06) / max(p_radius, 0.2);
  float scDist = length(patchCoord);
  float patchLimit = 0.72 + 0.18 * h3 + 0.06 * sin(atan(patchCoord.y, patchCoord.x + 1e-4) * 3.0 + phase);
  float inPatch = step(scDist, patchLimit);
  float bedEdge = 1.0 - smoothstep(0.68, 0.90, length(vec2(u.x * 0.92, u.y * 1.06)));

  // Dynamic 3D raking light from the bobbing lantern position.
  vec3 toLight = vec3(p_lx - w.x, p_ly - w.y, max(p_lz, 0.18));
  float dist = length(toLight);
  vec3 L = toLight / max(dist, 0.04);

  float dome = clamp(-sd / 0.22, 0.0, 1.0);
  vec3 N = normalize(vec3(lf.x * 2.2, lf.y * 2.2, 0.56 + 0.84 * dome));
  float ndl = max(dot(N, L), 0.0);

  // Stronger raking relief when lantern dips low (small p_lz).
  float raking = clamp(1.42 - p_lz * 0.55, 0.28, 1.0);
  float atten = 1.0 / (1.0 + dist * dist * (0.76 / max(0.35, p_radius * 0.48)));
  float lit = clamp(ndl * atten * (1.42 + 0.42 * p_flick), 0.0, 1.0);

  // Deep far-side bevel shadow on each stone away from the lantern.
  float sideDot = dot(lf / max(length(lf), 0.02), L.xy);
  float farShade = (1.0 - smoothstep(-0.32, 0.24, sideDot)) * (1.0 - dome * 0.50) * raking;
  lit = clamp(lit * (1.0 - farShade * 0.68), 0.0, 1.0);

  // Wet crown specular catchlight shifting across stone tops as lantern bobs.
  vec3 H = normalize(vec3(L.x, L.y, L.z + 1.0));
  float spec = pow(max(dot(N, H), 0.0), 10.0) * dome * atten * (1.05 + 0.38 * p_flick);

  // Surface tone from colour roles only (c0 primary, c1 secondary, c2 accent).
  float stoneVar = 0.84 + 0.28 * h1;
  vec3 mortarCol = c1 * (0.48 + 0.16 * atten);
  vec3 shadeStone = mix(c1 * 0.78, c0 * 0.62, 0.20 + 0.28 * dome) * stoneVar;
  vec3 brightStone = mix(c0 * 0.92, c2, 0.42) * stoneVar;

  if (EDGE > 0.2) {
    float aa = max(0.026, 0.044 * (cs / max(p_radius, 0.5)));
    float stoneMask = (1.0 - smoothstep(-aa, aa, sd)) * inPatch;
    vec3 stoneCol = mix(shadeStone, brightStone, smoothstep(0.08, 0.72, lit));
    stoneCol = mix(stoneCol, c2, clamp(spec * 1.35 + smoothstep(0.62, 0.96, lit) * 0.34, 0.0, 0.95));
    float crevice = (1.0 - smoothstep(0.0, 0.09, sd)) * (1.0 - stoneMask);
    vec3 bedCol = mortarCol * (1.0 - crevice * 0.36);
    vec3 col = mix(bedCol, stoneCol, stoneMask);
    float a = clamp(max(stoneMask * 0.96, bedEdge * 0.66), 0.0, 1.0);
    return vec4(col, a * (1.0 - smoothstep(0.90, 1.0, rUv)));
  }

  // Flat themes (toon / pixel): crisp solid cel-shaded individual cobbles bound by solid recessed mortar (zero pinholes!).
  float stoneFlat = step(sd, 0.0) * inPatch;
  float bedPatch = step(length(vec2(u.x * 0.92, u.y * 1.06)), 0.74 + 0.06 * sin(atan(u.y, u.x + 1e-4) * 3.0 + phase));
  float mortarBase = max(step(sd, 0.14) * inPatch, bedPatch);
  float bandMid = step(0.28, lit);
  float bandBright = step(0.50, lit);
  float bandSpec = step(0.36, spec + lit * 0.28) * step(0.12, dome);
  vec3 flatStone = mix(shadeStone, c0 * stoneVar, bandMid);
  flatStone = mix(flatStone, brightStone, bandBright);
  flatStone = mix(flatStone, c2, bandSpec * 0.92);
  vec3 flatCol = mix(mortarCol, flatStone, stoneFlat);
  float flatA = max(stoneFlat, mortarBase);
  float inkDist = mix(length(vec2(u.x * 0.92, u.y * 1.06)) - 0.78, sd * 0.28, stoneFlat);
  return vec4(inked(flatCol, inkDist), flatA);
}`,
});

/**
 * Warm bobbing pool of lamplight projected on the ground around (p_lx, p_ly).
 * In soft themes it paints a glowing radial wash; in flat themes it paints open crisp highlight arcs
 * and a compact bright lantern spot so individual cobblestones stay clearly readable underneath!
 * c0 is primary light, c1 is core hotspot, c2 is accent rim.
 */
export const bobbingLightPool = defineShape({
  name: 'bobbing-light-pool',
  about: 'A bobbing pool of warm lamplight on the ground that breathes in radius and intensity with lantern height.',
  thin: '',
  params: {
    radius: 1.75,
    lx: 0,
    ly: 0,
    lz: 0.9,
    flick: 0,
    scale: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  if (p_scale < 0.02) return vec4(c0, 0.0);
  vec2 u = uv / max(p_scale, 0.02);
  if (length(u) > 1.0) return vec4(c0, 0.0);

  vec2 w = u * p_radius;
  vec2 d = w - vec2(p_lx, p_ly);
  float r = length(d) / max(p_radius, 0.2);

  // Higher lamp spreads a wider, softer pool; lower lamp tightens a hotter beam.
  float poolR = clamp(0.46 + p_lz * 0.24 + p_flick * 0.07, 0.34, 0.86);
  float rn = r / poolR;

  float ang = atan(d.y, d.x + 1e-5);
  float rimWave = 1.0 + (0.05 + 0.07 * abs(p_flick)) * sin(ang * 3.0 + p_lx * 4.5) * cos(ang * 2.0 - p_ly * 4.5);
  float rnW = rn / rimWave;

  float hotBoost = clamp(1.30 - p_lz * 0.30 + p_flick * 0.32, 0.65, 1.60);
  float outerFade = 1.0 - smoothstep(0.76, 0.98, length(u));

  if (EDGE > 0.2) {
    float body = pow(clamp(1.0 - rnW, 0.0, 1.0), 1.6);
    float coreSpot = exp(-rnW * rnW * 6.2) * hotBoost;
    float haloRing = exp(-pow(abs((rnW - 0.66) * 4.8), 2.0)) * 0.30;
    vec3 col = mix(c2, c0, smoothstep(0.05, 0.55, body));
    col = mix(col, c1, clamp(coreSpot * 0.84, 0.0, 0.95));
    float a = clamp((body * 0.52 + coreSpot * 0.42 + haloRing) * outerFade, 0.0, 0.90);
    return vec4(col, a);
  }

  // Flat themes: compact crisp lantern hotspot + single clean outer beam arc so cobbles stay completely readable.
  float spotD = rnW - (0.19 + 0.04 * clamp(hotBoost - 0.8, 0.0, 0.6));
  float spotFill = fill(spotD) * step(length(u), 0.94);

  // Two clean opposing beam arcs marking the bobbing pool boundary without cluttering the cobbles inside.
  float arcGate = step(-0.08, cos(ang * 2.0 - p_lx * 2.5));
  float rimW = max(0.045, PIXEL * 1.3);
  float rimD = abs(rnW - 0.68) - rimW;
  float rimFill = fill(rimD) * arcGate * step(length(u), 0.94);

  vec3 col = mix(c2, c0, spotFill);
  col = mix(col, c1, fill(rnW - 0.11));
  float a = clamp(max(spotFill, rimFill), 0.0, 1.0);
  float dMin = min(spotD, rimD);
  return vec4(inked(col, dMin), a);
}`,
});

/**
 * Moving cast shadows thrown across the cobbles by the bobbing lantern:
 * - radial lantern-cage mullion bars that swing and sweep around (p_lx, p_ly)
 * - a directional bearer/post shadow wedge opposite the lantern offset that stretches as p_lz drops
 * - cobblestone relief parallax so shadow edges visibly step across individual rounded stones.
 * c0 is secondary (shadow body), c1 is accent (penumbra rim).
 */
export const cobbleCastShadow = defineShape({
  name: 'cobble-cast-shadow',
  about: 'Swinging lantern-cage shadow bars and a lengthening cast shadow wedge that bend over cobblestone relief.',
  thin: '',
  params: {
    radius: 1.75,
    cobble: 0.46,
    lx: 0,
    ly: 0,
    lz: 0.9,
    swing: 0,
    bars: 4,
    reach: 1,
    scale: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  if (p_scale < 0.02) return vec4(c0, 0.0);
  vec2 u = uv / max(p_scale, 0.02);
  float rUv = length(u);
  if (rUv > 0.98) return vec4(c0, 0.0);

  vec2 w = u * p_radius;
  float cs = max(p_cobble, 0.16);

  // Sample cobble heightfield so cast shadows visibly jog across individual stones.
  vec2 g = w / cs;
  float bend = sin(g.x * 0.38 + PLAY * 6.2831853) * 0.18;
  vec2 cg = vec2(g.x, g.y + bend);
  float ry = floor(cg.y);
  float gx = cg.x * 0.94 + mod(ry, 2.0) * 0.5;
  vec2 lf = vec2(fract(gx) - 0.5, fract(cg.y) - 0.5);
  float stoneBump = clamp(1.0 - dot(lf, lf) * 3.6, 0.0, 1.0);

  vec2 rel = w - vec2(p_lx, p_ly);
  float dist = length(rel);
  float rNorm = dist / max(p_radius, 0.2);
  vec2 dir = rel / max(dist, 0.02);

  // Displace shadow edges radially across stone crowns proportional to raking light angle.
  float parallax = clamp(rNorm / max(p_lz, 0.25), 0.0, 1.7) * 0.095 * stoneBump;
  vec2 sRel = rel + dir * parallax * p_radius;
  float sAng = atan(sRel.y, sRel.x + 1e-5);

  // 1. Swinging radial lantern-cage mullion shadow spokes rotating smoothly with p_swing.
  float barN = max(2.0, floor(p_bars + 0.5));
  float sector = 6.2831853 / barN;
  float aRot = sAng - p_swing;
  float aMod = abs(mod(aRot + sector * 0.5, sector) - sector * 0.5);
  float barHalfAng = (0.055 + 0.055 * clamp(p_reach, 0.4, 1.7)) * (0.68 + 0.52 * rNorm);
  float penumbra = (0.032 + 0.052 * rNorm) * clamp(0.55 + p_lz * 0.45, 0.45, 1.25);
  float innerClear = smoothstep(0.14, 0.28, rNorm);
  float outerReach = 1.0 - smoothstep(clamp(0.46 + 0.32 * p_reach, 0.52, 0.90), 0.96, rUv);
  float barOcc = (1.0 - smoothstep(barHalfAng - penumbra, barHalfAng + penumbra, aMod)) * innerClear * outerReach;

  // 2. Main directional cast shadow (walker / lamp-post silhouette) swinging opposite the bobbing lantern!
  float mainAng = atan(-p_ly - 0.32, -p_lx + 1e-4) + p_swing * 0.52;
  float dMain = abs(mod(sAng - mainAng + 3.14159265, 6.2831853) - 3.14159265);
  float shadowLen = clamp((0.54 + 0.40 * p_reach) * (1.38 - p_lz * 0.38), 0.40, 0.94);
  float wedgeHalf = 0.21 + 0.14 * rNorm;
  float mainOcc = (1.0 - smoothstep(wedgeHalf - penumbra * 1.1, wedgeHalf + penumbra * 1.3, dMain))
                * smoothstep(0.10, 0.22, rNorm)
                * (1.0 - smoothstep(shadowLen * 0.72, shadowLen, rNorm));

  float edgeClip = 1.0 - smoothstep(0.84, 0.97, rUv);
  float creviceBoost = 1.0 + (1.0 - stoneBump) * 0.20;

  if (EDGE > 0.2) {
    // Soft themes: add a gentle dark street vignette framing the bobbing pool.
    float poolEdge = clamp(0.54 + p_lz * 0.22, 0.44, 0.80);
    float rimShadow = smoothstep(poolEdge - 0.12, poolEdge + 0.16, rNorm) * (1.0 - smoothstep(0.76, 0.95, rUv)) * 0.55;
    float occ = clamp(max(max(barOcc * 0.92, mainOcc), rimShadow) * creviceBoost, 0.0, 1.0) * edgeClip;
    float penBand = smoothstep(0.08, 0.42, occ) * (1.0 - smoothstep(0.45, 0.84, occ));
    vec3 umbraCol = c0 * 0.30;
    vec3 penCol = mix(c0 * 0.62, c1 * 0.72, 0.44);
    vec3 col = mix(umbraCol, penCol, penBand);
    return vec4(col, occ * 0.82);
  }

  // Flat themes: crisp solid swinging shadow bars + main cast wedge WITHOUT an opaque ring hiding outer cobbles!
  float occFlat = clamp(max(barOcc * 0.92, mainOcc) * creviceBoost, 0.0, 1.0) * step(rUv, 0.92);
  float outerBand = step(0.32, occFlat);
  float innerUmbra = step(0.62, occFlat);
  vec3 flatCol = mix(mix(c0 * 0.82, c1 * 0.92, 0.48), c0 * 0.48, innerUmbra);
  return vec4(flatCol, outerBand);
}`,
});
