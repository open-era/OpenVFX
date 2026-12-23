import { defineShape } from '../core/define.ts';

// A vertical section through a thick horseshoe. The near half is clipped by two
// radial cuts, so the open ends show their cross sections even at full height.
export const crescentIce = defineShape({
  name: 'crescent-ice',
  about: 'Faceted ice growing up from the near or far bank of an elliptical footprint.',
  params: { depth: 0.45, high: 0.8, frame: 1, gap: 0.5, rind: 0.16, nearSide: 0,
    age: 0, sweep: 0.52, lift: 0.45, facets: 16, seed: 0.3, rough: 0.08 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x * 1.06;
  float ax = abs(x);
  float y = uv.y * p_frame + 0.5 * p_high;
  float inner = 1.0 - p_rind;
  float outerZ = sqrt(max(0.0, 1.0 - x*x));
  float innerZ = sqrt(max(0.0, inner*inner - x*x));
  float gap = clamp(p_gap, 1e-4, 0.9999);
  float cut = ax * sqrt(max(1.0 - gap*gap, 1e-4)) / gap;
  float foot = mix(innerZ, -min(outerZ, cut), p_nearSide) * p_depth;
  float back = mix(outerZ, -innerZ, p_nearSide) * p_depth;
  float side = mix(-1.0, gap * inner - ax, p_nearSide);
  float arc = asin(min(1.0, ax));
  float travel = mix(arc, 3.141593 - arc, p_nearSide) / max(3.141593 - asin(gap), 1e-4);
  float phase = p_age - travel * p_sweep;
  float rise = smoothstep(0.0, p_lift, phase);
  float thaw = smoothstep(1.28, 1.93, p_age + 0.34 * travel);
  float grown = rise * (1.0 - thaw);

  // Neighbouring planes share chisel points; no gaps appear as the rim rises.
  float lane = sign(x) * travel * p_facets + p_seed * 9.0;
  float cell = floor(lane);
  float f = fract(lane);
  float a = hash21(vec2(cell, p_seed));
  float b = hash21(vec2(cell + 1.0, p_seed));
  float chip = mix(a, b, f) - 0.5 + 0.35 * abs(2.0*f - 1.0);
  float h = p_high * grown * (1.0 + p_rough * chip - 0.14 * travel);
  float lip = foot + h;
  float crown = lip + (back - foot) * smoothstep(0.0, 0.16, grown);
  float d = max(max(ax - 1.0, side), max(foot - y, y - crown));
  float v = clamp((y - foot) / max(h, 0.001), 0.0, 1.0);
  float strip = fract(lane + (a - 0.5) * (1.0 - v) * 0.65);
  float plane = step(strip, 0.19 + (1.0 - v) * 0.56);
  float light = 0.04 + 0.38*v + 0.18*a + 0.32*plane;
  vec3 ice = mix(c1, c0, light);
  float slant = fract(lane * 0.34 - v * 0.69 + p_seed);
  float reflection = (1.0 - smoothstep(0.0, 0.09, abs(slant - 0.37))) * v;
  float seam = 1.0 - smoothstep(0.0, 0.045, abs(strip - 0.95));
  // A fissure bends twice across each pair of planes. Short twigs frost
  // outwards from the lower bend as the freezing front passes.
  float q = lane * 0.47;
  float stopV = 0.14 + 0.48 * hash21(vec2(floor(q), p_seed + 0.7));
  float crackX = fract(q) - 0.46 - 0.48 * abs(v - 0.65) + 0.81 * max(0.0, v - 0.8);
  float fork = abs(crackX + 1.28 * (v - 0.65)) + max(0.0, abs(v - 0.74) - 0.09);
  float branch = 1.0 - smoothstep(0.006, 0.027, min(abs(crackX), fork));
  float frost = branch * smoothstep(stopV, stopV + 0.19, v) * smoothstep(0.28, 0.95, rise);
  ice = mix(ice, c2, max(0.64 * reflection + 0.28 * seam * v, frost));
  float end = p_nearSide * (1.0 - smoothstep(0.0, 0.012, ax - p_gap));
  ice = mix(ice, mix(c1, c0, 0.16 + v * 0.38), end);
  float rim = smoothstep(-0.024, 0.0, y - lip);
  float shine = 1.0 - smoothstep(0.0, 0.12, abs(phase - p_lift));
  ice = mix(ice, mix(c0, c2, 0.5 + 0.43*a), rim);
  ice = mix(ice, c2, max(shine * v*v, 0.82 * (1.0 - smoothstep(0.0, 0.025, abs(y - lip)))));
  return vec4(inked(ice, d * 3.5), fillw(d, 0.12) * smoothstep(0.0, 0.035, grown));
}`,
});
