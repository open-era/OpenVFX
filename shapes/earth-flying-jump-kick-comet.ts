// Ground shapes for earth.flying-jump-kick-comet: jagged pressure fractures in a dry training mat
// and an organic tightening heel-dust ring.
import { defineShape } from '../core/define.ts';

/**
 * Jagged radial fractures opening across a dry training mat beneath a crouching fighter's heels.
 * Features angular zig-zag seams, forked splits, a fractured cross-fault and polygonal inner stress ring.
 * c0 is the main crack body, c1 the outer fracture tips, and c2 the hot inner seam glow.
 */
export const matCracks = defineShape({
  name: 'mat-cracks',
  about: 'Jagged branching floor cracks with a fractured central stress core under crouching heels.',
  params: { radius: 0.72, cracks: 8, width: 0.055, glow: 1, tighten: 0.5, bloom: 0.8 },
  thin: 'width',
  glsl: `vec4 shape(vec2 uv) {
  if (p_width <= 0.002 || p_radius <= 0.02) return vec4(c0, 0.0);
  float r = length(uv);
  float N = max(3.0, floor(p_cracks + 0.5));
  float stepA = 6.2831853 / N;
  float ang = atan(uv.y, uv.x);
  float uAng = fract(ang / 6.2831853 + 0.5 + PLAY * 0.23);
  float sector = floor(uAng * N);
  float cellFrac = fract(uAng * N) - 0.5;
  float localA = cellFrac * stepA;

  float seedA = floor(PLAY * 89.0) + 3.0;
  float seedB = floor(PLAY * 61.0) + 7.0;
  float h1 = hash21(vec2(sector + 1.0, seedA));
  float h2 = hash21(vec2(sector + 17.0, seedB));
  float h3 = hash21(vec2(sector + 31.0, seedA + seedB));

  // Piecewise jagged zig-zag deflection along radius so fractures read like dry earth / mat splits.
  float seamStart = p_radius * (0.07 + 0.08 * h3);
  float seamLen = p_radius * (0.64 + 0.34 * h1);
  float z1 = (abs(fract(r * 3.8 + h1) - 0.5) - 0.25) * 0.34;
  float z2 = (abs(fract(r * 8.4 + h2) - 0.5) - 0.25) * 0.15;
  float drift = (h3 - 0.5) * 0.2 * smoothstep(seamStart, seamLen, r);
  float offsetA = clamp((z1 + z2 + drift) * smoothstep(0.05, 0.24, r) * min(1.0, stepA * 1.3), -0.24 * stepA, 0.24 * stepA);
  float perp = abs(localA - offsetA) * max(r, 0.06);
  float taper = 1.0 - 0.72 * smoothstep(seamLen * 0.35, seamLen, r);
  float wBase = max(p_width * (0.42 + 0.75 * taper), PIXEL * 0.9);
  float dPrimary = max(perp - wBase * 0.5, max(r - seamLen, seamStart - r));

  // Angular forked split branching off mid-seam.
  float forkStart = seamLen * (0.34 + 0.15 * h2);
  float forkLen = seamLen * (0.72 + 0.22 * h1);
  float forkSign = h2 > 0.5 ? 1.0 : -1.0;
  float forkProg = clamp((r - forkStart) / max(forkLen - forkStart, 0.05), 0.0, 1.0);
  float forkJig = (abs(fract(forkProg * 2.2 + h3) - 0.5) - 0.25) * 0.12;
  float forkA = clamp(offsetA + forkSign * (forkProg * min(0.24 * stepA, 0.28) + forkJig * stepA), -0.36 * stepA, 0.36 * stepA);
  float perpFork = abs(localA - forkA) * max(r, 0.10);
  float wFork = max(p_width * 0.72 * (1.0 - 0.62 * forkProg), PIXEL * 0.8);
  float dFork = max(perpFork - wFork * 0.5, max(r - forkLen, forkStart - r));

  // Central jagged stance fault line bridging the two planted heels + fractured polygonal stress core.
  float faultHalf = p_radius * (0.28 - 0.06 * p_tighten);
  float faultKink = (abs(fract(uv.x * 4.2 + PLAY) - 0.5) - 0.25) * 0.09;
  float dFault = max(abs(uv.y - faultKink) - max(p_width * 0.52, PIXEL * 0.85), abs(uv.x) - faultHalf);

  // Faceted polygonal crack junction around the stance centre (uses cosine chord distance, never round eyes).
  float polyR = p_radius * (0.24 - 0.06 * p_tighten) * (0.86 + 0.26 * h2);
  float polyDist = r * cos(localA) - polyR;
  float dPoly = abs(polyDist) - max(p_width * 0.48, PIXEL * 0.8);
  // Break the polygon into fractured segments so it feels cracked, not a closed wheel.
  float polyGap = step(0.18, abs(cellFrac));
  float dCore = min(dFault, mix(dPoly, 1.0, polyGap * 0.55));

  float dRadial = min(dPrimary, dFork);
  float dAll = min(dRadial, dCore);

  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float keep = EDGE > 0.2 ? 1.0 : step(0.55 * px, p_width);
  float quadGuard = 1.0 - smoothstep(0.76, 0.92, r);
  float solidA = fillw(dAll, max(p_width * 2.0, 0.055)) * keep * quadGuard;

  // Warm glow emanating directly out of the seams, sector-guarded so halo never shows pie-slice edges.
  float glowAmt = clamp(p_glow, 0.0, 2.0);
  float sectorGuard = (1.0 - smoothstep(0.30, 0.49, abs(cellFrac)));
  float radHaloW = min(p_width * 1.45 + 0.028, max(r, 0.14) * stepA * 0.32);
  float radHalo = halo(max(dRadial, 0.0), radHaloW) * sectorGuard;
  float coreHalo = halo(max(dFault, 0.0), p_width * 1.8 + 0.045);
  float crackHalo = EDGE * p_bloom * min(glowAmt, 1.3) * 0.52 * max(radHalo, coreHalo) * quadGuard;

  float hearthR = p_radius * (0.34 - 0.07 * p_tighten);
  float hearthSoft = EDGE * min(glowAmt, 1.3) * 0.44 * pow(clamp(1.0 - r / max(hearthR * 1.45, 0.04), 0.0, 1.0), 1.85) * quadGuard;
  float hearthFlat = (1.0 - step(0.2, EDGE)) * step(0.15, glowAmt) * fill(r - hearthR * 0.48) * keep * quadGuard;
  float cover = max(solidA, max(crackHalo, max(hearthSoft, hearthFlat)));

  float radShare = smoothstep(p_radius * 0.22, max(p_radius * 0.88, 0.28), r);
  vec3 seamCol = mix(c0, c1, radShare);
  float hotCore = clamp(1.0 - abs(dAll) / max(p_width * 0.6, 0.005), 0.0, 1.0) * (0.45 + 0.35 * min(glowAmt, 1.35));
  float centerBias = 1.0 - smoothstep(hearthR * 0.4, hearthR * 1.25, r);
  vec3 bodyRgb = mix(seamCol, c2, clamp(hotCore * 0.52 + centerBias * 0.58, 0.0, 0.92));

  float inkD = dAll * max(1.0, 0.14 / max(p_width, 0.002));
  vec3 inkedRgb = inked(bodyRgb, inkD);
  vec3 glowRgb = mix(c1, c2, 0.42 + 0.38 * centerBias);
  vec3 finalRgb = mix(glowRgb, inkedRgb, clamp(solidA / max(cover, 0.0001), 0.0, 1.0));
  return vec4(finalRgb, cover);
}`,
});

/**
 * A tightening ground ring of loose grit and coiled stance energy around the heels.
 * Features broken grit-density swells and a crisp inner convergence line.
 * c0 paints the outer grit band, c1 the inner body, and c2 the bright inner rim.
 */
export const tightenRing = defineShape({
  name: 'tighten-ring',
  about: 'An organic, grit-textured ground ring that tightens inward toward the feet.',
  params: { radius: 0.74, width: 0.08, grit: 0.55, spin: 0, bloom: 0.78 },
  thin: 'width',
  glsl: `vec4 shape(vec2 uv) {
  if (p_width <= 0.002 || p_radius <= 0.02) return vec4(c0, 0.0);
  float r = length(uv);
  float ang = atan(uv.y, uv.x) + p_spin;
  float pSeed = PLAY * 6.2831853;
  float wave = 0.5 + 0.5 * sin(ang * 5.0 + pSeed) * cos(ang * 3.0 - pSeed * 0.7);
  float wob = (wave - 0.5) * 0.024 * p_grit;
  float localW = p_width * (0.78 + 0.44 * wave * p_grit + (1.0 - p_grit) * 0.22);

  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float keep = EDGE > 0.2 ? 1.0 : step(0.65 * px, p_width * 0.5);
  float quadGuard = 1.0 - smoothstep(0.78, 0.94, r);

  float dOuter = abs(r - (p_radius + wob)) - max(localW * 0.5, PIXEL * 0.85);
  float innerR = p_radius * 0.74;
  float innerW = max(p_width * 0.52, PIXEL * 0.75);
  float dInner = abs(r - innerR) - innerW * 0.5;
  float d = min(dOuter, dInner);

  float solidA = fillw(d, max(p_width * 2.0, 0.06)) * keep * quadGuard;
  float bloomA = EDGE * p_bloom * 0.5 * halo(max(d, 0.0), p_width * 1.9 + 0.035) * quadGuard;
  float cover = max(solidA, bloomA);

  float onInner = 1.0 - smoothstep(-0.01, 0.015, dInner - dOuter);
  float across = smoothstep(-localW * 0.5, localW * 0.5, r - (p_radius + wob));
  vec3 outerCol = mix(c1, c0, 0.32 + 0.68 * across);
  vec3 ringCol = mix(outerCol, c2, onInner * 0.75);

  float inkD = d * max(1.0, 0.22 / max(p_width, 0.002));
  vec3 inkedRgb = inked(ringCol, inkD);
  vec3 haloRgb = mix(c0, c2, 0.35);
  vec3 finalRgb = mix(haloRgb, inkedRgb, clamp(solidA / max(cover, 0.0001), 0.0, 1.0));
  return vec4(finalRgb, cover);
}`,
});
