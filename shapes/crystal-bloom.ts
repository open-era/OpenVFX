// Crystal bloom shapes: a crisp star-ring of ground frost (`frostRing`) and a radial cluster of
// faceted, branching crystal blades (`crystalBloom`) that grow longest-first, glint across
// their facets, crack along brittle seams, and fracture cleanly without flat-theme alpha ghosts.
import { defineShape } from '../core/define.ts';

/**
 * A delicate crystalline hoarfrost ring on the ground. Stays solid in flat themes (toon/pixel)
 * and vanishes by thinning `width` to 0 rather than fading alpha, so it leaves no ghosts or checkerboards.
 */
export const frostRing = defineShape({
  name: 'frost-ring',
  about: 'A jagged star-shaped ring of frost with delicate radial ice veins on the ground.',
  params: {
    radius: 0.78,
    width: 0.09,
    points: 8,
    frost: 0.55,
    veins: 1,
    bloom: 1,
    rot: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  vec2 uvr = rot2(p_rot * 6.2831853) * uv;
  float r = length(uvr);
  float ang = atan(uvr.y, uvr.x);
  float pts = max(3.0, floor(p_points + 0.5));
  float star = abs(fract(ang * pts / 6.2831853 + 0.5) - 0.5) * 2.0;
  float tip = pow(1.0 - star, 1.8);
  float ser = abs(fract(ang * pts * 2.0 / 6.2831853) - 0.5) * 2.0;

  float edgeR = p_radius * (1.0 - p_frost * 0.24 * (1.0 - tip) - p_frost * 0.06 * ser);
  float bandW = max(p_width, 0.0);
  float innerR = max(0.0, edgeR - bandW * (0.65 + 0.6 * tip));

  float dOuter = r - edgeR;
  float dInner = innerR - r;
  float dBand = max(dOuter, dInner);

  // Crisp radial crystalline frost veins pointing inward from the rim.
  float sector = 6.2831853 / pts;
  float aMod = abs(mod(ang + sector * 0.5, sector) - sector * 0.5);
  float veinW = bandW * 0.22 * p_veins;
  float dVein = max(r * sin(min(aMod, 1.5707)) - veinW, max(r - edgeR * 0.96, p_radius * 0.22 - r));
  float hasVein = step(0.004, veinW);
  float d = min(dBand, dVein + (1.0 - hasVein) * 2.0);

  // Clean cutoff when thinned away so flat themes never leave hairlines or dots (matches solidRing's 1.5 px rule).
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float alive = step(max(0.01, px * 1.6), bandW) * step(0.02, p_radius);
  float solidCov = fill(d) * alive;

  // Soft icy glow around the frost rim on soft-edged themes only, faded cleanly inside the quad.
  float edgeFade = 1.0 - smoothstep(0.85, 0.98, r);
  float softGlow = EDGE * p_bloom * alive * edgeFade * (
    0.42 * halo(max(dBand, 0.0), bandW * 1.4 + 0.05) +
    0.16 * fill(dOuter) * smoothstep(0.0, max(edgeR, 0.01), r)
  );
  float cov = max(solidCov, softGlow);

  // c2 deeper secondary inner frost, c0 primary icy frost rim, c1 bright core frost edge & veins.
  float radialT = clamp((r - innerR) / max(edgeR - innerR, 0.001), 0.0, 1.0);
  vec3 bodyCol = mix(c2, c0, smoothstep(0.08, 0.72, radialT));
  float rimBright = smoothstep(0.7, 1.0, radialT) * 0.55 + hasVein * (1.0 - smoothstep(-0.01, 0.015, dVein)) * 0.45;
  vec3 col = mix(bodyCol, c1, clamp(rimBright, 0.0, 1.0));

  float inkD = d * max(1.0, 0.14 / max(bandW * 0.5, 0.001));
  vec3 shaded = mix(c0, inked(col, inkD), clamp(solidCov / max(cov, 0.0001), 0.0, 1.0));
  return vec4(shaded, cov);
}`,
});

/**
 * A radial star-shaped cluster of faceted crystal blades that grow outward from the origin
 * (longest arms first), sprout angled side crystals as they extend, catch a specular glint
 * across their facets, show bright brittle cracks, and fracture outward to zero without alpha ghosts.
 */
export const crystalBloom = defineShape({
  name: 'crystal-bloom',
  about: 'Radial faceted crystal shards with sprouting side crystals, glint sweep, and brittle fracture.',
  params: {
    radius: 0.78,
    crystals: 8,
    width: 0.11,
    branches: 1,
    grow: 1,
    glint: 0,
    crack: 0,
    fracture: 0,
    tier: 0,
    rot: 0,
    bloom: 1,
    lift: 0,
  },
  glsl: `float sdCrystal(vec2 q, float len, float w) {
  float L = max(len, 0.0001);
  float W = max(w, 0.0001);
  float xS = L * 0.56;
  float baseW = W * 0.42;
  float dBase = -q.x;
  float ay = abs(q.y);
  vec2 e1 = normalize(vec2(xS, W - baseW));
  vec2 n1 = vec2(-e1.y, e1.x);
  float dFlank = dot(vec2(q.x, ay - baseW), n1);
  vec2 e2 = normalize(vec2(L - xS, -W));
  vec2 n2 = vec2(-e2.y, e2.x);
  float dTip = dot(vec2(q.x - L, ay), n2);
  return max(dBase, max(dFlank, dTip));
}

vec4 shape(vec2 uv) {
  // Rotate uv into the cluster's local frame so polar sector indices and blade axes always match.
  vec2 uvr = rot2(p_rot * 6.2831853) * uv;
  float r = length(uvr);
  float ang = atan(uvr.y, uvr.x);
  float n = max(3.0, floor(p_crystals + 0.5));
  float sector = 6.2831853 / n;
  float k0 = floor(ang / sector + 0.5);

  float intact = clamp(1.0 - p_fracture, 0.0, 1.0);
  float gap = p_fracture * 0.12;
  float overlap = 0.08 * (1.0 - smoothstep(0.0, 0.16, p_fracture));
  float seedKey = floor(SEED * 97.0) + p_tier * 13.0;

  float bestD = 2.0;
  float bestFacet = 0.5;
  float bestRidge = 0.0;
  float bestCrack = 0.0;

  // Check nearest sector and both neighbours so angled side crystals never clip at sector edges.
  for (int o = -1; o <= 1; o++) {
    float k = k0 + float(o);
    float kWrap = mod(mod(k, n) + n, n);
    float h1 = hash21(vec2(kWrap, seedKey));
    float h2 = hash21(vec2(kWrap + 19.3, seedKey + 7.1));

    float aCenter = k * sector + (h2 - 0.5) * sector * 0.14;
    vec2 dir = vec2(cos(aCenter), sin(aCenter));

    // Alternating major and minor crystal lengths; longest shards shoot out first.
    // When p_lift > 0 (angled-upward inner crown), upper blades reach taller for 2.5D bloom depth.
    float worldY = sin(aCenter + p_rot * 6.2831853);
    float upBias = 1.0 + p_lift * (0.26 * worldY - 0.12);
    float major = 1.0 - 0.34 * fract(kWrap * 0.5 + 0.01);
    float lenFactor = clamp(major * (0.86 + 0.14 * h1) * upBias, 0.38, 1.04);
    float delay = (1.0 - min(1.0, lenFactor)) * 0.45;
    float armGrow = clamp((p_grow - delay) / max(1.0 - delay, 0.18), 0.0, 1.0);
    float armEase = 1.0 - (1.0 - armGrow) * (1.0 - armGrow);

    float armLen = p_radius * lenFactor * armEase;
    float armW = p_width * (0.82 + 0.30 * major) * clamp(armGrow * 1.8, 0.0, 1.0);

    vec2 local = vec2(dot(uvr, dir), dot(uvr, vec2(-dir.y, dir.x)));

    // Brittle fracture seam across the crystal shaft.
    float crackX = armLen * (0.45 + 0.07 * h2) + 0.02 * sin(local.y * 44.0 + kWrap * 2.3);
    float erode = (1.0 - intact) * armW * 1.28;
    float dBase = max(sdCrystal(local, armLen, armW), local.x - crackX - overlap) + erode;
    vec2 qOut = local - vec2(gap * (0.85 + 0.35 * h1), 0.0);
    float dOuter = max(sdCrystal(qOut, armLen, armW), crackX - overlap - qOut.x) + erode;
    float dMain = min(dBase, dOuter) + (1.0 - step(0.015, armLen)) * 2.0;

    // Smaller angled side crystals sprouting from both flanks as the main shard grows.
    float sideGrow = clamp((armGrow - 0.25) / 0.75, 0.0, 1.0);
    float sideEase = 1.0 - (1.0 - sideGrow) * (1.0 - sideGrow);
    float sLen = armLen * (0.36 + 0.10 * h2) * p_branches * sideEase;
    float sW = armW * 0.54 * clamp(sideGrow * 1.9, 0.0, 1.0);
    float sSign = local.y >= 0.0 ? 1.0 : -1.0;
    vec2 qsBase = vec2(local.x - armLen * (0.34 + 0.05 * h1) - gap * 0.65, abs(local.y) - armW * 0.28);
    vec2 qs = rot2(0.62) * qsBase;
    float dSide = sdCrystal(qs, sLen, sW) + (1.0 - intact) * sW * 1.35 + (1.0 - step(0.015, sLen)) * 2.0;

    float dArm = min(dMain, dSide);
    float pick = step(dArm, bestD);
    float isSide = step(dSide, dMain);

    // Crisp 3D facet split along each crystal spine: lit facet vs deeper shaded facet.
    float spineY = mix(local.y, qs.y * sSign, isSide);
    float spineW = mix(armW, sW, isSide);
    float facetSide = smoothstep(-spineW * 0.08, spineW * 0.08, spineY);
    float ridge = 1.0 - smoothstep(0.0, max(spineW * 0.24, 0.008), abs(mix(local.y, qs.y, isSide)));
    float crackLine = p_crack * (1.0 - isSide) * (1.0 - smoothstep(0.0, max(0.018, PIXEL * 0.9), abs(local.x - crackX)));

    bestD = mix(bestD, dArm, pick);
    bestFacet = mix(bestFacet, facetSide, pick);
    bestRidge = mix(bestRidge, ridge, pick);
    bestCrack = mix(bestCrack, crackLine, pick);
  }

  // Faceted central crystal hub where the shards fuse together at the origin.
  float hubGrow = clamp(p_grow * 2.4, 0.0, 1.0);
  float hubR = p_width * 1.05 * hubGrow * intact;
  float hubStar = abs(fract(ang * n / 6.2831853) - 0.5) * 2.0;
  float dHub = r - hubR * (0.78 + 0.30 * (1.0 - hubStar)) + (1.0 - step(0.012, hubR)) * 2.0;
  float pickHub = step(dHub, bestD);
  bestD = mix(bestD, dHub, pickHub);
  bestFacet = mix(bestFacet, 0.55 + 0.45 * (1.0 - hubStar), pickHub);
  bestRidge = mix(bestRidge, 1.0 - smoothstep(0.0, max(hubR * 0.75, 0.01), r), pickHub);

  float alive = step(0.01, p_grow) * step(0.01, intact);
  float solidCov = fill(bestD) * alive;

  // Soft icy glow around the cluster on soft themes only, faded cleanly before the quad border.
  float edgeFade = 1.0 - smoothstep(0.84, 0.98, r);
  float softHalo = EDGE * p_bloom * alive * edgeFade * 0.36 * halo(max(bestD, 0.0), 0.09);
  float cov = max(solidCov, softHalo);

  // Diagonal specular glint sweep across the crystal facets during the hold phase.
  float sweepPos = p_glint * 2.4 - 1.2;
  float sheenRaw = exp(-pow(abs((dot(uv, vec2(0.7071, 0.7071)) - sweepPos) * 5.4), 2.0)) * step(0.001, p_glint) * step(p_glint, 0.999);
  float sheen = mix(step(0.40, sheenRaw), sheenRaw, EDGE);

  // High-contrast crystal facets: shaded facet c2 (secondary), lit facet c0 (primary), ridge/glint/crack c1 (core).
  vec3 facetCol = mix(c2, c0, 0.05 + 0.95 * bestFacet);
  float tipLight = smoothstep(0.32, 0.9, r / max(p_radius, 0.01));
  facetCol = mix(facetCol, c1, clamp(bestRidge * 0.50 + tipLight * 0.24 * bestFacet + sheen * 0.92 + bestCrack * 0.96, 0.0, 1.0));

  float inkD = bestD * max(1.0, 0.08 / max(p_width * intact, 0.001));
  vec3 haloCol = mix(c2, c0, 0.5);
  vec3 shaded = mix(haloCol, inked(facetCol, inkD), clamp(solidCov / max(cov, 0.0001), 0.0, 1.0));
  return vec4(shaded, cov);
}`,
});
