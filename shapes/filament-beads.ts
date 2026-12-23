import { defineShape } from '../core/define.ts';

/** Dark curving filament with sequential glossy beads budding and swelling along its length. */
export const filamentBeads = defineShape({
  name: 'filament-beads',
  about: 'A dark organic filament with glossy spherical beads budding and growing sequentially along its curving strand and side shoots.',
  params: {
    coat: 0,
    beads: 7,
    beadSize: 0.102,
    thickness: 0.042,
    bend: 0.24,
    branches: 0.55,
    progress: 0.0,
    recede: 1.0,
    sheen: 1.0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float playPhase = PLAY * 6.2831853;
  float skew = (PLAY - 0.5) * 0.14;
  float bend = p_bend;
  float recede = clamp(p_recede, 0.0, 1.0);
  if (recede < 0.01) {
    return vec4(0.0);
  }

  // Graceful sweeping S-curve filament centreline across x in [-0.76, 0.76].
  float x = uv.x;
  float yc = bend * sin(x * 3.1 + playPhase * 0.45 + 0.55)
    + bend * 0.20 * cos(x * 6.1 - playPhase * 0.45)
    + x * skew;
  float slope = bend * 3.1 * cos(x * 3.1 + playPhase * 0.45 + 0.55)
    - bend * 0.20 * 6.1 * sin(x * 6.1 - playPhase * 0.45)
    + skew;
  float perp = (uv.y - yc) / sqrt(1.0 + slope * slope);
  float dxEnd = max(abs(x) - 0.76, 0.0);

  float sMain = clamp((x + 0.76) / 1.52, 0.0, 1.0);
  float bodyTaper = mix(1.08, 0.64, sMain) * smoothstep(0.0, 0.06, sMain) * (1.0 - smoothstep(0.92, 1.0, sMain));
  float filScale = smoothstep(0.0, 0.62, recede);
  float rMain = p_thickness * (0.42 + 0.66 * bodyTaper) * filScale;
  if (PIXEL > 0.0 && filScale > 0.24) {
    rMain = max(rMain, PIXEL * 0.68);
  }
  float dMain = length(vec2(perp, dxEnd)) - rMain;

  // Two graceful dark side filaments curving cleanly away from the main strand when p_branches > 0.
  float brLen = p_branches;
  float dBr1 = 10.0;
  float dBr2 = 10.0;
  vec2 brTip1 = vec2(-0.28, 0.0);
  vec2 brTip2 = vec2(0.22, 0.0);
  vec2 brDir1 = vec2(0.35, 0.94);
  vec2 brDir2 = vec2(0.35, -0.94);

  if (brLen > 0.01) {
    float x1 = -0.30;
    float y1 = bend * sin(x1 * 3.1 + playPhase * 0.45 + 0.55)
      + bend * 0.20 * cos(x1 * 6.1 - playPhase * 0.45)
      + x1 * skew;
    float sl1 = bend * 3.1 * cos(x1 * 3.1 + playPhase * 0.45 + 0.55)
      - bend * 0.20 * 6.1 * sin(x1 * 6.1 - playPhase * 0.45)
      + skew;
    vec2 t1 = normalize(vec2(1.0, sl1));
    vec2 up1 = vec2(-t1.y, t1.x);
    vec2 a1 = vec2(x1, y1);
    brDir1 = normalize(t1 * 0.28 + up1 * 0.96);
    vec2 ba1 = brDir1 * (0.42 * brLen);
    float h1 = clamp(dot(uv - a1, ba1) / max(dot(ba1, ba1), 1e-4), 0.0, 1.0);
    vec2 bow1 = vec2(-brDir1.y, brDir1.x);
    vec2 pt1 = a1 + ba1 * h1 + bow1 * (0.055 * brLen * sin(h1 * 3.14159));
    float r1 = p_thickness * mix(0.68, 0.30, h1) * filScale;
    if (PIXEL > 0.0 && filScale > 0.22) {
      r1 = max(r1, PIXEL * 0.58);
    }
    dBr1 = length(uv - pt1) - r1;
    brTip1 = a1 + ba1 * 0.78 + bow1 * (0.055 * brLen * sin(0.78 * 3.14159));

    float x2 = 0.22;
    float y2 = bend * sin(x2 * 3.1 + playPhase * 0.45 + 0.55)
      + bend * 0.20 * cos(x2 * 6.1 - playPhase * 0.45)
      + x2 * skew;
    float sl2 = bend * 3.1 * cos(x2 * 3.1 + playPhase * 0.45 + 0.55)
      - bend * 0.20 * 6.1 * sin(x2 * 6.1 - playPhase * 0.45)
      + skew;
    vec2 t2 = normalize(vec2(1.0, sl2));
    vec2 dn2 = vec2(t2.y, -t2.x);
    vec2 a2 = vec2(x2, y2);
    brDir2 = normalize(t2 * 0.30 + dn2 * 0.95);
    vec2 ba2 = brDir2 * (0.40 * brLen);
    float h2 = clamp(dot(uv - a2, ba2) / max(dot(ba2, ba2), 1e-4), 0.0, 1.0);
    vec2 bow2 = vec2(brDir2.y, -brDir2.x);
    vec2 pt2 = a2 + ba2 * h2 + bow2 * (0.052 * brLen * sin(h2 * 3.14159));
    float r2 = p_thickness * mix(0.64, 0.28, h2) * filScale;
    if (PIXEL > 0.0 && filScale > 0.22) {
      r2 = max(r2, PIXEL * 0.58);
    }
    dBr2 = length(uv - pt2) - r2;
    brTip2 = a2 + ba2 * 0.78 + bow2 * (0.052 * brLen * sin(0.78 * 3.14159));
  }

  // Smooth organic fork joins for the dark filament.
  float kJoin = 0.026;
  float j1 = max(kJoin - abs(dMain - dBr1), 0.0) / kJoin;
  float d01 = min(dMain, dBr1) - j1 * j1 * kJoin * 0.25;
  float j2 = max(kJoin - abs(d01 - dBr2), 0.0) / kJoin;
  float dFil = min(d01, dBr2) - j2 * j2 * kJoin * 0.25;

  // Coat 0: the dark filament strand with a sleek backlit rim so its dark core reads crisply on dark and light backdrops.
  if (p_coat < 0.5) {
    float innerFil = clamp(-dFil / max(p_thickness * 0.95, 0.015), 0.0, 1.0);
    float rim = 1.0 - smoothstep(0.08, 0.72, innerFil);
    float fibre = 0.5 + 0.5 * sin(sMain * 42.0 + perp * 30.0 + playPhase);

    // Deep dark obsidian/charcoal spine in secondary, edged with a subtle dark-tinted catch-light rim.
    vec3 darkBody = c0 * (0.24 + 0.14 * fibre);
    vec3 rimCol = mix(c0 * 0.62, mix(c1 * 0.72, c2 * 0.62, 0.28 * fibre), 0.55);
    vec3 filCol = mix(darkBody, rimCol, rim * 0.66);
    float alphaFil = fillw(dFil, 0.044);
    // Subtle dark-backdrop backlit aura only on soft themes so the dark filament reads right away over black.
    float softRim = (EDGE > 0.2) ? halo(max(dFil, 0.0), 0.024) * 0.34 * filScale : 0.0;
    float aOut = max(alphaFil, softRim);
    vec3 outCol = mix(mix(c0, c1, 0.55) * 0.68, inked(filCol, dFil * 2.8), smoothstep(0.05, 0.6, alphaFil));
    return vec4(outCol, aOut);
  }

  // Evaluate up to 8 cleanly spaced growing beads sequentially along the main filament.
  float nBeads = clamp(floor(p_beads + 0.5), 3.0, 8.0);
  float bestD = 10.0;
  vec2 bestLocal = vec2(0.0);
  float bestR = 0.0;
  float bestAlong = 0.0;
  float bestGrow = 0.0;

  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    if (fi < nBeads) {
      float baseFrac = (fi + 0.5) / nBeads;
      float jitter = (hash21(vec2(fi + 1.7, fract(PLAY * 7.3) * 13.0)) - 0.5) * (0.14 / nBeads);
      float frac = clamp(baseFrac + jitter, 0.05, 0.95);
      float bx = mix(-0.71, 0.71, frac);
      float by = bend * sin(bx * 3.1 + playPhase * 0.45 + 0.55)
        + bend * 0.20 * cos(bx * 6.1 - playPhase * 0.45)
        + bx * skew;
      float bsl = bend * 3.1 * cos(bx * 3.1 + playPhase * 0.45 + 0.55)
        - bend * 0.20 * 6.1 * sin(bx * 6.1 - playPhase * 0.45)
        + skew;
      vec2 bt = normalize(vec2(1.0, bsl));
      vec2 bn = vec2(-bt.y, bt.x);

      // Sequential growth wave from left to right along the filament, and graceful in-place recede at the end.
      float startT = frac * 0.76;
      float g = clamp((p_progress - startT) / 0.28, 0.0, 1.0);
      float shrink = smoothstep(0.20, 0.96, recede);
      float gTot = g * shrink;
      if (gTot > 0.02) {
        float gEase = g * g * (3.0 - 2.0 * g);
        float gSwell = gEase * (1.0 + 0.09 * sin(g * 3.14159)) * shrink;
        float hSize = hash21(vec2(fi + 9.3, fract(PLAY * 11.7) * 17.0));
        float archSize = 0.76 + 0.30 * hSize + 0.14 * sin(frac * 3.14159);
        float bR = p_beadSize * archSize * gSwell;
        if (PIXEL > 0.0 && gSwell > 0.22) {
          bR = max(bR, PIXEL * 0.72);
        }

        float side = mod(fi, 2.0) < 0.5 ? 1.0 : -1.0;
        vec2 bPos = vec2(bx, by) + bn * (side * bR * 0.14);
        vec2 rel = uv - bPos;
        float lx = dot(rel, bt);
        float ly = dot(rel, bn);
        float stretchX = mix(1.20, 1.02, gEase);
        float dB = length(vec2(lx / stretchX, ly)) - bR;

        if (dB < bestD) {
          bestD = dB;
          bestLocal = rel;
          bestR = bR;
          bestAlong = lx;
          bestGrow = gEase;
        }
      }
    }
  }

  // Two smaller companion beads growing cleanly out on the side filaments when branches are extended.
  if (brLen > 0.18) {
    float shrinkBr = smoothstep(0.20, 0.96, recede);
    float g1 = clamp((p_progress - 0.34) / 0.30, 0.0, 1.0);
    if (g1 * shrinkBr > 0.02) {
      float ge1 = g1 * g1 * (3.0 - 2.0 * g1) * shrinkBr;
      float rB1 = p_beadSize * 0.62 * smoothstep(0.18, 0.52, brLen) * ge1;
      if (PIXEL > 0.0 && ge1 > 0.22) {
        rB1 = max(rB1, PIXEL * 0.62);
      }
      vec2 rel1 = uv - brTip1;
      float dB1 = length(rel1) - rB1;
      if (dB1 < bestD) {
        bestD = dB1;
        bestLocal = rel1;
        bestR = rB1;
        bestAlong = dot(rel1, brDir1);
        bestGrow = ge1;
      }
    }
    float g2 = clamp((p_progress - 0.62) / 0.30, 0.0, 1.0);
    if (g2 * shrinkBr > 0.02) {
      float ge2 = g2 * g2 * (3.0 - 2.0 * g2) * shrinkBr;
      float rB2 = p_beadSize * 0.58 * smoothstep(0.18, 0.52, brLen) * ge2;
      if (PIXEL > 0.0 && ge2 > 0.22) {
        rB2 = max(rB2, PIXEL * 0.62);
      }
      vec2 rel2 = uv - brTip2;
      float dB2 = length(rel2) - rB2;
      if (dB2 < bestD) {
        bestD = dB2;
        bestLocal = rel2;
        bestR = rB2;
        bestAlong = dot(rel2, brDir2);
        bestGrow = ge2;
      }
    }
  }

  if (bestR < 0.004) {
    return vec4(0.0);
  }

  // Spherical coordinates on the closest bead for 3D glossy shading.
  vec2 nxy = bestLocal / max(bestR, 0.002);
  float r2 = dot(nxy, nxy);
  float nz = sqrt(max(0.0, 1.0 - min(r2, 1.0)));
  vec3 norm = vec3(nxy, nz);
  float ndl = clamp(dot(norm, normalize(vec3(-0.42, 0.54, 0.73))), 0.0, 1.0);
  float bounce = clamp(dot(norm, normalize(vec3(0.55, -0.56, 0.62))), 0.0, 1.0);
  float fresnel = pow(1.0 - nz, 1.65);

  // Coat 1: plump glossy 3D beads with vivid primary crown, rich secondary shaded hemisphere & collar, and accent caustic rim.
  if (p_coat < 1.5) {
    vec3 beadCol = mix(c1 * 0.88, c0, smoothstep(0.24, 0.86, ndl));
    // Crisp subsurface caustic rim in accent (c2) tucked along the outer lower-right edge so secondary stays rich in the mid-shadow.
    float causticMask = smoothstep(0.46, 0.94, sqrt(r2)) * pow(bounce, 1.35);
    beadCol = mix(beadCol, c2, clamp(0.62 * causticMask + 0.16 * fresnel, 0.0, 0.78));
    // Luminous upper-left crown on mature beads.
    vec3 crown = min(vec3(1.0), c0 * 1.28);
    beadCol = mix(beadCol, crown, 0.30 * pow(ndl, 2.4) * (0.55 + 0.45 * bestGrow));
    // Subtle pinch collar darkening where the filament threads into the bead.
    float collar = 1.0 - smoothstep(0.0, 0.35, abs(nxy.y)) * smoothstep(0.65, 0.98, abs(bestAlong / max(bestR, 0.002)));
    beadCol *= 0.82 + 0.18 * collar;
    float aBead = fillw(bestD, 0.06);
    float beadHalo = (EDGE > 0.2) ? halo(max(bestD, 0.0), 0.042) * 0.26 * bestGrow : 0.0;
    vec3 outBead = mix(mix(c0, c1, 0.42), inked(beadCol, bestD * 2.4), smoothstep(0.05, 0.6, aBead));
    return vec4(outBead, max(aBead, beadHalo));
  }

  // Coat 2: glossy specular highlights and bright lower-right caustic crescent arcs on the beads.
  float sScale = clamp(p_sheen, 0.4, 1.4);
  vec2 specOff1 = vec2(-0.33, 0.35) * bestR;
  float dSpec1 = length(bestLocal - specOff1) - bestR * 0.25 * sScale;
  vec2 specOff2 = vec2(-0.10, 0.56) * bestR;
  float dSpec2 = length(bestLocal - specOff2) - bestR * 0.11 * sScale;

  float radNorm = length(nxy);
  float arcSide = nxy.x * 0.66 - nxy.y * 0.75;
  float dArc = max(abs(radNorm - 0.70) - 0.13 * sScale, -(arcSide - 0.18)) * bestR;

  float dSpecs = min(dSpec1, dSpec2);
  float dGlint = max(min(dSpecs, dArc), bestD + 0.005);

  vec3 specCol = mix(c0, c1, 0.56);
  vec3 arcCol = mix(c0, c2, 0.28);
  vec3 glintCol = mix(arcCol, specCol, step(dSpecs, dArc));
  return vec4(glintCol, fillw(dGlint, 0.032));
}`,
});
