// Lantern glow shapes: a soft layered warm aura and a gently flickering inner flame core.
// Every shape uses only theme colour roles (c0, c1, c2), stays strictly periodic in U (0..1) so loops never jump,
// fades smoothly inside the quad border, and draws crisp cel-layered light without black ink borders on flat themes.
import { defineShape } from '../core/define.ts';

/**
 * Multi-layered breathing warm lantern halo (space: 'view' or fallback for fx.volume).
 * Ordered to match the holy/light material law: c0 is the bright inner corona (accent), c1 the warm mid aura
 * (primary), and c2 the rich outer penumbra (secondary). Flat themes draw sleek, compact cel light bands that
 * nest inside the cast floor pool without black ink borders.
 */
export const lanternHalo = defineShape({
  name: 'lantern-halo',
  about: 'A soft layered warm lantern halo with a bright inner accent corona, primary body and secondary outer aura.',
  params: {
    radius: 0.84,
    level: 1,
    cycles: 1,
    phase: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float nCyc = max(1.0, floor(p_cycles + 0.5));
  float t1 = 6.2831853 * (U * nCyc + p_phase);
  float t2 = 6.2831853 * (U * nCyc * 2.0 - p_phase);
  float lvl = clamp(p_level, 0.08, 1.25);

  // Subtle organic heat-shimmer ripple around the halo, strictly periodic in U.
  float wav = 0.032 * sin(ang * 3.0 + t1) + 0.020 * cos(ang * 5.0 - t2);
  float edgeMask = 1.0 - smoothstep(0.84, 0.98, r);

  // Soft themes: wide smooth warm falloff (c2 outer -> c1 mid -> c0 luminous inner corona).
  float radSoft = max(0.1, p_radius * (0.66 + 0.34 * lvl) * (1.0 + wav));
  float rn = r / radSoft;
  float outerFall = pow(clamp(1.0 - rn, 0.0, 1.0), 1.75) * edgeMask;
  float innerFall = pow(clamp(1.0 - rn * 1.45, 0.0, 1.0), 1.6) * edgeMask;
  float coronaD = abs(rn - 0.42);
  float corona = exp(-coronaD * coronaD * 30.0) * (0.85 + 0.15 * cos(ang * 2.0 + t1)) * edgeMask;
  float softA = clamp(outerFall * (0.48 + 0.40 * lvl) + innerFall * 0.42 + corona * 0.30 * lvl, 0.0, 0.94);

  vec3 softCol = mix(c2, c1, smoothstep(0.85, 0.22, rn));
  softCol = mix(softCol, c0, clamp(corona * 0.78 + innerFall * 0.32, 0.0, 0.86));

  // Flat themes (EDGE <= 0.2): sleek compact cel lantern aura nested cleanly inside the floor pool (no ink border).
  float radHard = max(0.08, p_radius * (0.38 + 0.26 * lvl) * (1.0 + wav));
  float dOuter = r - radHard;
  float dMid = r - radHard * 0.72 * (1.0 - 0.5 * wav);
  float dInner = r - radHard * 0.44;
  float outerCov = fillw(dOuter, 0.32) * edgeMask;
  float midCov = fillw(dMid, 0.28) * outerCov;
  float innerCov = fillw(dInner, 0.24) * outerCov;

  vec3 hardCol = mix(c2, c1, midCov);
  hardCol = mix(hardCol, c0, innerCov);

  float useSoft = step(0.2, EDGE);
  return vec4(mix(hardCol, softCol, useSoft), mix(outerCov, softA, useSoft));
}`,
});

/**
 * Gently flickering inner lantern flame core (space: 'view').
 * c0 is the incandescent heart (core), c1 the bright warm flame tongue (accent), and c2 the outer warm wick body
 * (primary). Strictly periodic in U so loops never jump.
 */
export const lanternFlame = defineShape({
  name: 'lantern-flame',
  about: 'A warm teardrop lantern flame core that breathes and sways gently with a bright heart and soft outer rim.',
  params: {
    size: 0.74,
    sway: 0.14,
    level: 1,
    cycles: 1,
    phase: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float nCyc = max(1.0, floor(p_cycles + 0.5));
  float t1 = 6.2831853 * (U * nCyc + p_phase);
  float t2 = 6.2831853 * (U * nCyc * 2.0 + p_phase * 1.7);
  float lvl = clamp(p_level, 0.15, 1.25);

  // Flame sits plump at its wick base and narrows gently into a soft rounded teardrop lantern flame.
  float s = max(0.12, p_size * (0.72 + 0.28 * lvl));
  vec2 q = uv / s;
  float h = clamp((q.y + 0.56) / 1.36, 0.0, 1.0);
  float bend = p_sway * h * h * (0.68 * sin(t1) + 0.32 * sin(t2));
  q.x -= bend;

  float pinch = mix(0.76, 0.24, pow(h, 0.92)) * (1.0 + 0.12 * sin(h * 3.14159265));
  float stretchY = (q.y - 0.04) * 0.88;
  vec2 drop = vec2(q.x / max(pinch, 0.1), stretchY);
  float dOuter = (length(drop) - 0.72) * 0.45 * s;

  // Inner bright tongue and hot lower wick heart.
  vec2 innerQ = vec2((q.x + bend * 0.22) / max(pinch * 0.7, 0.08), (q.y + 0.04) * 0.96);
  float dMid = (length(innerQ) - 0.56) * 0.42 * s;
  vec2 heartQ = vec2(q.x * 2.1, (q.y + 0.16) * 1.85);
  float dHeart = (length(heartQ) - 0.44) * 0.38 * s;

  float edgeMask = 1.0 - smoothstep(0.84, 0.98, length(uv));
  float bodyA = fillw(dOuter, 0.26) * edgeMask;
  float midA = fillw(dMid, 0.24) * bodyA;
  float heartA = fillw(dHeart, 0.22) * bodyA;

  // Soft outer flame bloom on glowing themes only.
  float glowA = EDGE * 0.68 * halo(max(dOuter, 0.0), 0.24) * edgeMask * (0.62 + 0.38 * lvl);

  vec3 flameCol = mix(c2, c1, midA);
  flameCol = mix(flameCol, c0, heartA);

  float a = max(bodyA, glowA);
  vec3 finalRgb = mix(mix(c2, c1, 0.42), flameCol, clamp(bodyA / max(a, 1e-4), 0.0, 1.0));
  return vec4(finalRgb, clamp(a, 0.0, 1.0));
}`,
});
