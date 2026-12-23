// Tidal wave shape: one sculpted, WGSL-portable GLSL shape with three modes for the layered parts of water.tidal-wave.
// mode 0: the massive curling wall of water (deep trough c1, surging body c0, sunlit curved currents c2).
// mode 1: the frothy scalloped seafoam lip riding the curling crest (c0 core, c1 accent, c2 primary).
// mode 2: the surging floor foam sheet that rushes ahead and recedes cleanly by geometry (c0 primary, c1 secondary, c2 accent).
//
// All modes evaluate inside padded interior coordinates so neither the sculpted silhouette nor its soft halo ever
// touches the quad border. In flat themes (p_solid > 0.5) every mode draws solid opaque coverage via fill() and exits
// by shrinking geometry to zero, never by fading alpha, so toon shows no grey ghosts and pixel shows no checker dither.
import { defineShape } from '../core/define.ts';

export const tidalWave = defineShape({
  name: 'tidal-wave',
  about:
    'A massive curling breaking wave wall (mode 0), its scalloped foam lip (mode 1) and its surging floor foam sheet ' +
    '(mode 2). Animate rise, curl, crash and flow to roll the wave forward and break it into receding foam.',
  params: {
    /** 0 = water wall, 1 = crest foam lip, 2 = floor foam sheet. */
    mode: 0,
    /** Vertical growth / expansion from nothing, 0..1. */
    rise: 1,
    /** How deeply the crest arches and hooks forward over the concave front face, 0..1.4. */
    curl: 1,
    /** Collapse and recession progress, 0..1; at 1 the geometry shrinks away to nothing. */
    crash: 0,
    /** Thickness of the frothy seafoam lip and crest scallops, 0..1.8. */
    foam: 1,
    /** Scroll phase for flowing water striations and foam scallops. */
    flow: 0,
    /** 1 on flat themes (fx.look.solid > 0) for crisp cel-shaded bands and zero semi-transparent edges. */
    solid: 0,
  },
  glsl: `
float twSmin(float a, float b, float k) {
  float h = max(k - abs(a - b), 0.0) / max(k, 1e-4);
  return min(a, b) - h * h * k * 0.25;
}

float twSmax(float a, float b, float k) {
  return -twSmin(-a, -b, k);
}

// Exact signed distance to a circular arc centred at the origin, symmetric about +x.
float twArc(vec2 p, float r, float aHalf, float thick) {
  vec2 q = vec2(p.x, abs(p.y));
  vec2 sc = vec2(cos(aHalf), sin(aHalf));
  float d = (sc.y * q.x > sc.x * q.y) ? length(q - r * sc) : abs(length(q) - r);
  return d - thick;
}

vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float rise = clamp(p_rise, 0.0, 1.0);
  float crash = clamp(p_crash, 0.0, 1.0);
  float curl = clamp(p_curl, 0.0, 1.45);
  float flow = p_flow;
  float ph = fract(PLAY) * 6.2831853;
  // Soft-theme halos fade completely to zero well inside the quad border so the quad edge never clips light.
  float edgeMask = 1.0 - smoothstep(0.76, 0.95, max(abs(uv.x), abs(uv.y)));

  // ---- mode 2: surging floor foam sheet
  if (p_mode > 1.5) {
    float shrink = rise * (1.0 - smoothstep(0.0, 0.95, crash));
    if (shrink < 0.02) return vec4(c0, 0.0);
    // Interior padding keeps all scallops and glow strictly inside uv in [-0.82, +0.82].
    vec2 sp = uv * 1.28;
    float rx = max(0.84 * shrink, 0.03);
    float ry = max(0.74 * shrink, 0.03);
    vec2 q = vec2((sp.x - 0.10 * crash) / rx, sp.y / ry);
    float bowX = q.x + 0.34 * q.y * q.y;
    float qLen = length(q);
    float frontFactor = smoothstep(-0.25, 0.70, bowX);
    float foamGain = 0.55 + 0.35 * clamp(p_foam, 0.0, 1.8);
    float scall = (0.095 * sin(sp.y * 8.5 - flow * 4.5 + ph) * frontFactor
      + 0.055 * cos(sp.y * 14.0 - flow * 3.4)) * foamGain;
    float rearCut = (-0.88 + 1.72 * smoothstep(0.14, 0.95, crash) + 0.14 * sin(sp.y * 6.5 + ph)) - bowX;
    float dBase = (qLen - 0.90 - scall) * 0.44 * shrink;
    float dSheet = twSmax(dBase, rearCut * 0.40 * shrink, 0.06) * 0.78;
    float cov = fill(dSheet);
    float bloom = (1.0 - S) * EDGE * 0.36 * halo(max(dSheet, 0.0), 0.09) * edgeMask;
    float a = max(cov, bloom);

    // Curved surf-band colouring: frothy crescent lip (c2 = accent), mid wash (c0 = primary), deep wake (c1 = secondary).
    float ripple = 0.5 + 0.5 * sin(bowX * 7.2 - flow * 4.2 + 0.85 * sin(q.y * 5.0 + ph));
    float lipZone = clamp(smoothstep(0.32, 0.80, bowX) + smoothstep(-0.14, -0.02, dSheet) * 0.65 * frontFactor, 0.0, 1.0);
    float tailZone = (1.0 - smoothstep(-0.48, 0.08, bowX));
    float foamBands = smoothstep(0.62, 0.86, ripple) * smoothstep(-0.25, 0.50, bowX);
    vec3 colSoft = mix(c0, c1, tailZone * 0.88);
    colSoft = mix(colSoft, c2, clamp(max(lipZone, foamBands * 0.82), 0.0, 1.0));
    vec3 colFlat = c0;
    colFlat = mix(colFlat, c1, step(0.42, tailZone));
    colFlat = mix(colFlat, c2, step(0.48, max(lipZone, foamBands)));
    vec3 col = mix(colSoft, colFlat, S);
    return vec4(inked(col, dSheet), a);
  }

  // ---- shared massive curling wave wall geometry (mode 0 & mode 1)
  // Padded interior coordinates keep the sculpted crest, foam scallops and halo strictly inside uv in [-0.78, +0.78]
  // even at maximum curl (1.4) and foam (1.8), preventing any quad-edge clipping.
  vec2 wp = vec2(uv.x * 1.34 + 0.06, uv.y * 1.26);
  float baseY = -0.78;
  float H = 1.38 * rise * (1.0 - smoothstep(0.0, 0.95, crash));
  if (H < 0.02) return vec4(c0, 0.0);

  // 1. Full, sweeping solid wave wall from trailing tail (-0.86) rising smoothly up to crest peak (+0.16).
  float xBack = -0.86 + 0.32 * crash;
  float xFront = 0.36 + 0.34 * crash;
  float tx = clamp((wp.x - xBack) / max(0.16 - xBack, 0.16), 0.0, 1.0);
  float backCurve = smoothstep(0.0, 1.0, pow(max(tx, 0.0), 1.05));
  float swell = 0.038 * H * sin(wp.x * 6.0 - flow * 4.2 + ph) * tx * (1.0 - tx);
  float yTop = baseY + H * (0.10 + 0.88 * backCurve) + swell;

  float dTop = (wp.y - yTop) * 0.72;
  float dBot = baseY - wp.y;
  float dBack = xBack - wp.x;
  float dFront = wp.x - xFront;
  float dRamp = twSmax(twSmax(dTop, dBot, 0.08), twSmax(dBack, dFront, 0.14), 0.08);

  // 2. Concave front barrel scoop carved cleanly into the front face ONLY (back wall stays thick and solid).
  vec2 bCenter = vec2(0.40 + 0.12 * crash, baseY + H * (0.48 - 0.18 * crash));
  float bRad = H * (0.165 + 0.048 * curl) * (1.0 - 0.72 * crash);
  float dHollow = length(wp - bCenter) - bRad;
  float dCarved = twSmax(dRamp, -dHollow, 0.08);

  // 3. Bold curling crest arch wrapping forward over the barrel pocket and hooking down.
  float rArc = bRad + H * (0.115 + 0.015 * curl);
  float aStart = 2.02;
  float aEnd = 1.18 - 1.12 * curl - 0.42 * crash;
  float aMid = 0.5 * (aStart + aEnd);
  float aHalf = max(0.08, 0.5 * (aStart - aEnd));
  vec2 qb = wp - bCenter;
  vec2 qr = rot2(-aMid) * qb;
  float ang = atan(qb.y, qb.x);
  float tAlong = clamp((aStart - ang) / max(aStart - aEnd, 0.10), 0.0, 1.0);
  float lipThick = H * mix(0.18, 0.065, tAlong) * (1.0 - 0.48 * crash);
  float dLip = twArc(qr, rArc, aHalf, lipThick);

  // 4. Broad base foot grounding the wave wall along the floor.
  vec2 footP = (wp - vec2(-0.08 + 0.24 * crash, baseY + 0.15 * H)) / vec2(0.64 + 0.16 * crash, max(0.15 * H, 0.025));
  float dFoot = (length(footP) - 1.0) * 0.15;
  float dWave = twSmax(twSmin(twSmin(dCarved, dLip, 0.10), dFoot, 0.10), dBot, 0.03) * 0.77;

  // ---- mode 1: frothy scalloped seafoam lip riding the curling crest
  if (p_mode > 0.5) {
    float foamAmt = clamp(p_foam, 0.0, 1.8);
    if (foamAmt < 0.02) return vec4(c0, 0.0);
    float rFoam = rArc + lipThick * 0.42;
    float sc = 0.032 * foamAmt * (0.55 + 0.45 * sin(ang * 12.0 - flow * 6.5 + ph)
      + 0.28 * cos(ang * 19.0 + flow * 4.5));
    float fThick = H * (0.038 + 0.050 * foamAmt) * (0.55 + 0.65 * tAlong) * (1.0 - 0.50 * crash) + sc;
    float dArcFoam = twArc(qr, rFoam, aHalf + 0.05, max(fThick, 0.008));
    // Plunging frothy seafoam knuckle curling off the leading tip.
    vec2 tipPos = bCenter + rFoam * vec2(cos(aEnd), sin(aEnd));
    float tipR = H * (0.065 + 0.060 * foamAmt) * (0.55 + 0.45 * min(curl, 1.2)) * (1.0 - 0.45 * crash);
    float dTip = length(wp - tipPos) - tipR - 0.022 * foamAmt * sin(atan(wp.y - tipPos.y, wp.x - tipPos.x) * 5.0 - flow * 5.5);
    float dFoam = twSmax(twSmin(dArcFoam, dTip, 0.06), dBot, 0.03) * 0.77;

    float cov = fill(dFoam);
    float bloom = (1.0 - S) * EDGE * 0.42 * halo(max(dFoam, 0.0), 0.09) * edgeMask;
    float a = max(cov, bloom);

    // c0 = core bright froth crest, c1 = accent seafoam body, c2 = primary underside tint.
    float distOut = length(qb) - rFoam;
    float topBand = smoothstep(-0.03, 0.055, distOut) * smoothstep(0.10, 0.85, tAlong);
    float underBand = (1.0 - smoothstep(-0.08, 0.02, distOut));
    vec3 colSoft = mix(c1, c0, clamp(0.32 + 0.68 * topBand, 0.0, 1.0));
    colSoft = mix(colSoft, c2, underBand * 0.50);
    vec3 colFlat = mix(c1, c0, step(0.46, topBand));
    colFlat = mix(colFlat, c2, step(0.66, underBand));
    vec3 col = mix(colSoft, colFlat, S);
    return vec4(inked(col, dFoam), a);
  }

  // ---- mode 0: sculpted massive curling water wall
  float cov = fill(dWave);
  float bloom = (1.0 - S) * EDGE * 0.38 * halo(max(dWave, 0.0), 0.10) * edgeMask;
  float a = max(cov, bloom);

  float ty = clamp((wp.y - baseY) / max(H, 0.05), 0.0, 1.0);
  // Deep trough shadow along the heavy lower body and tucked inside the concave barrel curve.
  float barrelShadow = smoothstep(bRad * 2.15, bRad * 0.92, length(qb)) * (1.0 - smoothstep(0.18, 0.72, ty));
  float deepZone = clamp(max((1.0 - smoothstep(0.05, 0.42, ty)), barrelShadow * 0.86), 0.0, 1.0);

  // Curved current striations sweeping up the muscular back wall and curving around the barrel crest.
  float rNorm = length(qb) / max(rArc, 0.12);
  float curveWave = 0.5 + 0.5 * sin(rNorm * 12.0 - ang * 2.0 - flow * 4.2 + 0.45 * sin(wp.x * 3.8 + ph));
  float streak = smoothstep(0.56, 0.86, curveWave) * smoothstep(0.18, 0.48, ty);
  // Sunlit translucent crest shoulder along the upper curling arch.
  float crestLit = smoothstep(0.56, 0.94, ty) * smoothstep(-0.55, 0.40, wp.x);
  float accentZone = clamp(max(streak * 0.90, crestLit * 0.88), 0.0, 1.0);

  // c0 = primary surging water body, c1 = secondary deep trough, c2 = accent sunlit currents & upper crest.
  vec3 colSoft = mix(c0, c1, smoothstep(0.24, 0.78, deepZone));
  colSoft = mix(colSoft, c2, accentZone * 0.86);
  vec3 colFlat = c0;
  colFlat = mix(colFlat, c1, step(0.42, deepZone));
  colFlat = mix(colFlat, c2, step(0.50, accentZone));
  vec3 col = mix(colSoft, colFlat, S);
  return vec4(inked(col, dWave), a);
}`,
});
