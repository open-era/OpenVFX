// Motorsport exhaust overrun shapes: an angled metal tailpipe mouth with a pulsing glowing inner bore (`tailpipeTip`)
// and a directional supersonic backfire flame tongue with Mach shock diamonds (`overrunFlame`).
import { defineShape } from '../core/define.ts';

/**
 * Side-profile metallic exhaust tailpipe tip facing +x, with an angled bevelled barrel and a hot glowing inner bore
 * that flashes bright on every overrun pop.
 */
export const tailpipeTip = defineShape({
  name: 'tailpipe-tip',
  about: 'A motorsport exhaust tailpipe mouth pointing +x with a heat-glowing inner bore. c0 metallic pipe barrel, c1 glowing inner exhaust bore, c2 white-hot lip flash.',
  thin: '',
  params: {
    /** Ignition bore heat flash intensity, 0..1. */
    heat: 0.7,
    /** Soft exhaust glare on soft-edged themes. */
    bloom: 0.65,
  },
  glsl: `float sdPipeBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  // Cylindrical pipe barrel extending left from the mouth at uv.x = 0.42.
  vec2 barrelP = uv - vec2(-0.10, 0.0);
  float dBarrel = sdPipeBox(barrelP, vec2(0.52, 0.34), 0.06);
  // Elliptical exhaust mouth opening facing +x.
  vec2 mouthP = vec2((uv.x - 0.42) / 0.16, uv.y / 0.34);
  float dMouthOut = (length(mouthP) - 1.0) * 0.22;
  float dMouthIn = (length(mouthP) - 0.74) * 0.22;
  float d = min(dBarrel, dMouthOut);

  float edgeFade = 1.0 - smoothstep(0.88, 0.99, max(abs(uv.x), abs(uv.y)));
  float solid = fillw(d, 0.14) * edgeFade;
  float glowA = EDGE * p_bloom * 0.45 * clamp(p_heat, 0.15, 1.0) * halo(max(dMouthIn, 0.0), 0.18) * edgeFade;
  float a = max(solid, glowA);

  // Cylindrical brushed metallic barrel shading with heat-blued lip tint near the exit.
  float cyl = smoothstep(-0.34, 0.34, uv.y);
  float specBand = (1.0 - smoothstep(0.0, 0.14, abs(uv.y - 0.14)));
  float lipHeat = smoothstep(0.05, 0.45, uv.x);
  vec3 metal = mix(c0, c1, clamp(lipHeat * (0.35 + 0.4 * p_heat), 0.0, 1.0));
  metal *= 0.74 + 0.32 * (1.0 - abs(cyl - 0.65));
  metal = mix(metal, c2, clamp(specBand * 0.45, 0.0, 1.0));

  // Glowing hot inner exhaust bore inside the mouth ellipse.
  float inBore = 1.0 - smoothstep(-0.02, 0.02, dMouthIn);
  float boreCore = 1.0 - smoothstep(0.0, 0.72, length(mouthP));
  vec3 boreCol = mix(c1, c2, clamp(boreCore * (0.45 + 0.55 * clamp(p_heat, 0.0, 1.0)), 0.0, 1.0));
  vec3 surface = mix(metal, boreCol, inBore);

  vec3 col = mix(c1, inked(surface, d), clamp(solid / max(a, 1e-4), 0.0, 1.0));
  return vec4(col, a);
}`,
});

/**
 * Directional supersonic exhaust overrun flame tongue jetting along +x from the tailpipe mouth, with turbulent forked
 * edges, Mach shock diamonds and clean snap-off between ladder pops.
 */
export const overrunFlame = defineShape({
  name: 'overrun-flame',
  about: 'A sharp directional exhaust backfire flame jetting along +x with Mach shock diamonds. c0 outer flame body, c1 lean blue/accent afterburn fringe, c2 white-hot shock diamond core.',
  thin: '',
  params: {
    /** Flame length reach inside the quad (0..1); 0 draws nothing cleanly. */
    reach: 0.85,
    /** Flame vertical width multiplier, 0.4..1.4. */
    width: 1,
    /** Flicker phase per pop, 0..1. */
    phase: 0,
    /** Soft glare halo on soft-edged themes. */
    bloom: 0.8,
  },
  glsl: `vec4 shape(vec2 uv) {
  float L = clamp(p_reach, 0.0, 1.0);
  float cut = step(0.03, L);
  // Flame root sits at uv.x = -0.68, jetting right up to -0.68 + 1.38 * L (max +0.70, generous quad headroom).
  float x0 = -0.68;
  float len = max(1.38 * L, 0.02);
  float t = clamp((uv.x - x0) / len, 0.0, 1.0);
  float inX = step(x0, uv.x) * step(uv.x, x0 + len);

  // Subtle high-frequency combustion flicker along the jet edge.
  float flick = vnoise(vec2(t * 5.0 - p_phase * 3.0, uv.y * 4.5 + SEED * 3.0)) - 0.5;
  // Sleek supersonic exhaust flame tongue: tapers naturally with L so low pilot licks stay tucked inside the pipe diameter.
  float env = sin(pow(t, 0.56) * 3.14159265) * (0.36 * clamp(p_width, 0.35, 1.4)) * (0.28 + 0.72 * sqrt(L));
  float halfH = max(env * (1.0 + 0.30 * flick * smoothstep(0.08, 0.88, t)), 0.0);

  // Smooth signed distance to the flame jet contour.
  float dSide = abs(uv.y) - halfH;
  float dEnds = max(x0 - uv.x, uv.x - (x0 + len));
  float d = max(dSide, dEnds);

  float edgeFade = 1.0 - smoothstep(0.86, 0.99, max(abs(uv.x), abs(uv.y)));
  float solid = fillw(d, 0.14) * edgeFade * cut;
  float glowA = EDGE * p_bloom * 0.62 * halo(max(d, 0.0), 0.18) * edgeFade * cut;
  float a = max(solid, glowA);

  // Inner Mach shock-diamond chain along the jet axis (3 bright compressed nodes).
  float coreY = abs(uv.y) / max(halfH, 0.02);
  float diamondWave = pow(max(0.0, cos((t * 3.0 - 0.35) * 3.14159265)), 2.0) * (1.0 - smoothstep(0.0, 0.85, t));
  float coreMask = (1.0 - smoothstep(0.12, 0.62, coreY)) * (1.0 - smoothstep(0.08, 0.95, t)) * (0.55 + 0.45 * diamondWave) * inX;
  // Lean afterburn fringe (c1 / accent) along the outer jet shear layer and root collar.
  float fringe = clamp(max(smoothstep(0.42, 0.92, coreY), (1.0 - smoothstep(0.0, 0.32, t)) * 0.7), 0.0, 1.0);

  vec3 flameCol = mix(c0, c1, fringe * 0.88);
  flameCol = mix(flameCol, c2, clamp(coreMask * 0.95, 0.0, 1.0));
  vec3 outCol = mix(c1, inked(flameCol, d), clamp(solid / max(a, 1e-4), 0.0, 1.0));
  return vec4(outCol, a);
}`,
});
