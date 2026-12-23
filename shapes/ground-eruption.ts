// Shapes for spawn.rise-from-ground: a bulging cracked earth ring and a settling dust shock ring on the floor.
import { defineShape } from '../core/define.ts';

/**
 * A ring of jagged, irregular earth cracks opening around a bulging floor patch before eruption, then tearing into a
 * fractured crater rim and closing cleanly without alpha ghosts in flat themes.
 * Uses c0 (primary), c1 (secondary), c2 (accent).
 */
export const groundCracks = defineShape({
  name: 'ground-cracks',
  about: 'A bulging ground patch with irregular jagged radial cracks that opens before an upward earth eruption.',
  params: { radius: 0.72, cracks: 7, open: 1, bulge: 0.5, crater: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float isSoft = smoothstep(0.2, 0.35, EDGE);
  float edgeFade = mix(fill(r - 0.96), 1.0 - smoothstep(0.84, 0.98, r), isSoft);
  float openK = clamp(p_open, 0.0, 1.0);
  if (openK <= mix(0.04, 0.005, isSoft)) return vec4(0.0);

  float rad = p_radius * (0.28 + 0.72 * openK);
  float n = max(4.0, floor(p_cracks + 0.5));
  float sector = 6.2831853 / n;
  float sd = floor(SEED * 73.0);

  // Asymmetric polygonal earth-slab rim: straight faceted edges between irregular vertices, never a smooth daisy.
  float idx = floor((ang + 3.14159265) / sector);
  float a0 = mod(idx, n);
  float a1 = mod(idx + 1.0, n);
  float r0 = rad * (0.80 + 0.34 * hash21(vec2(a0, sd)));
  float r1 = rad * (0.80 + 0.34 * hash21(vec2(a1, sd)));
  float f = fract((ang + 3.14159265) / sector);
  float ringR = mix(r0, r1, f);

  // Broken earth rim segments (cracks break up the ring so it looks like heaving ground slabs).
  float segVar = 0.78 + 0.42 * hash21(vec2(a0 + 29.0, sd));
  float ringW = max((0.088 + 0.045 * p_crater) * segVar, PIXEL * 1.2) * openK;
  float dRing = abs(r - ringR) - ringW * 0.5;

  // Irregular jagged radial fissures with per-crack length, kink, start offset and width variation.
  float hA = hash21(vec2(a0 + 13.0, sd));
  float hB = hash21(vec2(a0 + 37.0, sd));
  float hC = hash21(vec2(a0 + 61.0, sd));
  float target = (0.22 + 0.56 * hA) * sector;
  float da = (f * sector - target);
  float kink = abs(fract(r * 3.2 + hC) - 0.5) - 0.25;
  float zig = (0.065 * (hB - 0.5) + 0.14 * kink) * smoothstep(0.08, 0.38, r);
  float distLine = abs(da * max(r, 0.06) + zig);
  float crackStart = rad * (0.04 + 0.16 * hC);
  float crackLen = ringR * (0.94 + 0.34 * hB);
  float taper = 1.0 - 0.58 * clamp((r - crackStart) / max(crackLen - crackStart, 0.1), 0.0, 1.0);
  float lineW = max((0.026 + 0.020 * p_bulge) * taper, PIXEL * 0.78) * openK;
  float dSpoke = max(distLine - lineW, max(crackStart - r, r - crackLen));

  // Inner fractured earth core (soft glow/mound shading in soft themes only; crisp opaque slabs/fissures in flat themes).
  float dDisk = r - ringR * 0.94;
  float dLines = min(dRing, dSpoke);
  float crackMask = fill(dLines) * edgeFade;
  float bulgeFill = isSoft * fill(dDisk) * (0.22 * p_bulge + 0.30 * p_crater) * edgeFade;
  float glowSpoke = isSoft * EDGE * (0.78 * p_bulge + 0.46 * p_crater) * halo(max(dSpoke, 0.0), 0.16) * edgeFade;
  float glowRim = isSoft * EDGE * (0.50 * p_bulge + 0.32 * p_crater) * halo(max(dRing, 0.0), 0.14) * edgeFade;
  float glowA = max(glowSpoke, glowRim);

  float a = max(max(crackMask, glowA), bulgeFill);
  float spokeMix = (1.0 - smoothstep(-0.018, 0.018, dSpoke - dRing));
  vec3 rimBase = mix(c0, c1, 0.34 + 0.24 * p_crater);
  vec3 rimInked = mix(rimBase, inked(rimBase, dRing), smoothstep(0.32, 0.75, openK));
  vec3 spokeCol = mix(c2, c0, 0.12 * (1.0 - p_bulge));
  vec3 crackCol = mix(rimInked, spokeCol, spokeMix);
  vec3 glowCol = mix(c0, c2, clamp(glowSpoke / max(glowA, 0.0001), 0.0, 1.0));
  vec3 pitCol = mix(c1 * 0.6, glowCol, clamp(glowA / max(a, 0.0001), 0.0, 1.0));
  vec3 col = mix(pitCol, crackCol, clamp(crackMask / max(a, 0.0001), 0.0, 1.0));
  return vec4(col, a);
}`,
});

/**
 * A dusty ground ring rolling outward and thinning cleanly as debris settles back to earth.
 * Un-inked so thinning cartoon dust rings never turn into dark black wireframes.
 */
export const eruptDustRing = defineShape({
  name: 'erupt-dust-ring',
  about: 'An expanding, bumpy ring of settling dust rolling across the floor around an earth eruption.',
  params: { radius: 0.6, width: 0.18 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float isSoft = smoothstep(0.2, 0.35, EDGE);
  float edgeFade = mix(fill(r - 0.96), 1.0 - smoothstep(0.84, 0.98, r), isSoft);
  if (p_width <= mix(0.014, 0.004, isSoft)) return vec4(0.0);

  // Lumpy billowy perimeter so the ring reads as rolling earth dust, not a laser shockwave.
  float bump = 0.04 * sin(ang * 7.0 + SEED * 19.0) + 0.025 * cos(ang * 11.0 - SEED * 13.0);
  float w = max(p_width, PIXEL * 0.9);
  float d = abs(r - (p_radius + bump)) - w * 0.5;
  float solid = fill(d) * edgeFade;
  float softHalo = isSoft * EDGE * 0.48 * halo(max(d, 0.0), w * 1.2 + 0.05) * edgeFade;
  float a = max(solid, softHalo);
  vec3 col = mix(c0, c1, 0.35 + 0.3 * clamp((r - p_radius) / max(w, 0.01) + 0.5, 0.0, 1.0));
  return vec4(col, a);
}`,
});
