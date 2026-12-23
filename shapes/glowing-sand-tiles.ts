// Shapes for glowing tiles settling into a rippled bed of fine sand.
import { defineShape } from '../core/define.ts';

/**
 * A beveled glowing tile with a carved geometric rune inlay, thick lower slab edge, and a rising crest of sand
 * that buries its lower edge as it settles. c0 is the tile face, c1 the luminous rune inlay and edge glow,
 * c2 the stone bevel and settling sand crest.
 */
export const sandTile = defineShape({
  name: 'sand-tile',
  about: 'A beveled glowing tile with a luminous geometric inlay, slab thickness, and a wavy sand crest burying its lower edge.',
  params: { half: 0.74, round: 0.1, glow: 0.85, bury: 0, variant: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float h = p_half;
  float rr = clamp(p_round, 0.02, h * 0.42);
  float px = max(PIXEL, 0.016);

  // Subtle 3D slab thickness: raised top face shifted slightly up, lower stone rim extends down.
  vec2 faceUv = uv - vec2(0.0, h * 0.07);
  vec2 qFace = abs(faceUv) - vec2(h * 0.96 - rr, h * 0.85 - rr);
  float dFace = length(max(qFace, 0.0)) + min(max(qFace.x, qFace.y), 0.0) - rr;

  vec2 slabUv = uv + vec2(0.0, h * 0.06);
  vec2 qSlab = abs(slabUv) - vec2(h * 0.96 - rr, h * 0.87 - rr);
  float dSlab = length(max(qSlab, 0.0)) + min(max(qSlab.x, qSlab.y), 0.0) - rr;

  float d = min(dFace, dSlab);

  // Deeper stone rim/underside (c2) framing a crisp recessed tile face (c0).
  float onTop = fillw(dFace, 0.24);
  float innerBevel = fillw(dFace + max(h * 0.13, px * 1.25), 0.28);
  vec3 col = mix(c2, mix(c2, c0, 0.42), onTop);
  col = mix(col, c0, innerBevel);

  // Bold luminous inlaid rune frame + glowing central diamond emblem (c1).
  float grooveW = max(h * 0.11, px * 1.35);
  float frameD = abs(dFace + max(h * 0.22, px * 1.8)) - grooveW * 0.62;
  float frameMask = fillw(frameD, 0.22) * innerBevel;

  float diam = (abs(faceUv.x) + abs(faceUv.y) * 1.12) * 0.70711 - h * (0.35 + 0.06 * p_variant);
  float diamFill = fillw(diam, 0.22);
  float runeMask = diamFill * innerBevel;

  float notch = max(abs(faceUv.x) - h * 0.48, abs(faceUv.y) - h * 0.42);
  float crossD = min(abs(faceUv.x), abs(faceUv.y)) - grooveW * 0.52;
  float crossMask = fillw(max(crossD, notch), 0.18) * step(0.48, p_variant) * innerBevel;

  float inlay = clamp(max(frameMask, max(runeMask, crossMask)), 0.0, 1.0);
  float glowBoost = clamp(p_glow, 0.35, 1.3);
  col = mix(col, c1, inlay * clamp(0.82 + 0.18 * glowBoost, 0.0, 1.0));

  // Wavy granular sand crest creeping up from the lower edge as the tile nestles into the sand.
  float seedOff = fract(SEED * 13.7 + p_variant * 3.1) * 8.0;
  float wave = (vnoise(vec2(uv.x * 3.6 + seedOff, 1.7)) - 0.5) * 0.2 + sin(uv.x * 4.8 + seedOff) * 0.05;
  float crestY = mix(-h * 1.14, h * 0.22, clamp(p_bury, 0.0, 1.0)) + wave;
  float sandD = uv.y - crestY;
  float buried = fillw(sandD, 0.22) * smoothstep(0.02, 0.12, p_bury);
  float grit = vnoise(uv * 16.0 + vec2(seedOff, 4.3));
  vec3 sandCol = mix(c2, c0, 0.16 + 0.26 * grit);
  float lip = stroke(sandD, max(0.032, px * 1.05)) * smoothstep(0.04, 0.16, p_bury);
  col = mix(col, sandCol, buried);
  col = mix(col, mix(c0, c1, 0.45), lip * 0.65);

  // Soft outer rim glow in soft themes only; flat themes stay strictly solid and crisp.
  float bodyA = fill(d);
  float haloA = EDGE * 0.42 * glowBoost * (1.0 - buried * 0.72) * halo(max(d, 0.0), 0.22);
  vec3 outCol = bodyA > 0.05 ? inked(col, d) : c1;
  return vec4(outCol, max(bodyA, haloA));
}`,
});

/**
 * A ground-plane rippled sand bed with flowing wind-carved dune ridges that cushions settling tiles and dust.
 * c0 is the main sand body, c1 the sunlit dune ripple crests, c2 the soft glowing reflection where tiles rest.
 */
export const sandCushion = defineShape({
  name: 'sand-cushion',
  about: 'A wide feathered sand bed on the ground with flowing dune ripples and a gentle glowing centre reflection.',
  params: { radius: 0.88, ripples: 0.7, glow: 0.45, drift: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float seedOff = fract(SEED * 19.3) * 10.0;
  float ang = atan(uv.y, uv.x);
  float wobble = 0.06 * sin(ang * 3.0 + seedOff) + 0.04 * cos(ang * 5.0 - seedOff * 0.7);
  float r = length(uv);
  float rad = max(0.001, p_radius * (1.0 + wobble));
  float d = r - rad;

  // Flowing transverse desert dune ripples.
  float warp = (vnoise(uv * 3.4 + vec2(seedOff, 2.1)) - 0.5) * 1.45;
  float wave = sin(uv.y * 13.5 + uv.x * 2.2 + warp - p_drift * 2.1);
  float crest = smoothstep(0.12, 0.78, wave) * clamp(p_ripples, 0.0, 1.2);
  float grain = vnoise(uv * 20.0 + vec2(seedOff * 1.7, 5.1));
  vec3 col = mix(c0, c1, clamp(crest * 0.42 + grain * 0.14, 0.0, 1.0));

  // Warm glow reflection across the centre where glowing tiles settle.
  float pocket = smoothstep(rad * 0.86, 0.0, r) * clamp(p_glow, 0.0, 1.0);
  col = mix(col, c2, pocket * 0.78);

  // Soft themes feather smoothly into the surrounding ground; flat themes stay crisp and solid.
  float softMask = (1.0 - smoothstep(-0.34, 0.06, d));
  float flatMask = fill(d);
  float a = mix(flatMask, softMask, smoothstep(0.15, 0.35, EDGE));
  vec3 outCol = EDGE < 0.2 ? inked(col, d) : col;
  return vec4(outCol, a);
}`,
});
