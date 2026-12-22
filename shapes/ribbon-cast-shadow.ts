import { defineShape } from '../core/define.ts';

/** A soft circular pool of sunlight on a lightly mottled floor, with broad warm shafts and a rounded rim. */
export const sunlitFloor = defineShape({
  name: 'sunlit-floor',
  about: 'A soft circular pool of sunlight on a gently mottled floor with broad warm light shafts and a rounded rim.',
  params: { seed: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float pool = exp(-r * r * 1.15);
  // Gentle floor grain, smooth enough to stay clean at art-pixel size.
  float g1 = vnoise(uv * 2.6 + vec2(p_seed * 5.0, 1.7));
  float g2 = vnoise(uv * 5.2 + vec2(3.1, p_seed * 4.0));
  float grain = 0.65 * g1 + 0.35 * g2;
  // Floor deepens toward the rim and brightens toward the sunlit pool.
  vec3 col = mix(c0, c1, smoothstep(0.10, 0.78, pool));
  col = mix(col, c0, (0.5 - grain) * 0.26 * (1.0 - smoothstep(0.35, 0.95, r)));
  // A broad glowing heart and soft shafts of skimming light across the pool.
  float heart = 1.0 - smoothstep(0.18, 0.62, r);
  float shafts = 0.5 + 0.5 * sin(uv.x * 4.2 + uv.y * 2.8 + p_seed * 6.2831853);
  float bands = smoothstep(0.55, 0.95, shafts) * (1.0 - smoothstep(0.45, 0.9, r));
  col = mix(col, c2, clamp(heart * 0.74 + bands * 0.42, 0.0, 0.86));
  // Circular rug of light: soft fade in soft styles, crisp rim with an ink edge in flat ones.
  float d = r - 0.93;
  float hard = step(EDGE, 0.2001);
  float mask = mix(fillw(d, 0.20), smoothstep(0.02, 0.28, -d), 1.0 - hard);
  col = mix(col, c0, smoothstep(-0.09, 0.0, d) * 0.5 * hard);
  return vec4(inked(col, d), mask);
}`,
});

/** The soft moving silhouette of a single cloth ribbon cast across the floor: a wavy band that sweeps
 *  around its root as the ribbon swings, pinched at the foot and tapering to the free tip. */
export const ribbonCastShadow = defineShape({
  name: 'ribbon-cast-shadow',
  about: 'The soft wavy silhouette of a single swinging ribbon sweeping across the floor, tapering to its free tip.',
  params: {
    rootX: 0, rootY: 0.03, len: 0.9, halfW: 0.1, swing: 0, sweep: 0.72, lean: 0.28,
    waves: 1.25, ripple: 0.1, phase: 0, softness: 0.028, depth: 0.82,
  },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(ASPECT, 1.0);
  vec2 d0 = q - vec2(p_rootX, p_rootY);
  float gamma = p_lean + clamp(p_swing, -1.0, 1.0) * p_sweep;
  float sn = sin(gamma), cs = cos(gamma);
  // Along the shadow's length (from its root to the free tip) and across its width.
  float along = d0.x * sn - d0.y * cs;
  float across = d0.x * cs + d0.y * sn;
  float L = max(p_len, 0.05);
  float t = clamp(along / L, 0.0, 1.0);
  // The free end of the ribbon wags along the floor, lagging the swing.
  float c = p_ripple * L * sin(6.2831853 * p_waves * t + p_phase) * (0.22 + 0.78 * t);
  // A cloth strip: pinched where it leaves the shadow root, full through the middle, tapering to the free tip.
  float rootTaper = min(1.0, 0.32 + 0.68 * t / 0.16);
  float tipTaper = 1.0 - 0.82 * smoothstep(0.70, 1.0, t);
  float hw = p_halfW * rootTaper * tipTaper;
  float dAcross = abs(across - c) - hw;
  float dCap = max(-along, along - L);
  float dist = max(dAcross, dCap);
  // A penumbra that widens toward the free end, where the cloth hangs furthest above the floor.
  float hard = step(EDGE, 0.2001);
  float soft = mix(p_softness * (0.70 + 0.85 * t), 0.005, hard);
  float cov = mix(1.0 - smoothstep(-soft, soft, dist), step(dist, 0.0), hard);
  // Keep the shadow inside the circular lit floor patch.
  float fd = length(uv) - 0.93;
  float pmask = mix(fillw(fd, 0.20), smoothstep(0.02, 0.28, -fd), 1.0 - hard);
  float a = cov * pmask * mix(p_depth, 1.0, hard);
  return vec4(c0, a);
}`,
});
