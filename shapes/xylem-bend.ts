// Shapes for a bundle of xylem vessel cells bending together in unison, and the rooted base it stands on.
import { defineShape } from '../core/define.ts';

/**
 * A bundle of hollow xylem vessels standing side by side, all bending together with the same sway. P is in units:
 * the quad's bottom is p_base below the vessels' feet, the bundle is p_width across and p_height tall. p_bend is the
 * horizontal tip deflection in units (signed), p_flex shapes how the bend grows with height, p_bands the helical wall
 * thickenings along each vessel, p_flow the water pulses per loop and p_time the layer's u 0..1. c0 is the vessel
 * wall, c1 its shaded side and hollow lumen, c2 the band highlights and rising water pulses.
 */
export const xylemVessels = defineShape({
  name: 'xylem-vessels',
  about: 'A bundle of hollow xylem vessel cells bending together in unison, with helical wall bands and rising water.',
  params: { n: 5, width: 1.5, height: 2, bend: 0, flex: 1.65, bands: 6, flow: 2, time: 0, fill: 0.9, base: 0.03 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 P = uv * SIZE;
  float X = P.x;
  float Y = P.y + SIZE.y - p_base;
  float spacing = p_width / max(p_n, 1.0);
  float vg = clamp(Y / max(p_height, 0.01), 0.0, 1.0);
  float dg = p_bend * pow(vg, p_flex);
  float rawI = floor((X - dg + 0.5 * p_width) / spacing);
  float baseI = clamp(rawI, 0.0, p_n - 1.0);
  float bestD = 1e3;
  float bestDx = 0.0;
  float bestR = 0.1;
  float bestV = 0.0;
  float bestH = 0.5;
  // Three neighbouring vessels are enough: a vessel is never wider than its spacing.
  for (int k = 0; k < 3; k++) {
    float ti = clamp(baseI + float(k) - 1.0, 0.0, p_n - 1.0);
    float h = hash21(vec2(ti, floor(PLAY * 91.0)));
    float xi = -0.5 * p_width + (ti + 0.5) * spacing;
    float ri = 0.5 * spacing * p_fill * (0.86 + 0.16 * fract(h * 5.7));
    float y0 = p_height * (0.005 + 0.04 * fract(h * 11.3));
    float ht = p_height * (0.94 + 0.08 * fract(h * 3.1));
    float bf = 0.98 + 0.04 * fract(h * 7.3);
    float vi = clamp((Y - y0) / max(ht, 0.01), 0.0, 1.0);
    float di = p_bend * bf * pow(vi, p_flex);
    float dx = X - xi - di;
    float dy = Y - clamp(Y, y0 + ri, y0 + ht - ri);
    float dist = length(vec2(dx, dy)) - ri;
    float better = step(dist, bestD);
    bestD = mix(bestD, dist, better);
    bestDx = mix(bestDx, dx, better);
    bestR = mix(bestR, ri, better);
    bestV = mix(bestV, vi, better);
    bestH = mix(bestH, h, better);
  }
  // Cylindrical shading across the tube: bright down the middle, deeper on the lower-right flank.
  float q = clamp(bestDx / max(bestR, 0.001), -1.0, 1.0);
  float nz = sqrt(max(0.0, 1.0 - q * q));
  float shade = clamp(0.48 + 0.62 * nz - 0.16 * q, 0.0, 1.0);
  vec3 wall = mix(c1, c0, shade);
  // Helical thickening bands running around the wall.
  float band = smoothstep(0.22, 0.82, sin((bestV * p_bands + q * 1.15) * 6.2831853));
  wall = mix(wall, c2, 0.7 * band);
  // The hollow lumen: darker, with bright beads of water rising up it.
  float lumenMask = 1.0 - smoothstep(0.4, 0.5, abs(q));
  vec3 lum = mix(c1 * 0.36, c1 * 0.88, shade);
  float beads = max(p_flow, 1.0);
  float beadPh = fract(bestV * beads - p_time * beads + bestH);
  float bead = 1.0 - smoothstep(0.0, 0.15, abs(beadPh - 0.5));
  lum = mix(lum, c2, 0.85 * bead * (0.5 + 0.5 * shade));
  vec3 col = mix(wall, lum, lumenMask);
  col = mix(col, c2, 0.25 * smoothstep(0.72, 0.98, -q) * (1.0 - lumenMask));
  float du = bestD * 6.0;
  float a = max(fill(du), EDGE * 0.22 * halo(max(du, 0.0), 0.3));
  return vec4(col, a);
}`,
});

/**
 * The rooted base the bundle stands on: a glowing pad, a ring around the root crown and radiating rootlets, with a
 * slow wave of light running out along the roots. The quad's half-size is the root reach. p_time is the layer's
 * u 0..1. c0 is the ring and rootlets, c1 the pad, c2 the wave of light.
 */
export const xylemRoot = defineShape({
  name: 'xylem-root',
  about: 'A rooted pad, ring and radiating rootlets on the ground under a xylem bundle, with a wave of light along the roots.',
  params: { roots: 7, wiggle: 0.03, time: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float rad = length(uv);
  float a = atan(uv.y, uv.x);
  float sector = 6.2831853 / max(p_roots, 1.0);
  float idx = floor((a + 3.14159265) / sector);
  float ca = -3.14159265 + (idx + 0.5) * sector;
  float da = a - ca;
  float along = rad * cos(da);
  float perp = rad * sin(da);
  float ro = floor(PLAY * 37.0);
  float reach = 0.85 + 0.13 * hash21(vec2(idx, ro));
  float wob = p_wiggle * sin(along * 9.0 + idx * 1.7 + PLAY * 6.2831853) * smoothstep(0.48, 0.8, along);
  float taper = 1.0 - 0.72 * clamp((along - 0.5) / 0.4, 0.0, 1.0);
  float dRoot = max(abs(perp - wob) - 0.06 * taper, max(0.46 - along, along - reach));
  float wave = pow(max(0.0, sin((p_time * 2.0 - along * 0.55) * 6.2831853)), 2.0);
  vec3 rootCol = mix(c0, c2, 0.75 * wave);
  float dPad = rad - 0.47;
  vec3 padCol = mix(c1 * 0.46, c1 * 0.78, 1.0 - smoothstep(0.0, 0.47, rad));
  padCol = mix(padCol, c0, 0.2 * smoothstep(0.37, 0.47, rad));
  float dRing = abs(rad - 0.55) - 0.042;
  vec3 ringCol = mix(c0, c2, 0.3 + 0.55 * wave);
  float mPad = fill(dPad * 5.0);
  float mRoot = fill(dRoot * 5.0);
  float mRing = fill(dRing * 5.0);
  vec3 col = padCol;
  col = mix(col, rootCol, mRoot);
  col = mix(col, ringCol, mRing);
  float alpha = max(max(mPad, mRoot), mRing);
  return vec4(col, alpha);
}`,
});
