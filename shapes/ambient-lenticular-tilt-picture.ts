// Shapes for ambient.lenticular-tilt-picture: a moving clear plastic sheet receiving fine parallel pressed
// lenticular lens ridges with glowing cooling rims, and a heated cylindrical steel embossing roller.
import { defineShape } from '../core/define.ts';

/** Clear plastic sheet progressively embossed from left to right with parallel lenticular micro-lens ridges. */
export const lenticularSheet = defineShape({
  name: 'lenticular-sheet',
  about: 'A clear plastic sheet pressed with fine parallel lenticular ridges behind x = pressX: c0 lens ribs, c1 shadowed grooves and unpressed sheet, c2 bright cooling ridge rims.',
  params: {
    /** Roller press front along sheet uv.x (-0.9 before entry .. +0.9 fully pressed). */
    pressX: 0.0,
    /** Number of parallel lenticular ridges across the sheet width. */
    pitch: 12.0,
    /** Thermal glow at the active press nip and brightness of the cooling ridge rims. */
    heat: 1.0,
    /** Optical 3D contrast depth of each pressed lenticular rib. */
    depth: 1.0,
    /** Animated optical tilt shimmer sweep phase across the cooled sheet. */
    shimmer: 0.0,
    /** Overall shrink/settle scale inside quad (0..1) for crisp flat-theme exit. */
    scale: 1.0,
    /** Soft glow strength in soft-edged themes. */
    bloom: 0.52,
  },
  thin: '',
  glsl: `float sdRoundRect(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  float sc = clamp(p_scale, 0.0, 1.0);
  if (sc < 0.01) return vec4(0.0);
  vec2 p = uv / max(sc, 0.01);

  // Horizontal clear plastic sheet rectangle with bevelled corners (kept <= 0.84 inside quad).
  float halfW = 0.8;
  float halfH = 0.5;
  float dSheet = sdRoundRect(p, vec2(halfW, halfH), 0.06);
  float dInner = sdRoundRect(p, vec2(halfW - 0.055, halfH - 0.055), 0.035);

  // Progress behind the sweeping roller: 0 ahead (unpressed flat plastic), 1 behind (embossed ridges).
  float behind = p_pressX - p.x;
  float pressed = smoothstep(-0.04, 0.12, behind);
  // Newly pressed ridges rise and catch a crisp bright rim as they cool behind the hot nip.
  float coolRise = smoothstep(0.02, 0.3, behind);
  float heatNip = exp(-pow(abs(behind / 0.12), 2.0)) * clamp(p_heat, 0.3, 2.0);

  // Fine parallel vertical lenticular micro-lens ridges across the sheet!
  float ridges = max(4.0, floor(p_pitch + 0.5));
  float uSheet = (p.x + halfW) / (2.0 * halfW);
  float phase = uSheet * ridges;
  float cell = fract(phase);
  // Cylindrical lens profile across each ridge: curved bright lens crown + crisp shadowed groove trough.
  float ribProfile = sin(cell * 3.1415926);
  float grooveMask = 1.0 - smoothstep(0.0, 0.28, min(cell, 1.0 - cell));
  // Bright cooling optical rim along each ridge crest, shifting smoothly with p_shimmer (lenticular tilt!).
  float rimPos = 0.5 + 0.16 * sin(p_shimmer * 6.2831853 + p.y * 2.0);
  float rimLine = exp(-pow(abs((cell - rimPos) / 0.16), 2.0));
  float rimSharp = fillw(abs(cell - rimPos) - 0.17, 0.24);
  float rimBright = mix(rimSharp, rimLine, EDGE) * coolRise;

  float depthK = clamp(p_depth, 0.35, 1.9);
  float heatK = clamp(p_heat, 0.35, 1.9);

  // Unpressed clear plastic ahead of roller: glossy translucent c1/c0 tint with diagonal window sheen.
  float diagSheen = exp(-pow(abs((p.x * 0.7 - p.y * 0.8 + 0.15) * 3.2), 2.0));
  vec3 flatPlastic = mix(c1, c0, 0.32 + 0.28 * diagSheen);

  // Pressed lenticular sheet behind roller: deep c1 grooves, sculpted c0 lens crowns, luminous c2 cooling rims!
  vec3 ridgeCol = mix(c1 * (0.7 + 0.18 * (1.0 - depthK * 0.3)), c0, clamp(ribProfile * (0.65 + 0.28 * depthK), 0.0, 1.0));
  ridgeCol = mix(ridgeCol, c1 * 0.62, grooveMask * clamp(0.5 * depthK, 0.18, 0.78));
  // Sweeping tilt-glint band across the cooled ridges.
  float tiltWave = exp(-pow(abs((uSheet - p_shimmer) * 3.4), 2.0));
  float rimAmt = clamp(rimBright * (0.56 + 0.32 * heatK + 0.45 * tiltWave), 0.0, 0.96);
  ridgeCol = mix(ridgeCol, c2, rimAmt);

  vec3 col = mix(flatPlastic, ridgeCol, pressed);
  // Hot thermal contact glow right under the pressing roller nip.
  col = mix(col, c2, clamp(heatNip * 0.58, 0.0, 0.78));
  // Crisp outer rim bevel on the clear plastic sheet frame.
  float frameBand = (1.0 - smoothstep(-0.015, 0.015, dSheet)) * smoothstep(-0.02, 0.02, dInner);
  col = mix(col, mix(c0, c2, 0.55), frameBand * 0.58);

  float bodyA = fill(dSheet * sc);
  float quadFade = 1.0 - smoothstep(0.84, 0.97, length(uv));
  float glowA = EDGE * 0.42 * p_bloom * (0.35 + 0.65 * pressed) * halo(max(dSheet * sc, 0.0), 0.12) * quadFade;
  float a = max(bodyA, glowA);
  vec3 outCol = mix(c2, inked(col, dSheet * sc), clamp(bodyA / max(a, 0.001), 0.0, 1.0));
  return vec4(outCol, a);
}`,
});

/** Heated cylindrical steel embossing roller with machined spindle caps and glowing thermal edge. */
export const heatedRoller = defineShape({
  name: 'heated-roller',
  about: 'A heated cylindrical steel embossing roller oriented vertically: c1 machined steel barrel and spindles, c0 specular steel gleam and c2 glowing thermal contact band.',
  params: {
    /** Rotation scroll phase of the engraved steel die grooves as the roller rolls across the sheet. */
    rollPhase: 0.0,
    /** Thermal heat intensity glowing along the steel barrel. */
    heat: 1.0,
    /** Overall shrink/lift scale inside quad (0..1) for crisp flat-theme entry/exit. */
    scale: 1.0,
    /** Soft glow strength in soft-edged themes. */
    bloom: 0.72,
  },
  thin: '',
  glsl: `float sdBoxR(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  float sc = clamp(p_scale, 0.0, 1.0);
  if (sc < 0.01) return vec4(0.0);
  vec2 p = uv / max(sc, 0.01);

  // Main cylindrical steel roller barrel (vertical cylinder spanning the plastic sheet height).
  float dBarrel = sdBoxR(p, vec2(0.25, 0.58), 0.06);
  // Top and bottom machined end collars & steel axle spindles.
  float dCap = sdBoxR(vec2(p.x, abs(p.y) - 0.63), vec2(0.17, 0.075), 0.02);
  float dAxle = sdBoxR(vec2(p.x, abs(p.y) - 0.73), vec2(0.08, 0.085), 0.02);
  float dEnds = min(dCap, dAxle);
  float dAll = min(dBarrel, dEnds);

  // Cylindrical 3D shading across barrel x (-0.25..+0.25) + scrolling embossed die rings.
  float cylX = clamp(p.x / 0.25, -1.0, 1.0);
  float cylShade = sqrt(max(1.0 - cylX * cylX, 0.06));
  float specBand = exp(-pow(abs((cylX + 0.3) * 3.6), 2.0));
  float rimEdge = smoothstep(0.68, 0.96, abs(cylX));
  float dieGrooves = 0.5 + 0.5 * sin((cylX * 14.0 + p_rollPhase * 6.2831853));
  float heatK = clamp(p_heat, 0.3, 2.0);

  // Bold 3D metallic barrel: c1 steel body, bright c0 chrome specular highlight, hot c2 thermal glow edge.
  vec3 barrelCol = c1 * (0.7 + 0.45 * cylShade);
  barrelCol = mix(barrelCol, c0, clamp(specBand * 0.92 + dieGrooves * 0.22, 0.0, 1.0));
  float heatCore = exp(-pow(abs((cylX - 0.22) * 2.2), 2.0)) * (1.0 - smoothstep(0.06, 0.6, abs(p.y)));
  barrelCol = mix(barrelCol, c2, clamp(heatCore * 0.65 * heatK + rimEdge * 0.45, 0.0, 0.94));

  // End collars & spindles with clear metallic cap contrast.
  vec3 endCol = mix(c1 * 0.8, c0, 0.42 * cylShade);
  float endMask = 1.0 - smoothstep(-0.012, 0.012, dEnds - dBarrel);
  vec3 col = mix(barrelCol, endCol, endMask);

  float bodyA = fill(dAll * sc);
  float quadFade = 1.0 - smoothstep(0.84, 0.97, length(uv));
  float glowA = EDGE * 0.6 * p_bloom * clamp(heatK, 0.4, 1.8) * halo(max(dBarrel * sc, 0.0), 0.16) * quadFade;
  float a = max(bodyA, glowA);
  vec3 outCol = mix(c2, inked(col, dAll * sc), clamp(bodyA / max(a, 0.001), 0.0, 1.0));
  return vec4(outCol, a);
}`,
});
