// Custom shapes for ice.ice-to-steam-pressure-pit: a frost-rimmed pressure pit on Kelmarr with
// sequential widening rime fissures over dark meltwater, and a rising billowing steam vent plume.
import { defineShape } from '../core/define.ts';

/**
 * Perspective oval frost-rimmed pressure pit (`rime-shelf-pit`).
 * Draws a rugged crystalline rime shelf collar (`c0`) encircling a deep shadowed meltwater pit basin (`c1`),
 * crossed by `p_cracks` sharp radial fissures that widen sequentially as `p_phase` (0..1) sweeps around the rim,
 * catching bright sunlit rim glints and pressurized thaw light (`c2`).
 */
export const rimeShelfPit = defineShape({
  name: 'rime-shelf-pit',
  about: 'A frost-rimmed pressure pit with dark meltwater core, widening radial rime fissures and specular lip glints.',
  params: {
    phase: 0,
    cracks: 8,
    glint: 1,
    pressure: 1,
    scale: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float flatMode = step(EDGE, 0.2);
  float s = max(p_scale, 0.001);
  vec2 q = uv / s;

  // Perspective oval pit geometry strictly inside [-0.82, 0.82] x [-0.56, 0.56]
  vec2 pEll = q / vec2(0.80, 0.52);
  float r = length(pEll);
  float ang = atan(pEll.y, pEll.x);

  // Crystalline jagged frost rim outer silhouette
  float rimJagged = 0.032 * sin(ang * 9.0 + 0.5) + 0.020 * cos(ang * 17.0 - 0.8);
  float dOuter = (r - (0.98 + rimJagged)) * 0.52 * s;
  // Inner steep drop-off into the dark meltwater basin
  float innerJagged = 0.024 * sin(ang * 11.0 - 0.4);
  float basinR = 0.56 + 0.04 * sin(p_phase * 6.2831853);
  float dBasin = (r - (basinR + innerJagged)) * 0.52 * s;
  float dShelf = max(dOuter, -dBasin);

  // Radial rime fissures across the frost shelf, widening sequentially as p_phase sweeps around the pit
  float nCracks = max(p_cracks, 4.0);
  float sector = 6.2831853 / nCracks;
  float aNorm = fract((ang + 3.14159265) / 6.2831853);
  float crackIdx = floor(aNorm * nCracks);
  float crackAng = (crackIdx + 0.5) / nCracks;
  // Distance from sweeping thermal warming wave (periodic in [0, 1))
  float waveDist = min(abs(crackAng - p_phase), 1.0 - abs(crackAng - p_phase));
  float warmPulse = exp(-pow(abs(waveDist / 0.22), 2.0));

  // Slight natural zigzag wobble along each radial crack — crisp & unmistakable across all themes
  float zig = 0.042 * sin(r * 22.0 + crackIdx * 2.1);
  float localA = mod(ang + 3.14159265, sector) - 0.5 * sector + zig;
  float crackHalf = (0.018 + (0.022 + 0.020 * p_pressure) * warmPulse) * s;
  float dCrack = max(abs(localA) * max(r, 0.32) * 0.52 * s - crackHalf, max(dOuter + 0.015 * s, -dBasin - 0.025 * s));
  float dCrackLip = max(abs(localA) * max(r, 0.32) * 0.52 * s - (crackHalf + 0.018 * s), max(dOuter + 0.015 * s, -dBasin - 0.025 * s));

  // Pressurized glowing thermal boil rings pulsing inside the dark meltwater core
  float boilWave = sin(r * 18.0 - p_phase * 6.2831853 * 2.0);
  float coreBoil = smoothstep(basinR, 0.08, r) * (0.45 + 0.55 * (0.5 + 0.5 * boilWave)) * clamp(p_pressure * 0.65, 0.25, 1.0);
  // Crisp frost glint lip right along the inner rim edge overlooking the dark water
  float lipGlint = exp(-pow(abs((r - basinR - 0.04) / 0.065), 2.0)) * (0.55 + 0.45 * sin(ang * 4.0 - p_phase * 6.2831853)) * p_glint;

  float vis = step(0.10, p_scale);
  float cOuter = fillw(dOuter, max(0.06 * s, 0.03)) * vis;
  float cShelf = fillw(dShelf, max(0.055 * s, 0.025)) * vis;
  float cBasin = fillw(dBasin, max(0.055 * s, 0.025)) * vis;
  float cCrackLip = fillw(dCrackLip, max(0.045 * s, 0.022)) * vis * cShelf;
  float cCrack = fillw(dCrack, max(0.045 * s, 0.022)) * vis * cShelf;

  float softGlow = (1.0 - flatMode) * EDGE * (0.28 + 0.30 * p_glint) * vis
    * halo(max(min(dCrack, abs(dBasin)), 0.0), 0.11)
    * (1.0 - smoothstep(0.82, 0.96, max(abs(uv.x), abs(uv.y))));

  float cover = max(cOuter, softGlow);

  // Colour: deep meltwater basin (c1) -> crystalline frost shelf (c0) -> crisp fissure rim (c1) & glowing crack core (c2)
  vec3 basinCol = mix(c1, c2, clamp(coreBoil * (0.48 + 0.22 * flatMode), 0.0, 0.74));
  vec3 shelfCol = mix(c0, c2, clamp(lipGlint * 0.68, 0.0, 0.82));
  vec3 col = mix(basinCol, shelfCol, clamp(cShelf, 0.0, 1.0));
  col = mix(col, c1, clamp(cCrackLip * (0.72 + 0.22 * flatMode), 0.0, 0.94));
  vec3 crackCol = mix(c1, c2, clamp(0.55 + 0.45 * warmPulse * p_glint, 0.42, 1.0));
  col = mix(col, crackCol, clamp(cCrack, 0.0, 1.0));
  col = mix(c2, col, clamp(cOuter, 0.0, 1.0));
  col = inked(col, min(dOuter, abs(dBasin)) * 1.25);

  return vec4(col, clamp(cover, 0.0, 1.0));
}`,
});

/**
 * Rising billowing pressurized steam plume (`steam-plume-vent`).
 * Scrolls rising turbulent cloud lobes seamlessly with `p_phase` (0..1) so sustained loops never jump.
 * Colours: c0 = luminous steam body, c1 = shadowed cool steam underside fold, c2 = sunlit pressurized vent core & rim.
 */
export const steamPlumeVent = defineShape({
  name: 'steam-plume-vent',
  about: 'A rising pressurized steam plume with seamless scrolling vapour billows and backlit thermal core.',
  params: {
    phase: 0,
    pressure: 1,
    glint: 1,
    scale: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float flatMode = step(EDGE, 0.2);
  float s = max(p_scale, 0.001);
  // Anchor scaling to the pit throat base (0, -0.70) so the plume collapses straight into the pit on close!
  vec2 q = vec2(uv.x / s, (uv.y + 0.70) / s - 0.70);

  // Vertical coordinate h in [0, 1] from pit vent bottom (-0.70) to billow top (+0.68)
  float h = clamp((q.y + 0.70) / 1.38, 0.0, 1.0);
  // Organic tapering steam column that narrows cleanly to a rounded cloud tip well before q.y = +0.68 (zero flat clip!)
  float topCap = (1.0 - smoothstep(0.56, 0.96, h));
  float baseW = (0.20 + 0.11 * clamp(p_pressure, 0.3, 1.6)) * (0.68 + 0.82 * pow(h, 0.72)) * topCap;
  float sway = 0.08 * sin(h * 6.2831853 - p_phase * 6.2831853) * smoothstep(0.0, 0.3, h);

  // Seamless periodic rising steam puffs (integer multiples of 2*pi in p_phase!)
  float lobe1 = 0.11 * sin(q.y * 8.7266 - p_phase * 6.2831853 * 2.0 + 0.4) * smoothstep(0.0, 0.22, h) * topCap;
  float lobe2 = 0.065 * cos(q.y * 13.090 - p_phase * 6.2831853 * 3.0 - q.x * 5.0) * smoothstep(0.05, 0.35, h) * topCap;
  float halfW = max(baseW + lobe1 + lobe2, 0.0);

  float dX = abs(q.x - sway) - halfW;
  float dY = max(-0.70 - q.y, q.y - 0.68);
  float dPlume = max(dX, dY) * s;

  float vis = step(0.10, p_scale);
  float cPlume = fillw(dPlume, max(0.07 * s, 0.03)) * vis;
  // Inner pressurized thermal core column tapering smoothly into the rising steam plume (zero flat top cut!)
  float coreFade = (1.0 - smoothstep(-0.42, 0.32, q.y)) * smoothstep(-0.72, -0.58, q.y);
  float dCore = (abs(q.x - sway * 0.5) - halfW * 0.44 * coreFade) * s;
  float cCore = fillw(dCore, max(0.06 * s, 0.025)) * vis * cPlume * coreFade;

  // Soft themes fade smoothly toward top; flat themes keep crisp cel steam silhouettes
  float topFade = mix((1.0 - smoothstep(0.18, 1.0, h)) * smoothstep(0.0, 0.14, h), 1.0, flatMode);
  float billowShade = 0.5 + 0.5 * sin(q.y * 13.090 - p_phase * 6.2831853 * 2.0 + q.x * 4.5);

  float softHalo = (1.0 - flatMode) * EDGE * (0.28 + 0.22 * p_pressure) * vis
    * halo(max(dPlume, 0.0), 0.13) * topFade
    * (1.0 - smoothstep(0.80, 0.95, max(abs(uv.x), abs(uv.y))));

  float bodyAlpha = mix(0.62 + 0.24 * clamp(p_pressure * 0.6, 0.2, 1.0), 1.0, flatMode);
  float cover = max(cPlume * bodyAlpha * topFade, softHalo);

  // Colour: cool shadowed steam fold (c1) -> luminous steam body (c0) -> backlit vent core & sunlit edge (c2)
  vec3 steamCol = mix(c1, c0, clamp(0.32 + 0.62 * billowShade, 0.2, 0.95));
  float rimLit = smoothstep(-0.14 * s, 0.0, dPlume) * p_glint;
  steamCol = mix(steamCol, c2, clamp(max(cCore * 0.72, rimLit * 0.58), 0.0, 0.9));
  vec3 col = inked(steamCol, dPlume * 1.3);

  return vec4(col, clamp(cover, 0.0, 1.0));
}`,
});
