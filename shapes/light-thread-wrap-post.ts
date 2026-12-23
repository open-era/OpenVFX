// Custom shapes for light.thread-wrap-post: a 3D-shaded upright cylindrical post with elliptical top cap and
// thread bounce-light, plus a luminous weaving-tip bead that rides the wrapping thread.
import { defineShape } from '../core/define.ts';

/**
 * Upright cylindrical post / cylinder viewed from a slight 3/4 elevation so the elliptical top cap and rounded
 * bottom silhouette read unmistakably cylindrical.
 * c0 is the shaded cylinder flank, c1 the sunlit face & top cap, c2 the rim bevel & thread wrap bounce light.
 */
export const cylinderPost = defineShape({
  name: 'light-cylinder-post',
  about: 'An upright 3D-shaded cylindrical post with an elliptical top cap and wrap bounce illumination.',
  thin: '',
  params: {
    width: 0.28,
    height: 0.64,
    litTop: 0.2,
    litStrength: 0.7,
    bloom: 0.5,
  },
  glsl: `vec4 shape(vec2 uv) {
  float hw = clamp(p_width, 0.12, 0.48);
  float hh = clamp(p_height, 0.34, 0.78);
  float capRy = hw * 0.34;

  // Vertical cylinder shaft + elliptical top and bottom caps.
  vec2 sq = abs(uv) - vec2(hw, hh);
  float dShaft = length(max(sq, 0.0)) + min(max(sq.x, sq.y), 0.0);

  vec2 et = (uv - vec2(0.0, hh)) / vec2(hw, max(capRy, 0.02));
  float dTop = (length(et) - 1.0) * capRy;

  vec2 eb = (uv - vec2(0.0, -hh)) / vec2(hw, max(capRy, 0.02));
  float dBot = (length(eb) - 1.0) * capRy;

  float d = min(dShaft, min(dTop, dBot));

  // Cylindrical normal shading across x: rich shaded c0 body with a sculpted c1 key highlight on the left-front.
  float nx = clamp(uv.x / max(hw, 1e-4), -1.0, 1.0);
  float nz = sqrt(max(0.0, 1.0 - nx * nx));
  float keyLight = clamp(0.42 * nz - 0.34 * nx + 0.10, 0.0, 0.82);
  // Crisp cel-band quantization in flat themes so the cylinder curve reads cleanly in toon and pixel.
  float flatMode = step(EDGE, 0.2);
  float cylShade = mix(keyLight, floor(keyLight * 3.0 + 0.25) / 3.0, flatMode * 0.78);
  vec3 wallCol = mix(c0, c1, cylShade * 0.72);

  // Subtle vertical highlight strip along the lit flank of the cylinder.
  float spec = exp(-pow(abs((nx + 0.36) * 3.8), 2.0)) * smoothstep(hh + capRy, hh - 0.05, uv.y);
  wallCol = mix(wallCol, c1, 0.28 * spec);

  // Elliptical top cap with crisp bevel rim so the round cylinder cross-section is unmistakable.
  float onTop = (1.0 - smoothstep(-0.014, 0.014, dTop));
  float capGrad = clamp(0.54 - 0.24 * et.x - 0.16 * et.y, 0.12, 0.85);
  vec3 capCol = mix(c0, c1, capGrad * 0.8);
  float rimLine = (1.0 - smoothstep(0.004, 0.028, abs(dTop))) * smoothstep(-0.02, 0.02, -d);
  capCol = mix(capCol, c2, 0.42 * rimLine);

  vec3 bodyCol = mix(wallCol, capCol, onTop);
  bodyCol = mix(bodyCol, c2, 0.34 * rimLine * (1.0 - onTop));

  // Warm wrap bounce-light climbing up the cylinder flanks as the glowing thread winds upward.
  float litMask = smoothstep(p_litTop + 0.24, p_litTop - 0.14, uv.y)
    * smoothstep(-hh - capRy, -hh + 0.12, uv.y);
  float rimBounce = pow(1.0 - nz, 1.7) * 0.6 + 0.4 * exp(-pow(abs((uv.y - p_litTop) * 4.8), 2.0));
  float bounce = clamp(litMask * rimBounce * p_litStrength, 0.0, 1.0);
  bodyCol = mix(bodyCol, c2, bounce * 0.48);

  float bodyA = fillw(d, 0.38);
  float outerHalo = EDGE * p_bloom * (0.18 + 0.42 * litMask * p_litStrength)
    * halo(max(d, 0.0), 0.18) * (1.0 - smoothstep(0.84, 0.99, length(uv)));
  float a = max(bodyA, outerHalo);
  vec3 haloRgb = mix(c1, c2, 0.55);
  vec3 rgb = mix(haloRgb, inked(bodyCol, d), clamp(bodyA / max(a, 1e-4), 0.0, 1.0));
  return vec4(rgb, a);
}`,
});

/**
 * Luminous weaving-tip knot & 4-point star glint riding the leading head of the wrapping thread.
 * c0 is the main luminous tint, c1 the hot center core, c2 the outer star rays.
 */
export const threadBead = defineShape({
  name: 'light-thread-bead',
  about: 'A luminous weaving-tip bead with delicate four-point glint rays riding the wrapping thread.',
  thin: '',
  params: {
    radius: 0.42,
    rayLen: 0.85,
    bloom: 0.75,
  },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float coreR = clamp(p_radius, 0.14, 0.6);
  float dCore = r - coreR;

  // Four-point slender glint cross aligned with the thread bead.
  float rayL = clamp(p_rayLen, 0.3, 0.96);
  float ax = abs(uv.x);
  float ay = abs(uv.y);
  float w1 = max(0.035, coreR * 0.24) * max(0.0, 1.0 - ax / rayL);
  float w2 = max(0.035, coreR * 0.24) * max(0.0, 1.0 - ay / rayL);
  float dRayX = max(ay - w1, ax - rayL);
  float dRayY = max(ax - w2, ay - rayL);
  float d = min(dCore, min(dRayX, dRayY));

  float coreMask = smoothstep(coreR * 0.95, coreR * 0.2, r);
  float rayMask = smoothstep(coreR * 0.7, coreR * 1.4, r);
  vec3 col = mix(c0, c1, coreMask);
  col = mix(col, c2, rayMask * 0.65);

  float bodyA = fillw(d, 0.28);
  float softHalo = EDGE * p_bloom * 0.7 * halo(max(dCore, 0.0), 0.34)
    * (1.0 - smoothstep(0.82, 0.99, r));
  float a = max(bodyA, softHalo);
  vec3 rgb = mix(mix(c0, c2, 0.4), inked(col, d), clamp(bodyA / max(a, 1e-4), 0.0, 1.0));
  return vec4(rgb, a);
}`,
});
