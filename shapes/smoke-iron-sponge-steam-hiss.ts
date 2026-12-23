// Custom shapes for smoke.iron-sponge-steam-hiss: a flat damp brass-mesh sponge pad and a sideways-rolling billowing steam cloud.
import { defineShape } from '../core/define.ts';

/**
 * A low, wide damp brass-mesh sponge cushion with woven wire pores and a glowing hot iron-tip contact kiss at centre.
 * Geometry and halo stay comfortably inside [-0.76..0.76] so quad borders never clip.
 */
export const spongePad = defineShape({
  name: 'sponge-pad',
  about: 'A flat damp brass-mesh sponge cushion with woven wire texture and a hot iron-tip contact glow at its centre. c0 brass pad, c1 hot contact spot, c2 damp mesh weave.',
  params: { heat: 1, damp: 1, bloom: 0.8 },
  glsl: `vec4 shape(vec2 uv) {
  // Low, wide rounded oval cushion sitting flat on the workbench.
  vec2 halfBox = vec2(0.64, 0.25);
  float r = 0.16;
  vec2 q = abs(uv) - (halfBox - vec2(r));
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;

  // Fine coiled brass-wire mesh texture & damp darkening around the contact point.
  float meshA = sin((uv.x * 28.0 + uv.y * 22.0) + SEED * 6.2831853);
  float meshB = sin((uv.x * 24.0 - uv.y * 28.0));
  float pores = 0.5 + 0.5 * meshA * meshB;
  float dampZone = (1.0 - smoothstep(0.10, 0.68, length(uv * vec2(0.85, 1.5))));

  // Bright hot iron-tip kiss spot right at the centre of the damp pad.
  vec2 tipP = uv * vec2(0.9, 1.45);
  float rTip = length(tipP);
  float hotSpot = (1.0 - smoothstep(0.03, 0.32, rTip)) * clamp(p_heat, 0.0, 1.5);
  float kissRim = (1.0 - smoothstep(0.0, 0.06, abs(rTip - 0.22))) * clamp(p_heat, 0.0, 1.2) * 0.6;

  float bodyA = fillw(d, 0.2);
  float tipHalo = EDGE * 0.5 * p_bloom * clamp(p_heat, 0.0, 1.4) * halo(max(rTip - 0.14, 0.0), 0.14);
  float a = max(bodyA, tipHalo);

  vec3 col = mix(c0, c2, clamp((0.3 + 0.38 * pores) * (0.55 + 0.35 * clamp(p_damp, 0.3, 1.8) * dampZone), 0.0, 0.84));
  col = mix(col, c1, clamp(hotSpot * 0.92 + kissRim, 0.0, 1.0));
  return vec4(inked(col, d), a);
}`,
});

/**
 * A wide, low billowing bank of quench steam erupting from the contact point and rolling sideways over the bench.
 * All lobes and halos stay inside [-0.74..0.74] so quad borders never clip.
 */
export const steamDome = defineShape({
  name: 'steam-dome',
  about: 'A wide billowing bank of quench steam that puffs off the contact point and spreads sideways as it thins. c0 main steam, c1 bright vapour core, c2 sunlit rim.',
  params: { spread: 0.5, billow: 0.5, thin: 0, bloom: 0.75 },
  glsl: `float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 1e-4), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

vec4 shape(vec2 uv) {
  float sp = clamp(p_spread, 0.0, 1.0);
  float bi = clamp(p_billow, 0.0, 1.0);
  float shrink = clamp(1.0 - p_thin, 0.0, 1.0);
  float s = 0.28 + 0.72 * shrink;
  float tilt = (fract(SEED * 11.7) - 0.5) * 0.10;

  // Wide asymmetric rolling steam bank (broad lateral shoulders rolling out across the bench, not a tall mushroom).
  float x1 = mix(0.14, 0.34, sp);
  float x2 = mix(0.24, 0.52, sp);
  float lift = mix(-0.08, 0.14, bi);

  float d0 = length(uv - vec2(tilt, lift + 0.08)) - 0.22 * s;
  float d1 = length(uv - vec2(-x1 + tilt * 0.5, lift - 0.04)) - 0.20 * s;
  float d2 = length(uv - vec2(x1 + tilt * 0.5, lift - 0.02)) - 0.19 * s;
  float d3 = length(uv - vec2(-x2, lift - 0.12)) - 0.15 * s;
  float d4 = length(uv - vec2(x2, lift - 0.10)) - 0.15 * s;
  float d5 = length(uv - vec2(-x1 * 0.45, lift + 0.14)) - 0.14 * s;

  float d = smin(d0, smin(d1, d2, 0.13), 0.14);
  d = smin(d, smin(d3, d4, 0.10), 0.12);
  d = smin(d, d5, 0.11);

  float topMask = smoothstep(-0.22, 0.24, uv.y);
  float coreMask = (1.0 - smoothstep(0.0, 0.36, length(uv - vec2(tilt * 0.5, lift))));

  float bodyA = fillw(d, 0.24);
  float haloA = EDGE * 0.45 * p_bloom * halo(max(d, 0.0), 0.12);
  float flatCut = step(0.18, shrink);
  float a = mix(bodyA * flatCut, max(bodyA, haloA) * shrink, step(0.2, EDGE));

  vec3 col = mix(c0, c2, topMask * 0.65);
  col = mix(col, c1, coreMask * 0.52);
  return vec4(inked(col, d), a);
}`,
});
