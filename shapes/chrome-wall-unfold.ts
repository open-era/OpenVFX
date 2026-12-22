// Custom shapes for shield.chrome-wall-unfold:
// 1. ballGloss: polished-metal reflection card on the ball face (horizon band, specular crescent, sliding sheen).
// 2. wallSheen: sweeping chrome sheen, panel joints, lock rails and central split seam across the wall face.
// 3. floorRing: floor contact reflection pool and expanding chrome shock ring.
import { defineShape } from '../core/define.ts';

export const ballGloss = defineShape({
  name: 'chrome-ball-gloss',
  about: 'Curved polished-metal reflection with a bright horizon band, specular crescent and sliding sheen.',
  thin: '',
  params: { sweep: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d = (r - 0.9) * 0.5;
  float a = fill(d);
  float grad = clamp(0.5 - 0.5 * uv.y / 0.9, 0.0, 1.0);
  vec3 col = mix(c1, c2, grad);
  float hz = uv.y + 0.08 + 0.26 * uv.x * uv.x;
  float horizon = exp(-hz * hz * 18.0);
  col = mix(col, c0, clamp(horizon * 0.8, 0.0, 1.0));
  // Tilted oval specular highlight upper-left.
  vec2 rp = vec2(uv.x * 0.86 + uv.y * 0.5, -uv.x * 0.5 + uv.y * 0.86);
  float specD = length((rp - vec2(-0.36, 0.26)) / vec2(0.30, 0.11)) - 1.0;
  float spec = 1.0 - smoothstep(-0.25, 0.4, specD);
  col = mix(col, c0, clamp(spec * 0.92, 0.0, 1.0));
  // Small counter-highlight lower-right.
  float spec2D = length((rp - vec2(0.34, -0.34)) / vec2(0.14, 0.055)) - 1.0;
  float spec2 = 1.0 - smoothstep(-0.3, 0.4, spec2D);
  col = mix(col, c0, clamp(spec2 * 0.5, 0.0, 1.0));
  float sw = uv.x * 0.75 + uv.y * 0.55 - p_sweep;
  float sweep = exp(-sw * sw * 9.0);
  col = mix(col, c0, clamp(sweep * 0.55, 0.0, 1.0));
  col = mix(col, c0, smoothstep(0.6, 0.9, r) * 0.22);
  col = inked(col, d);
  return vec4(col, a);
}`,
});

export const wallSheen = defineShape({
  name: 'chrome-wall-sheen',
  about: 'Sweeping chrome sheen across the unfolded wall face with panel joints, lock rails and a central split seam.',
  thin: '',
  params: { sweep: 0, seam: 0, joints: 5, bright: 1, vis: 1, solid: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float br = clamp(p_bright, 0.0, 2.0) * clamp(p_vis, 0.0, 1.5);
  vec2 q = abs(uv) - vec2(0.78, 0.80);
  float face = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.05;
  float inside = 1.0 - smoothstep(-0.012, 0.012, face);
  // Curved chrome reflection: bright sky band above a wavy horizon, darker ground band below.
  float wave = 0.045 * sin(uv.x * 3.1 - p_sweep * 1.6);
  float horizonY = 0.05 + wave;
  float hy = uv.y - horizonY;
  float sky = smoothstep(horizonY + 0.02, horizonY + 0.46, uv.y);
  float ground = smoothstep(horizonY - 0.02, horizonY - 0.58, uv.y);
  float hor = exp(-hy * hy * 110.0);
  float bz = uv.x * 0.85 - uv.y * 0.32 - p_sweep;
  float sw = exp(-bz * bz * 9.5);
  float seamD = abs(uv.x) - 0.055;
  float seam = (1.0 - smoothstep(-0.03, 0.05, seamD)) * clamp(p_seam, 0.0, 1.6);
  float nj = max(p_joints, 1.0);
  float uu = clamp((uv.x + 0.78) / 1.56, 0.0, 1.0);
  float cell = fract(uu * nj);
  float jd = min(cell, 1.0 - cell) * 1.56 / nj - 0.008;
  float joint = 1.0 - smoothstep(-0.006, 0.01, jd);
  float rimT = 1.0 - smoothstep(-0.02, 0.05, abs(uv.y - 0.68) - 0.04);
  float rimB = 1.0 - smoothstep(-0.02, 0.05, abs(uv.y + 0.71) - 0.035);
  float lines = clamp(joint * 0.34 + rimT * 0.5 + rimB * 0.36, 0.0, 1.0);
  float glow = clamp((sw * 0.8 + seam * 0.95) * br, 0.0, 1.4);
  vec3 col = mix(c2, c1, clamp(sky * 0.85 + hor * 0.9, 0.0, 1.0));
  col = mix(col, c0, clamp(sw * 0.75 + seam * 0.8, 0.0, 1.0));
  col = mix(col, c1, clamp(lines + seam * 0.35 + hor * 0.4, 0.0, 1.0));
  float film = (sky * 0.22 + ground * 0.42 + hor * 0.44 + sw * 0.7 + seam * 0.8 + lines * 0.7) * br;
  float lit = clamp(film, 0.0, 1.0) * inside;
  float alpha = S > 0.5 ? step(0.2, lit) : lit;
  return vec4(col, alpha);
}`,
});

export const floorRing = defineShape({
  name: 'chrome-floor-ring',
  about: 'Floor contact reflection pool and expanding chrome shock ring on the ground under the unfolding ball.',
  thin: '',
  params: { radius: 0.36, thick: 0.08, inner: 0.6, bright: 1, solid: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float bright = clamp(p_bright, 0.0, 1.5);
  float r = length(uv);
  float ringD = abs(r - p_radius) - p_thick * 0.5;
  float ringSoft = max(fill(ringD), EDGE * 0.5 * halo(max(ringD, 0.0), p_thick * 0.8 + 0.02)) * bright;
  float ringHard = step(ringD, 0.0) * step(0.35, p_bright);
  float aRing = S > 0.5 ? ringHard : clamp(ringSoft, 0.0, 1.0);
  float innerD = r - p_radius * 0.86;
  float innerFade = clamp(p_inner, 0.0, 1.5) * (0.55 + 0.45 * clamp(1.0 - r / max(p_radius, 0.001), 0.0, 1.0)) * bright;
  float innerSoft = fill(innerD) * innerFade;
  float innerHard = step(innerD, 0.0) * step(0.45, innerFade);
  float aInner = S > 0.5 ? innerHard : clamp(innerSoft, 0.0, 1.0);
  float bandT = clamp((p_radius - r) / max(p_thick, 0.001) + 0.5, 0.0, 1.0);
  vec3 ringCol = mix(c2, c1, bandT);
  ringCol = inked(ringCol, ringD * max(1.0, 0.6 / max(p_thick, 1e-4)));
  vec3 innerCol = mix(c0, c2, clamp(1.0 - r / max(p_radius, 0.001), 0.0, 1.0));
  float a = clamp(aRing + aInner * (1.0 - aRing), 0.0, 1.0);
  vec3 col = (ringCol * aRing + innerCol * aInner * (1.0 - aRing)) / max(a, 1e-4);
  return vec4(col, a);
}`,
});
