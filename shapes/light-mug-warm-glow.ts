import { defineShape } from '../core/define.ts';

// Shared distance helpers. All mug/rim distances are measured in the quad's y-normalised space
// (`p = vec2(uv.x * aspect, uv.y)`), so the shapes stay round in world units at any row width.

/**
 * A row of ceramic mugs standing on a tabletop, gently lit from above by a pulsing warm glow.
 * c0: shaded ceramic body (secondary), c1: warm lit ceramic and rim (gold), c2: bright rim sheen (core).
 */
export const warmMugRow = defineShape({
  name: 'warm-mug-row',
  about: 'A row of rounded ceramic mugs with ears and open oval rims, their upper bodies warmed by light from above.',
  params: {
    count: 3,
    aspect: 2.39,
    lit: 0.55,
    phase: 0,
  },
  glsl: `float sdMugBox(vec2 q, vec2 b, float r) {
  vec2 d = abs(q) - b + r;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}
float sdMugOval(vec2 q, vec2 r) {
  vec2 v = q / max(r, vec2(1e-4));
  return (length(v) - 1.0) * min(r.x, r.y);
}
vec4 shape(vec2 raw) {
  // Content sits in the middle 90% of the quad so the ink and soft edge never touch the quad border.
  vec2 uv = raw / 0.9;
  vec2 p = vec2(uv.x * p_aspect, uv.y);
  float n = max(1.0, floor(p_count + 0.5));
  float lit = clamp(p_lit, 0.0, 1.0);
  vec3 col = c0;
  float a = 0.0;
  for (int i = 0; i < 5; i++) {
    if (float(i) < n) {
      float cx = (float(i) - 0.5 * (n - 1.0)) * 1.5926 - 0.2222;
      float lx = p.x - cx;

      // Tapered rounded cup body: narrows towards the foot.
      float ty = clamp((uv.y + 0.9259) / 1.8148, 0.0, 1.0);
      float hw = 0.5741 * (0.83 + 0.17 * ty);
      vec2 qb = vec2(abs(lx) - (hw - 0.15), abs(uv.y + 0.0185) - (0.9074 - 0.15));
      float dB = length(max(qb, 0.0)) + min(max(qb.x, qb.y), 0.0) - 0.15;

      // Ear handle on the right of the cup.
      vec2 hc = vec2(lx - 0.6741, uv.y - 0.12);
      float dH = abs(length(hc) - 0.225) - 0.043;

      // Warm light falling from above: deep body at the foot, glowing gold near the rim.
      vec3 bodyCol = mix(c0, c1, clamp(0.34 + 0.30 * ty + 0.46 * lit * (0.30 + 0.70 * ty), 0.0, 1.0));
      // Glazed band around the upper body in the accent colour.
      float band = fillw(abs(uv.y - 0.32) - 0.12, 0.05);
      bodyCol = mix(bodyCol, mix(c1, c2, 0.82), clamp(band * 0.88, 0.0, 1.0));
      vec3 handleCol = mix(mix(c0, c1, 0.48 + 0.40 * lit), c2, 0.22);
      vec3 mugBody = inked(bodyCol, dB);
      vec3 mugHandle = inked(handleCol, dH);

      // Open oval rim and the drink surface just inside it.
      vec2 rimLocal = vec2(lx, uv.y - 0.8889);
      float dRimOuter = sdMugOval(rimLocal, vec2(0.5741, 0.115));
      float dRimInner = sdMugOval(rimLocal, vec2(0.445, 0.068));
      float dRim = max(dRimOuter, -dRimInner);
      vec3 drinkCol = mix(c0, c1, 0.34 + 0.36 * lit);
      vec3 rimCol = mix(c1, c2, clamp(0.38 + 0.54 * lit, 0.0, 0.95));

      float aH = fillw(dH, 0.09);
      float aB = fillw(dB, 0.16);
      float aD = fillw(dRimInner, 0.05);
      float aR = fillw(dRim, 0.05);

      vec3 lcol = mugHandle;
      float la = aH;
      lcol = mix(lcol, mugBody, aB);
      la = max(la, aB);
      lcol = mix(lcol, drinkCol, aD);
      la = max(la, aD);
      lcol = mix(lcol, rimCol, aR);
      la = max(la, aR);

      col = mix(col, lcol, la);
      a = max(a, la);
    }
  }
  return vec4(col, a);
}`,
});

/**
 * A soft warm halo that hovers and breathes above the mugs.
 * c0: warm gold body, c1: hot cream heart, c2: deep ember edge.
 */
export const warmMugGlow = defineShape({
  name: 'warm-mug-glow',
  about: 'A soft breathing halo of warm light with an uneven billowing edge and a hot cream heart.',
  params: {
    swell: 0.6,
    phase: 0,
    seed: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float sw = clamp(p_swell, 0.0, 1.0);
  float r0 = length(uv);
  float ang = atan(uv.y, uv.x);
  float wob = 0.022 * sin(ang * 3.0 + p_phase * 6.2831853) + 0.05 * (vnoise(uv * 2.4 + p_seed) - 0.5);
  float r = r0 + wob * clamp(r0, 0.0, 1.0);
  float rad = 0.40 + 0.14 * sw;
  float softMode = EDGE > 0.2 ? 1.0 : 0.0;

  // Soft theme: feathered halo with a hot heart and ember rim.
  float heat = clamp(1.0 - r / max(rad + 0.16, 0.1), 0.0, 1.0);
  vec3 softCol = mix(c2, c0, smoothstep(0.04, 0.60, heat));
  softCol = mix(softCol, c1, pow(heat, 2.2) * (0.32 + 0.58 * sw));
  float aSoft = halo(max(r - rad, 0.0), 0.30) * (0.38 + 0.52 * sw);

  // Flat theme: solid layered disc, ember band, gold body and cream core.
  float radF = 0.48 + 0.14 * sw;
  float dF = r - radF;
  float aFlat = fill(dF);
  vec3 flatCol = mix(c2, c0, fill(dF + 0.13));
  flatCol = mix(flatCol, c1, fill(r - radF * 0.52));

  float a = mix(aFlat, aSoft, softMode);
  vec3 col = mix(flatCol, softCol, softMode);
  return vec4(col, a);
}`,
});

/**
 * Soft warm light rays fanning out through the halo, tapering towards their tips.
 * c0: gold rays, c1: hot cream base, c2: accent tint at the outer tips.
 */
export const warmMugRays = defineShape({
  name: 'warm-mug-rays',
  about: 'A slow fan of tapered warm light rays radiating out through a glow, breathing with it.',
  params: {
    rays: 8,
    width: 0.65,
    pulse: 0.6,
    turn: 0,
    reach: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float pul = clamp(p_pulse, 0.0, 1.0);
  float r = length(uv);
  float n = max(1.0, floor(p_rays + 0.5));
  float ang = atan(uv.y, uv.x) + p_turn;
  float cell = 6.2831853 / n;
  float ac = abs(fract(ang / cell + 0.5) - 0.5) * cell;

  float outer = (0.60 + 0.24 * clamp(p_reach, 0.0, 1.0)) * (0.72 + 0.28 * pul);
  float inner = 0.16;
  float t = clamp((r - inner) / max(outer - inner, 1e-3), 0.0, 1.0);
  float halfAng = (0.060 + 0.100 * clamp(p_width, 0.0, 1.0)) * (1.0 - 0.86 * t) * (0.55 + 0.45 * pul);
  float dAng = (ac - halfAng) * max(r, 0.05);
  float d = max(max(r - outer, inner - r), dAng);
  float softMode = EDGE > 0.2 ? 1.0 : 0.0;

  // Soft theme: feathered beams that fade towards their tips.
  float beam = clamp(1.0 - ac / max(halfAng * 2.6, 1e-3), 0.0, 1.0);
  float radial = smoothstep(inner * 0.75, inner + 0.12, r) * pow(clamp(1.0 - r / outer, 0.0, 1.0), 0.65);
  float aSoft = pow(beam, 1.5) * radial * (0.32 + 0.36 * pul);

  // Flat theme: clean tapered wedges.
  float aFlat = fill(d) * step(0.02, p_width);

  float rt = r / max(outer, 0.05);
  vec3 col = mix(c1, c0, smoothstep(0.02, 0.34, rt));
  col = mix(col, c2, smoothstep(0.30, 0.62, rt));
  float a = mix(aFlat, aSoft, softMode);
  return vec4(col, a);
}`,
});

/**
 * A breathing pool of warm light on the tabletop under the mugs, with a soft caustic ripple.
 * c0: deep outer pool (secondary), c1: warm inner pool (gold), c2: bright ripple ring (accent).
 */
export const warmMugPool = defineShape({
  name: 'warm-mug-pool',
  about: 'An oval pool of warm tabletop light with a gently breathing caustic ripple ring.',
  params: {
    spread: 0.8,
    pulse: 0.5,
    phase: 0,
    glow: 0.8,
  },
  glsl: `vec4 shape(vec2 uv) {
  float pul = clamp(p_pulse, 0.0, 1.0);
  float r = length(uv);
  float rad = clamp(0.50 + 0.13 * clamp(p_spread, 0.0, 1.4) + 0.08 * pul, 0.30, 0.80);
  float d = r - rad;
  float softMode = EDGE > 0.2 ? 1.0 : 0.0;

  float ang = atan(uv.y, uv.x);
  float ringR = rad * (0.56 + 0.12 * sin(p_phase * 6.2831853 + 0.6))
    + 0.018 * sin(ang * 5.0 + p_phase * 6.2831853);
  float dRing = abs(r - ringR) - 0.058;
  float ringMask = fillw(dRing, 0.10);

  float innerT = smoothstep(rad, 0.02, r);
  vec3 col = mix(c0, c1, clamp(0.36 + 0.64 * innerT, 0.0, 1.0));
  col = mix(col, c2, ringMask * 0.86);
  col = mix(inked(col, d), col, softMode);

  float aPool = fillw(d, 0.22) * mix(1.0, 0.40 + 0.52 * innerT, softMode);
  float aBody = max(aPool, ringMask * mix(0.85, 0.55, softMode));
  float softHalo = EDGE * 0.34 * p_glow * halo(max(d, 0.0), 0.18);
  float a = max(aBody, softHalo);
  vec3 finalCol = mix(c1, col, clamp(aBody / max(a, 1e-4), 0.0, 1.0));
  return vec4(finalCol, a);
}`,
});

/**
 * A pulsing crest of warm light hugging each mug rim, with a bright accent line along the lip.
 * c0: gold crest, c1: hot cream heart, c2: accent lip glint.
 */
export const warmMugRims = defineShape({
  name: 'warm-mug-rims',
  about: 'A row of swelling crests of warm light sitting just above each mug rim, each with a bright lip line.',
  params: {
    count: 3,
    aspect: 2.8,
    spacing: 1.87,
    shift: -0.26,
    rim: -0.63,
    pulse: 0.6,
  },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = vec2(uv.x * p_aspect, uv.y);
  float n = max(1.0, floor(p_count + 0.5));
  float pul = clamp(p_pulse, 0.0, 1.0);
  float softMode = EDGE > 0.2 ? 1.0 : 0.0;
  float rx = 0.36;
  float ry = 0.26 + 0.22 * pul;
  float cy = p_rim + ry * 0.62;
  vec3 col = c0;
  float a = 0.0;
  for (int i = 0; i < 5; i++) {
    if (float(i) < n) {
      float cx = (float(i) - 0.5 * (n - 1.0)) * p_spacing + p_shift;
      vec2 lq = vec2((p.x - cx) / rx, (uv.y - cy) / ry);
      float rr = length(lq);
      float dC = (rr - 1.0) * ry;
      float heat = clamp(1.0 - rr, 0.0, 1.0);

      // Soft theme: feathered crest with a hot heart.
      float aSoft = halo(max(dC, 0.0), 0.15) * (0.28 + 0.48 * pul);
      vec3 softCol = mix(c0, c1, clamp(pow(heat, 1.4) * 0.9 + 0.1 * pul, 0.0, 1.0));

      // Flat theme: solid gold crest with a cream heart.
      float aFlat = fill(dC);
      vec3 flatCol = mix(c0, c1, fill((rr - 0.55) * ry));

      float aBase = mix(aFlat, aSoft, softMode);
      vec3 baseCol = mix(flatCol, softCol, softMode);

      // Bright accent glint along the mug lip.
      vec2 lq2 = vec2((p.x - cx) / (rx * 1.03), (uv.y - p_rim) / 0.065);
      float dLine = (length(lq2) - 1.0) * 0.065;
      float lineMask = fillw(dLine, 0.05) * (0.55 + 0.35 * pul);
      vec3 lcol = mix(baseCol, c2, lineMask);
      float la = max(aBase, lineMask * mix(1.0, 0.7, softMode));

      col = mix(col, lcol, la);
      a = max(a, la);
    }
  }
  return vec4(col, a);
}`,
});
