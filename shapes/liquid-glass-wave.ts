// Custom shapes for liquid.glass-wave: a refracted caustic pool, a tapered heavy-base glass vessel
// (back pass and front rim/reflection pass), and a dynamic curling liquid wave sloshing inside the cavity.
import { defineShape } from '../core/define.ts';

const LGW_HELPERS = `
float lgwSegment(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}

float lgwCross(vec2 a, vec2 b) {
  return a.x * b.y - a.y * b.x;
}

float lgwQuad(vec2 p, vec2 v0, vec2 v1, vec2 v2, vec2 v3) {
  float d0 = lgwSegment(p, v0, v1);
  float d1 = lgwSegment(p, v1, v2);
  float d2 = lgwSegment(p, v2, v3);
  float d3 = lgwSegment(p, v3, v0);
  float d = min(min(d0, d1), min(d2, d3));
  float k0 = lgwCross(v1 - v0, p - v0);
  float k1 = lgwCross(v2 - v1, p - v1);
  float k2 = lgwCross(v3 - v2, p - v2);
  float k3 = lgwCross(v0 - v3, p - v3);
  bool pos = (k0 >= 0.0) && (k1 >= 0.0) && (k2 >= 0.0) && (k3 >= 0.0);
  bool neg = (k0 <= 0.0) && (k1 <= 0.0) && (k2 <= 0.0) && (k3 <= 0.0);
  return (pos || neg) ? -d : d;
}

float lgwEllipse(vec2 p, vec2 r) {
  float k0 = length(p / r);
  float k1 = length(p / (r * r));
  return k0 * (k0 - 1.0) / max(k1, 1e-4);
}

float lgwSmin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 1e-4), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

vec4 lgwOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
`;

/** Refracted luminous caustic pool shimmering beneath the glass in sync with the sloshing wave. */
export const glassCaustic = defineShape({
  name: 'lgw-glass-caustic',
  about:
    'Refracted caustic light pool beneath a glass vessel: c0 outer warm pool, c1 refracted caustic ribbons, c2 bright focal gleam.',
  params: {
    /** Horizontal shift -1..1 following the sloshing liquid mass. */
    shift: 0,
    /** Caustic strength and reach, 0.25..1.8. */
    glow: 1.0,
    /** Phase in radians for gentle caustic shimmer. */
    phase: 0,
    /** 1 for flat themes (solid cel-shaded caustic ellipses, zero dithering), 0 for soft translucent caustic. */
    solid: 0,
  },
  glsl: `${LGW_HELPERS}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float edgeFade = (1.0 - smoothstep(0.80, 0.98, max(abs(uv.x), abs(uv.y))));
  float g = clamp(p_glow, 0.2, 2.0);
  float sx = clamp(p_shift, -1.0, 1.0) * 0.22;

  // Outer warm caustic pool resting under the base of the glass.
  vec2 poolC = vec2(sx * 0.55, -0.58);
  vec2 poolR = vec2(0.56 + 0.14 * g, 0.16 + 0.04 * g);
  float dPool = lgwEllipse(uv - poolC, poolR);
  float poolFill = fillw(dPool, 0.16);
  float poolHalo = (1.0 - S) * EDGE * 0.55 * halo(max(dPool, 0.0), 0.18 + 0.06 * g);

  // Shimmering refracted caustic bands shifting as the liquid tilts.
  vec2 q = (uv - poolC) / max(poolR, vec2(0.05));
  float causticWave = 0.5 + 0.5 * sin(q.x * 7.5 - p_phase * 1.4) * cos(q.y * 5.0 + q.x * 2.5 + p_phase);
  float causticBand = smoothstep(0.45, 0.92, causticWave);

  // Inner bright focal crescent displaced toward the sloshing side.
  vec2 focusC = vec2(sx * 1.15, -0.57);
  vec2 focusR = vec2(0.32 + 0.08 * g, 0.085 + 0.02 * g);
  float dFocus = lgwEllipse(uv - focusC, focusR);
  float focusFill = fillw(dFocus, 0.14);

  // Hot pinpoint caustic core gleam.
  vec2 hotC = vec2(sx * 1.38, -0.56);
  float dHot = lgwEllipse(uv - hotC, vec2(0.14 + 0.04 * g, 0.04));
  float hotFill = fillw(dHot, 0.12);

  // Compose softly in soft themes, crisply and solidly in flat themes (zero checkerboard!).
  vec3 outerCol = mix(c0, c1, 0.30 + 0.45 * causticBand * (1.0 - 0.5 * S));
  float outerA = mix(clamp(poolFill * (0.42 + 0.24 * g) + poolHalo * 0.65, 0.0, 0.88), poolFill, S);
  vec4 acc = vec4(inked(outerCol, dPool), outerA);

  vec3 focusCol = mix(c1, c2, 0.35 + 0.35 * causticBand);
  float focusA = focusFill * mix(clamp(0.55 + 0.25 * g, 0.0, 0.92), 1.0, S);
  acc = lgwOver(vec4(focusCol, focusA), acc);

  float hotA = hotFill * mix(clamp(0.65 + 0.2 * g, 0.0, 0.95), 1.0, S);
  acc = lgwOver(vec4(c2, hotA), acc);

  return vec4(acc.rgb, clamp(acc.a * edgeFade, 0.0, 1.0));
}`,
});

/** Sculpted tapered drinking glass vessel: pass 0 draws back rim & thick base; pass 1 draws front walls, rim & sheen. */
export const glassVessel = defineShape({
  name: 'lgw-glass-vessel',
  about:
    'Tapered heavy-base glass tumbler: pass 0 draws thick crystal base and back rim, pass 1 draws front walls, rim and vertical specular sheen.',
  params: {
    /** 0 = back pass (behind liquid), 1 = front pass (over liquid). */
    pass: 0,
    /** Glass specular sheen & rim glow strength, 0.25..1.8. */
    glow: 1.0,
    /** Subtle rock/tilt angle of the glass in radians, -0.15..0.15. */
    tilt: 0,
    /** 1 for flat themes (clear empty interior, crisp inked contour), 0 for translucent glass. */
    solid: 0,
  },
  glsl: `${LGW_HELPERS}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float g = clamp(p_glow, 0.2, 2.0);
  float edgeFade = (1.0 - smoothstep(0.80, 0.98, max(abs(uv.x), abs(uv.y))));

  vec2 p = rot2(p_tilt) * (uv - vec2(0.0, -0.04)) + vec2(0.0, -0.04);

  // Outer tapered glass silhouette: heavy base bottom y=-0.62 (hw=0.40) to open rim y=+0.56 (hw=0.54).
  vec2 g0 = vec2(-0.40, -0.62);
  vec2 g1 = vec2(0.40, -0.62);
  vec2 g2 = vec2(0.54, 0.56);
  vec2 g3 = vec2(-0.54, 0.56);
  float dOuter = lgwQuad(p, g0, g1, g2, g3) - 0.032;
  float outerFill = fillw(dOuter, 0.14);

  // Top elliptical open rim.
  float dTopRim = lgwEllipse(p - vec2(0.0, 0.56), vec2(0.54, 0.072));
  // Heavy crystal base inner shelf at y=-0.45.
  float dBaseEllipse = lgwEllipse(p - vec2(0.0, -0.45), vec2(0.39, 0.046));
  float wallW = max(0.022, 1.05 * PIXEL);

  vec4 acc = vec4(0.0);

  if (p_pass < 0.5) {
    // ---- PASS 0: Back glass interior tint (soft themes only), heavy crystal base, and back rim arc.
    float glassTintA = outerFill * (1.0 - S) * 0.16;
    vec3 tintCol = mix(c0, c1, 0.45 + 0.25 * smoothstep(-0.62, 0.50, p.y));
    acc = vec4(tintCol, glassTintA);

    // Back half of the top elliptical rim (p.y >= 0.555).
    float backRimMask = smoothstep(0.545, 0.565, p.y);
    float backRim = stroke(dTopRim, wallW * 0.85) * backRimMask;
    vec3 backRimCol = mix(c0, c1, 0.55);
    acc = lgwOver(vec4(backRimCol, backRim * mix(0.75, 1.0, S)), acc);

    // Heavy thick glass base (y=-0.64..-0.44) catching refracted light.
    float baseZone = outerFill * (1.0 - smoothstep(-0.47, -0.43, p.y));
    float baseInner = fillw(dBaseEllipse, 0.12) * outerFill;
    float baseFacet = 0.5 + 0.5 * sin(p.x * 16.0);
    vec3 baseCol = mix(c0, c1, 0.30 + 0.32 * smoothstep(-0.62, -0.45, p.y) + 0.14 * baseFacet * (1.0 - 0.5 * S));
    baseCol = mix(baseCol, c2, baseInner * (0.28 + 0.22 * clamp(g * 0.6, 0.0, 1.0)));
    float baseA = max(baseZone, baseInner) * mix(0.84, 1.0, S);
    acc = lgwOver(vec4(inked(baseCol, dOuter), baseA), acc);

    // Crisp bright horizontal glass refraction band across the heavy base floor.
    float dBaseLine = lgwSegment(p, vec2(-0.34, -0.46), vec2(0.34, -0.46));
    float baseLineA = stroke(dBaseLine, max(0.016, 0.9 * PIXEL)) * outerFill;
    acc = lgwOver(vec4(mix(c1, c2, 0.65), baseLineA * mix(0.80, 1.0, S)), acc);
  } else {
    // ---- PASS 1: Front glass walls, front rim lip, and bold curved vertical specular sheen bars.
    // Bold left specular reflection highlight running along the front glass face.
    float dReflL = lgwSegment(p, vec2(-0.31, -0.40), vec2(-0.41, 0.44)) - max(0.026, 1.0 * PIXEL);
    float reflLA = max(fillw(dReflL, 0.14), (1.0 - S) * EDGE * 0.48 * halo(max(dReflL, 0.0), 0.055));
    vec3 reflCol = mix(c1, c2, 0.72);
    acc = lgwOver(vec4(reflCol, clamp(reflLA * mix(0.76 * clamp(0.65 + 0.35 * g, 0.4, 1.25), 1.0, S), 0.0, 1.0)), acc);

    // Secondary slimmer highlight catch-light on the right inner wall.
    float dReflR = lgwSegment(p, vec2(0.35, -0.26), vec2(0.42, 0.38)) - max(0.014, 0.85 * PIXEL);
    float reflRA = fillw(dReflR, 0.14) * mix(0.55 * clamp(0.6 + 0.35 * g, 0.3, 1.2), 0.0, S);
    acc = lgwOver(vec4(c1, clamp(reflRA, 0.0, 1.0)), acc);

    // Left and right outer glass side walls + rounded bottom contour (excluding top horizontal edge).
    float sideMask = 1.0 - smoothstep(0.51, 0.56, p.y);
    float sideWall = stroke(dOuter, wallW) * sideMask;

    // Front half of the elliptical top rim lip (p.y <= 0.565).
    float frontRimMask = 1.0 - smoothstep(0.555, 0.575, p.y);
    float frontRim = stroke(dTopRim, wallW * 0.95) * frontRimMask;
    float fullRim = max(sideWall, frontRim);

    float rimGlow = (1.0 - S) * EDGE * 0.40 * clamp(g * 0.65, 0.2, 1.2) *
      halo(min(abs(dOuter) + (1.0 - sideMask) * 0.4, abs(dTopRim)), 0.055);
    vec3 wallCol = mix(c0, mix(c1, c2, 0.45 + 0.30 * frontRimMask), 0.72);
    acc = lgwOver(vec4(wallCol, clamp(max(fullRim * mix(0.90, 1.0, S), rimGlow), 0.0, 1.0)), acc);

    // Crisp ink outline on the outer silhouette walls & front rim on flat themes (never across empty air).
    if (fullRim > 0.05) {
      float inkD = min(dOuter, dTopRim);
      acc.rgb = inked(acc.rgb, inkD);
    }
  }

  return vec4(acc.rgb, clamp(acc.a * edgeFade, 0.0, 1.0));
}`,
});

/** Dynamic sloshing liquid body clipped to the glass cavity, with curling crest lip, depth shading and inner glow. */
export const liquidWave = defineShape({
  name: 'lgw-liquid-wave',
  about:
    'Sloshing liquid wave inside a tapered glass cavity: c0 vibrant main liquid body, c1 deep lower body & shadow, c2 backlit wave crest & subsurface caustic glow.',
  params: {
    /** Resting fill level inside the glass, 0.25..0.80. */
    fill: 0.56,
    /** Instantaneous slosh tilt -1.2..1.2 (positive climbs right wall, negative climbs left wall). */
    tilt: 0.65,
    /** Travelling surface wave phase in radians. */
    phase: 0,
    /** Curling wave crest height & foam lip prominence, 0..1.5. */
    crest: 0.85,
    /** Backlit subsurface glow intensity, 0.25..1.8. */
    glow: 1.0,
    /** Subtle matching glass tilt angle in radians. */
    glassTilt: 0,
    /** 1 for flat themes (bold cel-shaded tiers + ink rim), 0 for luminous translucent liquid. */
    solid: 0,
  },
  glsl: `${LGW_HELPERS}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float g = clamp(p_glow, 0.2, 2.0);
  float edgeFade = (1.0 - smoothstep(0.80, 0.98, max(abs(uv.x), abs(uv.y))));

  vec2 p = rot2(p_glassTilt) * (uv - vec2(0.0, -0.04)) + vec2(0.0, -0.04);

  // Inner glass cavity matching glassVessel exactly (bottom y=-0.45 hw=0.35 to top y=+0.54 hw=0.47).
  vec2 i0 = vec2(-0.35, -0.45);
  vec2 i1 = vec2(0.35, -0.45);
  vec2 i2 = vec2(0.47, 0.54);
  vec2 i3 = vec2(-0.47, 0.54);
  float dInner = lgwQuad(p, i0, i1, i2, i3) - 0.022;
  float innerMask = fillw(dInner, 0.12);

  // Normalized x across the tapered cavity at the current height.
  float hNorm = clamp((p.y + 0.45) / 0.99, 0.0, 1.0);
  float hw = mix(0.355, 0.475, hNorm);
  float xn = clamp(p.x / max(hw, 0.05), -1.15, 1.15);

  float tilt = clamp(p_tilt, -1.45, 1.45);
  float absTilt = abs(tilt);
  float dir = tilt >= 0.0 ? 1.0 : -1.0;
  float crestAmt = clamp(p_crest, 0.0, 1.6);

  // Resting water height inside cavity.
  float baseY = mix(-0.30, 0.28, clamp(p_fill, 0.18, 0.86));

  // Sweeping slosh surface: dramatic tilted slope + concave wall climb + travelling harmonic wave.
  float slopeY = tilt * 0.34 * xn + absTilt * 0.13 * (xn * xn - 0.36);
  float travY = (0.052 + 0.036 * absTilt) * sin(xn * 4.2 - p_phase)
              + 0.024 * sin(xn * 7.8 + p_phase * 1.35);
  // Sculpted high crest bulge climbing the surge wall.
  float wallRamp = smoothstep(0.08, 0.94, dir * xn);
  float crestLift = wallRamp * wallRamp * absTilt * (0.10 + 0.07 * crestAmt);
  float surfY = baseY + slopeY + travY + crestLift;

  // Back meniscus surface slightly behind/above the front wave so the liquid has real 3D cylindrical volume!
  float backSurfY = baseY + tilt * 0.25 * xn + absTilt * 0.08 * (xn * xn - 0.36)
                  + 0.026 * sin(xn * 3.8 - p_phase + 1.15) + 0.055;

  // Smooth organic C-shaped curling wave crest arching inward from the high surge wall when tilt is strong.
  float rawPeakY = baseY + absTilt * (0.34 + 0.085 + 0.10 + 0.065 * crestAmt);
  float wallPeakY = clamp(rawPeakY, -0.25, 0.44);
  float wallHw = mix(0.355, 0.475, clamp((wallPeakY + 0.45) / 0.99, 0.0, 1.0));
  float curlStrength = smoothstep(0.24, 0.62, absTilt) * smoothstep(0.02, 0.30, crestAmt);
  vec2 archPos = vec2(dir * (wallHw - 0.13), wallPeakY - 0.032);
  vec2 qArch = rot2(dir * 0.36) * (p - archPos);
  float archR = 0.054 + 0.024 * clamp(crestAmt, 0.0, 1.4) * min(absTilt, 1.1);
  float dArchOuter = lgwEllipse(qArch, vec2(0.165, archR));
  // Hollow curl scoop carved beneath the overhanging wave lip.
  vec2 scoopPos = vec2(dir * (wallHw - 0.195), wallPeakY - 0.078);
  float dScoop = length(p - scoopPos) - 0.062;
  float dCurlHook = max(dArchOuter, -dScoop);
  float dCurl = mix(0.6, dCurlHook, curlStrength);

  // Front wave liquid SDF: smooth organic union of sloshing surface + curling crest arch, clipped to dInner.
  float dFrontSurf = p.y - surfY;
  float dWaveSurf = lgwSmin(dFrontSurf, dCurl, 0.055 * curlStrength + 0.005);
  float dFrontBody = max(dInner, dWaveSurf);
  float frontFill = fillw(dFrontBody, 0.10);

  // Back 3D liquid meniscus slice visible just above the front wave trough.
  float dBackBody = max(dInner, p.y - backSurfY);
  float backFill = fillw(dBackBody, 0.12) * (1.0 - frontFill);

  // Back surface shading (slightly deeper/cooler-tinted slice for 3D depth).
  vec3 backCol = mix(c1, c0, 0.50);
  vec4 acc = vec4(inked(backCol, dBackBody), backFill * mix(0.74, 1.0, S));

  // Rich depth gradient & backlit subsurface glow inside the front sloshing liquid body.
  float depth = clamp((surfY - p.y) / max(surfY + 0.46, 0.14), 0.0, 1.0);
  // Animated internal swirling amber current bands.
  float swirl = 0.5 + 0.5 * sin(xn * 5.2 + depth * 6.5 - p_phase * 1.1 + 0.6 * sin(p.y * 7.0 + p_phase));
  // Backlit translucent caustic core glowing through the middle-upper body.
  float backlit = exp(-pow(abs(p.x - tilt * 0.14), 2.0) / 0.17) * (1.0 - smoothstep(0.16, 0.86, depth));
  // Bright luminous upper wave rim right below the curving crest.
  float upperGlow = (1.0 - smoothstep(0.0, 0.25, depth)) * (0.58 + 0.42 * wallRamp);

  // Soft theme: smooth lush amber-style depth transition (c1 deep base -> c0 rich body -> c2 luminous crest & caustic).
  vec3 softCol = mix(c0, c1, smoothstep(0.26, 0.82, depth));
  softCol = mix(softCol, c2, clamp(upperGlow * (0.58 + 0.24 * g) + backlit * 0.36 * g + swirl * 0.14 * (1.0 - depth), 0.0, 0.92));

  // Flat theme: bold 3-band graphic cel shading (deep c1 lower third, vivid c0 middle, bright c2 upper wave band).
  float deepBand = step(0.54, depth - 0.06 * swirl);
  float hiBand = step(depth, 0.19 + 0.08 * wallRamp);
  vec3 flatCol = mix(c0, c1, deepBand);
  flatCol = mix(flatCol, c2, hiBand);

  vec3 bodyCol = mix(softCol, flatCol, S);

  // Bright curling lip & meniscus foam highlight line right along the top wave contour.
  float lipW = max(0.018 + 0.012 * crestAmt, 1.0 * PIXEL);
  float lipLine = stroke(dWaveSurf, lipW) * innerMask;
  bodyCol = mix(bodyCol, mix(c0, c2, 0.85), lipLine * mix(0.84, 0.96, S));

  // Subtle glowing outer halo in soft themes along the illuminated liquid edge.
  float waveGlow = (1.0 - S) * EDGE * 0.36 * clamp(g * 0.65, 0.2, 1.15) * halo(max(dFrontBody, 0.0), 0.08);
  vec4 frontLayer = vec4(inked(bodyCol, dFrontBody), frontFill * mix(0.92, 1.0, S));
  acc = lgwOver(frontLayer, acc);
  if (waveGlow > 0.005) {
    acc = lgwOver(acc, vec4(c2, waveGlow));
  }

  return vec4(acc.rgb, clamp(acc.a * edgeFade, 0.0, 1.0));
}`,
});
