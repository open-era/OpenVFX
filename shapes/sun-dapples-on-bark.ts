import { defineShape } from '../core/define.ts';

// A vertical tree trunk covered in long furrowed bark plates, with a side-lit rim, lichen flecks, raised lips and a
// knot. The silhouette formula is mirrored in sun-dapple-patch so sunlight patches are clipped to the bark.
export const barkTrunk = defineShape({
  name: 'dapple-bark-trunk',
  about: 'A vertical strip of tree trunk with furrowed bark plates, raised lips, lichen flecks and a knot.',
  params: { grain: 6, phase: 0, flat: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float seed = p_phase * 6.2831853;
  float flatM = p_flat;
  float rough = vnoise(uv * vec2(4.6, 5.4) + seed);
  float rough2 = vnoise(uv * vec2(12.0, 13.0) - seed - PLAY * 2.1);
  // A gently wavering trunk edge with slightly tapered ends, so it does not read as a rectangle.
  float sideWob = 0.04 * sin(uv.y * 2.6 + p_phase * 5.0) + 0.035 * (rough - 0.5);
  float taper = 1.0 - 0.10 * smoothstep(0.45, 1.0, abs(uv.y));
  float edgeX = 0.86 * taper + sideWob;
  float edgeY = 0.90 - 0.05 * uv.x * uv.x;
  float dEdge = max(abs(uv.x) - edgeX, abs(uv.y) - edgeY);
  // Furrows run up the trunk, wandering irregularly and breaking into plate segments instead of even stripes.
  float warp = 0.13 * (vnoise(vec2(uv.x * 1.5, uv.y * 1.7 + seed)) - 0.5)
    + 0.055 * sin(5.1 * uv.y + p_phase * 6.0) + 0.025 * sin(11.3 * uv.y - p_phase * 4.4);
  float flow = uv.x + warp * mix(1.0, 0.45, flatM);
  float widths = 0.075 * (vnoise(vec2(uv.y * 1.3 + 4.0, flow * 2.6 + seed)) - 0.5);
  float band = (flow + widths) * p_grain;
  float cell = floor(band);
  float t = fract(band);
  float facetSoft = vnoise(vec2(cell * 1.9 + seed, cell * 2.7 + 0.3 * uv.y));
  float facet = mix(facetSoft, 0.4 + 0.45 * hash21(vec2(cell + 3.0, seed)), flatM);
  // Each plate breaks into chunks along the height.
  float chunk = hash21(vec2(cell * 1.7, floor(uv.y * 4.6 + 0.7 * cell) + seed));
  float seg = mix(vnoise(vec2(cell * 2.6 + seed, uv.y * 3.1 + cell * 1.4)), chunk, flatM);
  float lipT = abs(t - 0.5) * 2.0;
  float s = mix(0.15, 0.035, flatM);
  float groove = smoothstep(0.76 - s, 0.95 + s, lipT);
  // Furrows break up along the height so they never read as continuous lines.
  float runV = vnoise(vec2(cell * 2.1 + seed, uv.y * 2.2 + cell * 0.7));
  float run = mix(0.22 + 0.78 * smoothstep(0.22, 0.54, runV), step(0.42, runV), flatM);
  groove *= run;
  float lip = smoothstep(0.66 - s, 0.68 + s, lipT) * (1.0 - smoothstep(0.80 - s, 0.82 + s, lipT));
  float lipMask = smoothstep(0.58 - s * 1.2, 0.58 + s * 1.2, vnoise(vec2(cell * 1.8 + seed, uv.y * 3.9 + cell * 1.5)));
  float lichen = smoothstep(0.62 - s, 0.62 + s, vnoise(uv * vec2(4.4, 2.8) + seed * 1.7)) * smoothstep(0.44 - s * 0.8, 0.44 + s * 0.8, vnoise(uv * vec2(8.2, 5.4) - seed));
  float fine = 0.5 + 0.5 * sin(band * 9.0 + 3.0 * rough2);
  fine = mix(fine, 0.5, flatM);
  // One knot bending the grain around rings.
  vec2 kp = vec2(-0.30 + 0.18 * sin(seed * 1.3), 0.32 * sin(seed * 0.9 + 1.1));
  float kd = length((uv - kp) * vec2(1.5, 0.95));
  float knot = 1.0 - smoothstep(0.035, 0.21, kd);
  float rings = 0.5 + 0.5 * sin(kd * 44.0 + 3.0 * rough);
  // Shade the plates against the deep grooves, keeping the bark darker than the sunlight on it.
  float shade = 0.44 + 0.34 * (1.0 - groove) * (0.55 + 0.45 * facet);
  float bodyMix = clamp(0.28 + 0.40 * (1.0 - groove) * facet + 0.32 * (seg - 0.5), 0.0, 1.0);
  bodyMix = mix(bodyMix, floor(bodyMix * 3.0 + 0.5) / 3.0, flatM);
  vec3 wood = mix(c1, c0 * 0.94, bodyMix);
  // Flat themes take whole masks so a complementary accent never mixes down to grey.
  float lipW = lip * lipMask;
  float lichW = lichen * (0.45 + 0.55 * (1.0 - groove));
  float accentW = max(lipW, lichW);
  accentW = mix(accentW, step(0.45, accentW), flatM);
  wood = mix(wood, c2, mix(0.85, 1.0, flatM) * accentW);
  wood *= shade * (0.86 + 0.16 * facet) * (0.92 + 0.14 * fine);
  wood *= 1.0 - 0.80 * groove;
  float knotW = knot * 0.78;
  knotW = mix(knotW, step(0.35, knot) * 0.85, flatM);
  wood = mix(wood, mix(c1 * 0.34, c0, 0.35 + 0.45 * rings) * (0.5 + 0.5 * rings), knotW);
  // A soft rim light on the side that catches the sun.
  float rim = (1.0 - smoothstep(0.0, 0.05, abs(dEdge + 0.06))) * smoothstep(-0.1, 0.6, uv.x * 0.6 + uv.y * 0.5);
  float rimW = rim * smoothstep(0.35, 0.7, rough);
  rimW = mix(rimW, step(0.45, rimW), flatM);
  wood = mix(wood, c0, 0.35 * rimW);
  return vec4(inked(wood, dEdge), fillw(dEdge, 0.3));
}`,
});

// A field of flickering, drifting sun patches clipped to the trunk's silhouette. Each layer draws up to eight
// patches from a low-discrepancy scatter, so any count from one to eight stays spread over the bark. The pattern is
// periodic in U, so the loop closes exactly; PLAY and p_phase keep plays apart, never SEED, which changes each period.
export const sunDapple = defineShape({
  name: 'sun-dapple-patch',
  about: 'Irregular sunlit patches with hot cores and soft halos, flickering and drifting across a bark texture.',
  params: { count: 4, offsetX: 0, offsetY: 0, size: 0.3, flicker: 0.7, cycles: 2, driftX: 0.15, driftY: 0.05, phase: 0, halo: 1, shift: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float soft = smoothstep(0.2, 0.5, EDGE);
  float sd = p_phase * 6.2831853;
  float rough = vnoise(uv * vec2(4.6, 5.4) + sd);
  float sideWob = 0.04 * sin(uv.y * 2.6 + p_phase * 5.0) + 0.035 * (rough - 0.5);
  float taper = 1.0 - 0.10 * smoothstep(0.45, 1.0, abs(uv.y));
  float edgeX = 0.86 * taper + sideWob;
  float edgeY = 0.90 - 0.05 * uv.x * uv.x;
  float dEdge = max(abs(uv.x) - edgeX, abs(uv.y) - edgeY);
  float mask = fillw(dEdge, 0.28);
  // Round working coordinates in units of the trunk half-width, so patches stay round on a tall trunk.
  vec2 q = vec2(uv.x, uv.y / max(ASPECT, 0.001));
  float bestA = 0.0;
  float bestT = 1.0;
  for (int i = 0; i < 8; ++i) {
    float n = float(i);
    if (n < p_count) {
      float h1 = hash21(vec2(n + 1.7, p_phase * 17.0 + p_shift * 3.1));
      float h2 = hash21(vec2(n + 5.3, p_phase * 11.0 + p_shift * 5.7));
      float h3 = hash21(vec2(n + 9.1, p_phase * 7.0 + p_shift *2.3));
      vec2 center = vec2(
        fract(p_offsetX + n * 0.7548777) * 1.66 - 0.83,
        fract(p_offsetY + n * 0.5698403) * 2.86 - 1.43
      );
      center += vec2((h1 - 0.5) * 0.10, (h2 - 0.5) * 0.16);
      float ph = h2 * 6.2831853 + center.x * 1.6 + center.y * 0.5;
      float ft = U * p_cycles + ph / 6.2831853;
      float f = 0.62 * sin(6.2831853 * ft) + 0.24 * sin(12.5663706 * ft + h3 * 3.0) + 0.14 * sin(18.8495559 * ft - h3 * 5.0);
      float open = clamp(1.0 - p_flicker * 0.5 * (1.0 - f), 0.0, 1.0);
      center.x += p_driftX * sin(6.2831853 * U + h2 * 6.2831853);
      center.y += p_driftY * cos(6.2831853 * U + h3 * 6.2831853);
      float sz = p_size * (0.62 + 0.70 * h1);
      float reach = sz * (0.38 + 0.62 * open);
      vec2 rel = q - center;
      float r = length(rel);
      vec2 dir = rel / max(r, 0.0001);
      float ang = atan(rel.y, rel.x);
      // An organic, lopsided outline from noise around the rim, gently breathing with the loop.
      float wob = 0.80 + 0.24 * (vnoise(dir * 1.9 + vec2(h1 * 7.0, h2 * 7.0)) - 0.5)
        + 0.07 * sin(2.0 * ang + h3 * 6.2831853 + 6.2831853 * U);
      reach *= wob;
      float d = r - reach;
      float dn = d / max(reach, 0.001);
      float aFlat = step(d, 0.0) * step(0.14, open);
      float body = 1.0 - smoothstep(-0.10, 0.04, dn);
      float bloom = EDGE * p_halo * 0.22 * halo(max(d, 0.0), 0.22 * reach);
      float aSoft = max(body, bloom) * open;
      float a = mix(aFlat, aSoft, soft);
      if (a > bestA) {
        bestA = a;
        bestT = clamp(r / max(reach, 0.001), 0.0, 1.0);
      }
    }
  }
  vec3 softCol = mix(c0, c1, smoothstep(0.05, 0.72, bestT));
  softCol = mix(softCol, c2, 0.55 * smoothstep(0.50, 1.0, bestT));
  vec3 flatCol = mix(mix(c0, c1, step(0.52, bestT)), c2, step(0.74, bestT));
  vec3 col = mix(flatCol, softCol, soft);
  return vec4(col, bestA * mask);
}`,
});
