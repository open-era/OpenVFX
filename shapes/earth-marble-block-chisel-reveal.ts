// Custom shape for earth.marble-block-chisel-reveal: sculpted 3D-beveled veined marble blank with a raking-light
// side depth plane, branching mineral veins, and expanding acoustic knock rings that light up the stone grain.
import { defineShape } from '../core/define.ts';

/**
 * 3D-faceted veined marble blank struck at its face, sending concentric harmonic knock rings through the stone.
 * - c0: sunlit front marble face and upper chamfered ledge (primary)
 * - c1: shaded right/bottom block depth plane, chisel bevel shadow and mineral marble veins (secondary)
 * - c2: concentric resonant knock rings, lit crystal vein crests and central impact glow (accent)
 * Clean on flat themes (EDGE < 0.2): crisp 3D architectural stone silhouette, inked facets, zero late 1px dots.
 */
export const marbleSlab = defineShape({
  name: 'marble-slab',
  about: 'Faceted 3D veined marble block carrying outward-rippling acoustic knock rings and illuminated mineral veins.',
  params: {
    progress: 0.0,
    wave: 0.0,
    veins: 2.4,
    rings: 2.0,
    pitch: 1.0,
    aspect: 0.92,
    bloom: 1.0,
    phase: 0.0,
  },
  glsl: `float sdChamferBox(vec2 p, vec2 b, float ch) {
  vec2 q = abs(p) - b;
  float boxD = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
  float diagD = (abs(p.x) + abs(p.y) - (b.x + b.y - ch)) * 0.70710678;
  return max(boxD, diagD);
}

vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float flatMode = 1.0 - step(0.2, EDGE);
  float prog = clamp(p_progress, 0.0, 1.0);
  float waveT = clamp(p_wave, 0.0, 1.0);
  float asp = clamp(p_aspect, 0.65, 1.45);
  float veinFreq = clamp(p_veins, 1.0, 5.0);
  float ringCount = clamp(floor(p_rings + 0.5), 1.0, 3.0);
  float pitch = clamp(p_pitch, 0.55, 1.8);

  // Immediately readable at t = 0 on strike; recedes cleanly by geometry on flat themes and smooth fade on soft.
  float openEnv = mix(0.52, 1.0, smoothstep(0.0, 0.07, prog));
  float closeEnv = 1.0 - smoothstep(0.76, 0.96, prog);
  float flatShrink = 1.0 - smoothstep(0.76, 0.93, prog) * flatMode;
  float scaleEnv = mix(0.88, 1.0, smoothstep(0.0, 0.07, prog)) * flatShrink;
  float softEnv = openEnv * closeEnv;

  // Front carved marble face shifted slightly upper-left, backed by a chiseled depth extrusion to lower-right
  // so the block unmistakably reads as a heavy 3D quarried stone blank rather than a flat square.
  vec2 halfSize = vec2(0.54 * sqrt(asp), 0.54 / sqrt(asp)) * max(scaleEnv, 0.001);
  vec2 depthOff = vec2(0.095, -0.095) * max(scaleEnv, 0.001);
  vec2 frontUv = uv - vec2(-0.045, 0.045) * max(scaleEnv, 0.001);
  vec2 backUv = frontUv - depthOff;

  float chamfer = 0.075 * min(halfSize.x, halfSize.y);
  float dFront = sdChamferBox(frontUv, halfSize, chamfer);
  float dBack = sdChamferBox(backUv, halfSize, chamfer);

  // Diagonal side-join bridge so the extruded 3D stone block has continuous crisp outer corners.
  vec2 midUv = frontUv - depthOff * 0.5;
  float dMid = sdChamferBox(midUv, halfSize, chamfer);
  float dBlock = min(min(dFront, dBack), dMid);

  float slabAlive = mix(softEnv, step(4.5 * px, min(halfSize.x, halfSize.y)) * step(prog, 0.925), flatMode);
  float blockCov = fillw(dBlock, 0.036) * slabAlive;
  float frontCov = fillw(dFront, 0.032) * slabAlive;
  float sideFace = clamp(blockCov - frontCov, 0.0, 1.0);

  // Inner carved relief face separated from the outer chiseled bevel frame on the front face.
  float bevelW = 0.08 * min(halfSize.x, halfSize.y);
  float dInner = dFront + bevelW;
  float inFace = (1.0 - smoothstep(-0.022, 0.022, dInner)) * frontCov;
  float onBevel = clamp(frontCov - inFace, 0.0, 1.0);

  // Raking studio light from upper-left across bevel facets and carved planes.
  vec2 lightDir = normalize(vec2(-0.74, 0.67));
  float raking = clamp(dot(normalize(frontUv + vec2(1e-4)), lightDir) * 0.5 + 0.5, 0.0, 1.0);
  float bevelShade = mix(0.22, 0.94, smoothstep(0.2, 0.8, raking));

  // Natural flowing diagonal marble veins warped smoothly by low-frequency trigonometric folds.
  float ph = p_phase * 6.28318;
  vec2 vp = frontUv * veinFreq * 2.55;
  float warp1 = sin(vp.y * 1.45 + ph) * 0.7 + cos(vp.x * 1.2 - ph * 0.7) * 0.5;
  float warp2 = sin((vp.x - vp.y) * 1.85 + warp1 * 1.85 + ph * 0.5);
  float primaryVein = 1.0 - smoothstep(0.04, 0.28, abs(warp2));

  float warp3 = cos((vp.x * 0.85 + vp.y * 1.4) * 1.65 - warp1 * 1.35 + ph * 1.3);
  float fineVein = 1.0 - smoothstep(0.02, 0.16, abs(warp3));

  // Mineral clouding across the lower-right stone grain + chiseled claw-tool grooves near the top-right edge.
  float grainBand = smoothstep(-0.35, 0.5, sin((frontUv.x * 2.1 - frontUv.y * 2.5) * veinFreq * 0.55 + warp1 * 0.9 + ph));
  float clawGrooves = smoothstep(0.52, 0.84, sin((frontUv.x * 20.0 + frontUv.y * 20.0)))
    * smoothstep(0.16, 0.52, frontUv.x + frontUv.y) * inFace * 0.3;
  float veinMask = clamp(primaryVein * 0.9 + fineVein * 0.52, 0.0, 1.0);

  // Concentric acoustic knock rings travelling outward from the knuckle strike on the front face.
  float r = length(frontUv);
  float ang = atan(frontUv.y, frontUv.x);
  float ringBand = 0.0;
  float ringHalo = 0.0;
  float ringWake = 0.0;
  float baseRingW = clamp(0.062 / sqrt(pitch), 0.032, 0.082);

  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    float enabled = step(fi + 0.5, ringCount);
    float delay = fi * 0.25;
    float localT = (waveT - delay) / max(1.0 - delay, 0.35);
    float isOn = enabled * step(0.001, localT) * step(localT, 0.99);
    float t = clamp(localT, 0.0, 1.0);

    float easeT = 1.0 - pow(1.0 - t, 1.7 + 0.35 * pitch);
    float ringR = mix(0.05, 0.78, easeT);
    float rippleMod = 0.015 * ringR * sin(ang * floor(4.0 + pitch * 4.0) + fi * 1.7 + ph) * (1.0 - t * 0.4);
    float dRing = abs(r - (ringR + rippleMod)) - baseRingW * (1.0 - 0.52 * t);

    float env = smoothstep(0.0, 0.06, t) * (1.0 - smoothstep(0.66, 0.96, t));
    float ringCov = fillw(dRing, max(baseRingW * 1.6, 0.04)) * env * isOn * frontCov;
    ringBand = max(ringBand, ringCov);

    // Acoustic wake lighting up the marble veins as each shock ring sweeps over them.
    float wake = exp(-abs(r - ringR) * (4.8 + 1.6 * pitch)) * env * isOn;
    ringWake = max(ringWake, wake);

    ringHalo = max(ringHalo, EDGE * p_bloom * 0.46 * halo(max(dRing, 0.0), 0.11) * env * isOn);
  }

  // Front face colour: pale marble (c0) streaked with mineral veins & shaded bevel (c1).
  float c1Share = clamp(grainBand * 0.32 + veinMask * 0.8 + onBevel * (1.0 - bevelShade) * 0.72 + clawGrooves, 0.0, 0.92);
  vec3 frontCol = mix(c0, c1, c1Share);
  frontCol = mix(frontCol, clamp(c0 * 1.18, vec3(0.0), vec3(1.0)), onBevel * bevelShade * 0.42);

  // Shaded 3D extruded stone side/bottom planes painted richly in c1 with a diagonal raking mineral band.
  float sideSplit = smoothstep(-0.08, 0.08, frontUv.x + frontUv.y);
  vec3 sideCol = mix(c1 * 0.82, mix(c1, c0, 0.28), sideSplit);
  vec3 stoneCol = mix(frontCol, sideCol, sideFace);

  // Illuminated veins along the knock-ring wake + vivid accent knock ring itself (c2).
  float litVeins = clamp(veinMask * ringWake * 1.45 + ringWake * 0.3, 0.0, 1.0) * frontCov;
  vec3 resonantCol = mix(stoneCol, c2, clamp(litVeins * 0.84 + ringBand * 0.94, 0.0, 1.0));

  // Crisp ink border on flat/toon themes around the 3D block silhouette AND the front-to-side corner seam.
  float seamD = min(abs(dBlock), abs(dFront) + 0.015);
  vec3 inkedCol = inked(resonantCol, min(dBlock, seamD) * 1.4);

  // Outer stone rim glow and knock-ring aura (soft themes only, fades cleanly to 0 before quad edge).
  float outerFade = 1.0 - smoothstep(0.84, 0.97, length(uv));
  float slabGlow = EDGE * p_bloom * 0.28 * halo(max(dBlock, 0.0), 0.14) * softEnv * outerFade;
  float totalHalo = max(slabGlow, ringHalo * outerFade * slabAlive);
  float totalCov = max(blockCov, totalHalo);

  vec3 haloRgb = mix(c0, c2, clamp(ringHalo / max(totalHalo, 1e-4), 0.25, 0.9));
  vec3 finalRgb = mix(haloRgb, inkedCol, clamp(blockCov / max(totalCov, 1e-4), 0.0, 1.0));
  return vec4(finalRgb, totalCov);
}`,
});
