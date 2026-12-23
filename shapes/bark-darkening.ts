import { defineShape } from '../core/define.ts';

/** Furrowed tree trunk bark section with organic anastomosing bark plates, creeping darkening stain, deepening crevices and receding sunlit sheen. */
export const barkDarkening = defineShape({
  name: 'bark-darkening',
  about: 'A furrowed vertical section of tree bark with irregular bark plates and knot grain that slowly darkens behind a creeping stain front.',
  params: {
    coat: 0,
    width: 0.62,
    ridges: 7.0,
    front: 0.04,
    darkness: 0.78,
    edgeNoise: 0.16,
    patchiness: 0.62,
    sheen: 1.0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float playPhase = PLAY * 6.2831853;
  float sway = 0.036 * sin(uv.y * 2.4 + playPhase * 0.6) + (PLAY - 0.5) * 0.045 * uv.y;
  float x = uv.x - sway;

  // Natural tree trunk silhouette: flared root base, gentle upward taper, and an organic side burl.
  float flare = 1.0 + 0.18 * (1.0 - smoothstep(-0.76, -0.12, uv.y)) - 0.08 * smoothstep(0.18, 0.76, uv.y);
  float burlSide = PLAY < 0.5 ? 1.0 : -1.0;
  float burl = exp(-pow(abs((uv.y - 0.18) * 5.4), 2.0)) * smoothstep(0.0, 0.34, x * burlSide) * 0.095;
  float halfW = p_width * 0.68 * flare + burl;

  // Slightly curved cylindrical trunk ends and rough stepped bark edge profile.
  float nx = clamp(x / max(halfW, 0.1), -1.0, 1.0);
  float cylCurve = (1.0 - nx * nx) * 0.058;
  float sideRough = (vnoise(vec2(uv.y * 6.4 + PLAY * 4.0, x * 2.6 + 3.1)) - 0.5) * 0.058;
  float endRough = (vnoise(vec2(x * 7.8 + PLAY * 3.0, uv.y * 2.8 + 5.2)) - 0.5) * 0.052;
  float ySpan = 0.72 + cylCurve;
  vec2 boxP = abs(vec2(x, uv.y)) - vec2(max(halfW - 0.055, 0.12), ySpan - 0.055);
  float dBase = length(max(boxP, vec2(0.0))) + min(max(boxP.x, boxP.y), 0.0) - 0.055;
  float dTrunk = dBase + sideRough + endRough * smoothstep(0.42, 0.76, abs(uv.y));

  // Cylindrical trunk lighting (warm upper-left sun bias, natural side falloff).
  float cyl = sqrt(max(1.0 - nx * nx * 0.68, 0.18));
  float sunSide = clamp(0.76 - nx * 0.28, 0.36, 1.05);

  // Organic bark knot whorl deflecting surrounding bark grain.
  vec2 knotPos = vec2((PLAY - 0.5) * halfW * 0.45, (fract(PLAY * 3.7) - 0.5) * 0.36);
  vec2 dk = vec2(x, uv.y) - knotPos;
  float knotR = length(vec2(dk.x * 1.55, dk.y));
  float knotPush = exp(-knotR * knotR * 26.0) * 0.12;
  float warpedX = x + (dk.x / max(knotR + 0.08, 0.08)) * knotPush;
  float knotRing = (1.0 - smoothstep(0.045, 0.16, knotR)) * (0.5 + 0.5 * sin(knotR * 46.0));

  // Anastomosing organic bark fissures and chunky diamond plates (no uniform parallel stripes).
  float scaleR = p_ridges * 0.82;
  vec2 wCoord = vec2(warpedX * scaleR, uv.y * scaleR * 0.32) + vec2(PLAY * 5.0 + 1.7, PLAY * 3.0 + 2.3);
  float warpA = vnoise(wCoord * 0.85 + vec2(2.1, 4.7)) - 0.5;
  float warpB = vnoise(wCoord * 1.45 - vec2(3.3, 1.9)) - 0.5;
  vec2 barkP = wCoord + vec2(warpA * 1.35, warpB * 0.52);

  float n1 = vnoise(barkP);
  float n2 = vnoise(barkP * vec2(1.9, 1.45) + vec2(4.3, 1.7));
  float n3 = vnoise(barkP * vec2(3.4, 2.3) - vec2(1.8, 5.1));
  float crack1 = 1.0 - smoothstep(0.0, 0.22, abs(n1 - 0.5));
  float crack2 = 1.0 - smoothstep(0.0, 0.17, abs(n2 - 0.5));
  float lenticel = (1.0 - smoothstep(0.0, 0.08, abs(vnoise(vec2(warpedX * 4.2 + PLAY * 2.0, uv.y * 14.5 + 3.1)) - 0.5))) * 0.24;

  float furrow = clamp(crack1 * 0.78 + crack2 * 0.45 + knotRing * 0.28, 0.0, 1.0);
  float plateHeight = clamp(1.0 - crack1 * 0.8 - crack2 * 0.36 + (n3 - 0.5) * 0.28 - lenticel * 0.4, 0.0, 1.0);
  float plateVar = vnoise(floor(barkP * 1.4) * 0.65 + vec2(PLAY * 3.0, 1.1));

  // Slow creeping darkening front rising up the trunk, fingering ahead along the deep bark crevices.
  float sHeight = clamp((uv.y + 0.78) / 1.56, 0.0, 1.0);
  float creepNoise = vnoise(vec2(x * 6.8 + PLAY * 4.0, uv.y * 5.8 - PLAY * 3.0)) - 0.5;
  float furrowLead = furrow * (0.09 + 0.42 * p_edgeNoise);
  float frontEdge = p_front + creepNoise * p_edgeNoise * 1.15 + furrowLead;
  float softSpan = mix(0.028, 0.095, clamp(EDGE, 0.0, 1.0));
  float darkened = smoothstep(frontEdge + softSpan, frontEdge - softSpan, sHeight);

  // Coat 0: furrowed tree trunk bark surface (object part; visibly darkens behind the creeping front).
  if (p_coat < 0.5) {
    float texShade = (0.8 + 0.22 * plateHeight + 0.12 * (plateVar - 0.5)) * (0.66 + 0.4 * cyl * sunSide);
    vec3 litBark = mix(c0 * 1.06, c1 * 0.88, clamp(furrow * 0.62 + lenticel * 0.32 + (1.0 - plateVar) * 0.18, 0.0, 1.0));
    litBark *= texShade;
    litBark = mix(litBark, c2, 0.2 * smoothstep(0.72, 0.96, plateHeight) * smoothstep(0.45, 0.95, cyl));

    // Deeply darkened weathered bark behind the creeping front: clear drop in luminance while preserving rich role hue.
    float dim = 1.0 - p_darkness * 0.54;
    vec3 darkBark = mix(c1 * (0.72 * dim), c0 * (0.56 * dim), 0.22 + 0.44 * plateHeight);
    darkBark *= (0.76 + 0.28 * plateHeight) * (0.72 + 0.32 * cyl);
    darkBark *= 1.0 - 0.24 * furrow;

    vec3 barkCol = mix(litBark, darkBark, darkened * p_darkness);
    return vec4(inked(barkCol, dTrunk), fillw(dTrunk, 0.16));
  }

  // Coat 1: creeping darkening stain film and mottled dark patina clinging to the bark plates (no interior ink).
  if (p_coat < 1.5) {
    float blotchA = vnoise(vec2(x * 8.2 + PLAY * 6.0, uv.y * 6.8 - PLAY * 2.5));
    float blotchB = vnoise(vec2(x * 15.0 - PLAY * 3.0, uv.y * 12.0 + PLAY * 4.5));
    float blotch = (blotchA * 0.62 + blotchB * 0.38) * 0.68 + (1.0 - plateHeight * 0.55) * 0.32;
    float frontDist = sHeight - frontEdge;

    // Irregular active creeping stain front band where fresh bark is actively darkening.
    float bandHalf = 0.056 + 0.036 * p_edgeNoise;
    float dWave = abs(frontDist + 0.022) - bandHalf;

    // Weathered darkening patches and bark-plate blotches trailing behind the front.
    float dBehind = frontDist + 0.014;
    float thresh = 0.62 - 0.34 * p_patchiness - 0.1 * p_darkness;
    float dBlotch = max(dBehind, (thresh - blotch) * 0.22);

    float dStain = max(min(dWave, dBlotch), dTrunk + 0.016);
    float edgeLip = 1.0 - smoothstep(0.0, 0.055, abs(frontDist));
    float dim = 1.0 - p_darkness * 0.36;
    float barkRelief = (0.76 + 0.28 * plateHeight) * (0.78 + 0.26 * cyl) * (1.0 - 0.22 * furrow);

    vec3 bodyCol = mix(c0 * (0.76 * dim), c2 * (0.58 * dim), smoothstep(0.45, 0.82, blotchA) * 0.42);
    bodyCol = mix(bodyCol, c1 * (0.86 * dim), smoothstep(0.52, 0.84, blotchB) * 0.68);
    vec3 waveCol = mix(c0 * 0.78, c1 * 0.96, 0.48 + 0.48 * edgeLip);
    vec3 stainCol = mix(bodyCol, waveCol, step(dWave, dBlotch)) * barkRelief;
    return vec4(stainCol, fillw(dStain, 0.068));
  }

  // Coat 2: deepening vertical bark crevices and creeping dark veins racing slightly ahead of the stain.
  if (p_coat < 2.5) {
    float fisAhead = sHeight - (frontEdge + 0.16 + 0.09 * p_edgeNoise);
    float fisCut = 0.62 - furrow - 0.07 * p_patchiness;
    float dFis = max(max(fisCut * 0.14, fisAhead * 0.52), dTrunk + 0.02);

    // Shadowed bark fissures behind the front, with a creeping accent seam along the active front.
    float tipZone = 1.0 - smoothstep(0.0, 0.18, abs(sHeight - (frontEdge + 0.05)));
    float dim = 1.0 - p_darkness * 0.42;
    vec3 deepCrevice = mix(c1 * (0.64 * dim), c2 * (0.48 * dim), 0.3);
    vec3 creepTip = mix(c0 * 0.92, c1 * 0.72, 0.32);
    vec3 fisCol = mix(deepCrevice, creepTip, 0.36 + 0.58 * tipZone);
    return vec4(fisCol, fillw(dFis, 0.046));
  }

  // Coat 3: narrow, broken sunlit bark-ridge edge highlights ahead of the front that shrink away as darkness climbs.
  float ahead = (frontEdge - 0.01) - sHeight;
  float fineRidge = 0.5 + 0.5 * sin(barkP.x * 6.2 + n3 * 3.0);
  float sunMask = smoothstep(-0.2, 0.75, -nx + 0.25);
  float crestCut = (0.87 - 0.09 * p_sheen) - plateHeight * (0.72 + 0.28 * fineRidge) + (0.58 - sunMask) * 0.28;
  float breakUp = (n3 - 0.5) * 0.2;
  float dCrests = max(crestCut * 0.14 + breakUp * 0.08, ahead * 0.6);

  // Crisp subtle damp-edge beads right along the creeping darkening front.
  float frontBand = abs(sHeight - frontEdge - 0.008) - 0.025;
  float beadGate = (0.6 - plateHeight) * 0.14;
  float dBeads = max(frontBand, beadGate);

  float dSheen = max(min(dCrests, dBeads), dTrunk + 0.028);
  vec3 hiCol = mix(c0 * 0.9, c2 * 0.94, 0.42);
  hiCol = mix(hiCol, c1 * 0.96, step(dBeads, dCrests) * 0.78);
  return vec4(hiCol, fillw(dSheen, 0.032));
}`,
});
