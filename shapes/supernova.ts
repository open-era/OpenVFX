// Supernova shapes: a radiant star core with diffraction spikes (for collapse, eruption sphere, and pulsar remnant)
// and an expanding nebula shell of torn glowing gas filaments painted in c0 (primary), c1 (accent) and c2 (secondary).
import { defineShape } from '../core/define.ts';

/**
 * A blazing star core with crisp diffraction spikes and optional turbulent plasma corona.
 * c0 is the main body, c1 the hot centre, c2 the outer spikes and flare edge.
 */
export const starCore = defineShape({
  name: 'star-core',
  about: 'A radiant star with a c1 core, c0 blazing body and c2 diffraction spikes. Shrink radius and spikes to end cleanly.',
  params: {
    /** Core sphere radius in uv units. */
    radius: 0.38,
    /** Number of diffraction spikes (rounded to an even whole number, at least 4). */
    spikes: 4,
    /** Reach of the diffraction spikes in uv units (0 for no spikes). */
    spikeLen: 0.82,
    /** Half-width of the spikes near the core, in uv units. */
    spikeW: 0.08,
    /** Turbulent plasma rim around the sphere (0 for a clean star point, up to 0.35 for an erupting orb). */
    corona: 0.0,
    /** Rotation offset in turns. */
    spin: 0.0,
    /** Soft glow halo strength on soft themes (scaled by EDGE inside the shader). */
    bloom: 1.0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float edgeMask = (1.0 - smoothstep(0.88, 0.98, r));
  float s = fract(SEED * 17.31);
  vec2 q = rot2(p_spin * 6.2831853) * uv;
  float ang = atan(q.y, q.x);
  vec2 dir = q / max(r, 0.0001);

  // Boiling solar-plasma rim when p_corona > 0.
  float boil = fbm(dir * 3.4 + vec2(U * 2.6, s * 13.7));
  float fine = fbm(dir * 6.8 - vec2(U * 3.2, s * 7.1));
  float coreR = p_radius * (1.0 + p_corona * ((boil - 0.45) * 0.72 + (fine - 0.5) * 0.35));
  float dCore = r - coreR;

  // Star diffraction spikes: exact sloped diamond needles tapering to razor points (never blunt bars).
  float nSpikes = max(4.0, floor(p_spikes * 0.5 + 0.5) * 2.0);
  float sector = 6.2831853 / nSpikes;
  float aMod = abs(mod(ang + sector * 0.5, sector) - sector * 0.5);
  float along = r * cos(aMod);
  float perp = r * sin(aMod);
  float lenS = max(p_spikeLen, 0.01);
  float wS = max(p_spikeW, 0.004);
  vec2 nEdge = normalize(vec2(wS, lenS));
  float dSpike = max(dot(vec2(along, perp) - vec2(lenS, 0.0), nEdge), -along);

  float hasSpikes = step(0.01, p_spikeLen);
  float dShape = mix(dCore, min(dCore, dSpike), hasSpikes);

  // Taper local edge width along the needle so soft themes sharpen cleanly to a pinpoint instead of a blunt tip.
  float frac = clamp(along / lenS, 0.0, 1.0);
  float localW = max(0.03, wS * (1.0 - frac) * 2.4);
  float coreA = fill(dCore);
  float tipMask = mix(1.0, smoothstep(lenS, lenS * 0.72, along), step(0.15, EDGE));
  float spikeA = fillw(dSpike, localW) * tipMask * hasSpikes;
  float optical = EDGE * 0.85 * p_bloom * hasSpikes * pow(max(0.0, 1.0 - frac), 1.9)
    * exp(-perp / (0.010 + 0.030 * (1.0 - frac))) * step(0.0, along);
  float bodyA = max(coreA, spikeA);
  float glowA = EDGE * 0.65 * p_bloom * halo(max(dCore, 0.0), 0.16 + 0.14 * p_corona);
  float alpha = clamp(max(max(bodyA, glowA), optical), 0.0, 1.0) * edgeMask;

  // Tight hot c1 heart -> blazing c0 plasma body -> c2 razor spikes and turbulent outer flares.
  float rNorm = clamp(r / max(coreR, 0.02), 0.0, 1.5);
  float coreCut = smoothstep(0.12, 0.54, rNorm);
  vec3 bodyCol = mix(c1, c0, coreCut);
  float onSpike = smoothstep(0.60, 1.05, rNorm);
  float rimFlare = smoothstep(0.55, 0.98, rNorm) * (0.45 + 0.55 * boil) * clamp(p_corona * 2.5, 0.0, 1.0);
  vec3 col = mix(bodyCol, c2, clamp(max(onSpike, rimFlare), 0.0, 1.0));

  float inkD = dShape * mix(1.0, 1.85, onSpike);
  return vec4(inked(col, inkD), alpha);
}`,
});

/**
 * An expanding supernova nebula shell of organically torn glowing gas filaments.
 * c0 is the main glowing gas (primary), c1 the leading torn filaments and bright knots (accent),
 * and c2 the trailing inner cloud pockets (secondary).
 * Animate `radius` outward and `dissolve` from 0 to 1 so flat themes erode cleanly into broken cosmic arcs
 * and then vanish with zero ghosts, hairlines or checkers.
 */
export const nebulaShell = defineShape({
  name: 'nebula-shell',
  about: 'An expanding supernova shell of torn cosmic gas filaments in c0 (main), c1 (accent ridges) and c2 (trailing clouds).',
  params: {
    /** Outer shell radius in uv units (keep <= 0.88 so nothing clips the quad). */
    radius: 0.84,
    /** Shell band thickness as a share of radius. */
    thick: 0.5,
    /** Major torn filament count around the shell (rounded to a whole number for seamless wrap). */
    filaments: 6,
    /** How shredded and torn the gas shell is, 0..1. */
    tear: 0.68,
    /** Expansion shear phase driving organic outward filament tearing. */
    drift: 0.4,
    /** Dissolution 0..1: breaks the shell into separate glowing filament arcs and shrinks knots to zero at 1. */
    dissolve: 0.0,
    /** Soft outer halo strength on soft themes (multiplied by EDGE inside the shader). */
    bloom: 1.0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float edgeMask = (1.0 - smoothstep(0.90, 0.985, r));
  float s1 = fract(SEED * 23.17);
  float s2 = fract(SEED * 41.73 + 0.37);
  vec2 dir = uv / max(r, 0.0001);

  // Domain-warped Cartesian coordinates: 100% seamless (zero atan seam) and strongly distinct per seed.
  vec2 spun = rot2(s1 * 6.2831853 + p_drift * 0.14) * dir;
  float warpX = fbm(spun * 2.2 + vec2(s1 * 11.0, s2 * 7.0)) - 0.5;
  float warpY = fbm(spun * 2.2 + vec2(s2 * 13.0 + 4.3, s1 * 9.0 + 2.1)) - 0.5;
  vec2 wPos = spun * (1.15 + r * 1.55) + vec2(warpX, warpY) * (0.5 + 0.65 * p_tear);

  // Multi-scale turbulence + ridged Rayleigh-Taylor cosmic filament tendrils.
  float nMacro = fbm(wPos * 1.75 + vec2(p_drift * 0.38, s1 * 5.7));
  float nMid = fbm(wPos * 3.5 - vec2(r * 1.8 - p_drift * 0.72, s2 * 11.4));
  float nFine = fbm(wPos * 6.8 + vec2(r * 2.5 - p_drift * 1.05, s1 * 8.9 + 3.1));

  // Asymmetric harmonic blend: combines nFil with an irregular sub-harmonic so the silhouette feels wild and organic.
  float ang = atan(spun.y, spun.x);
  float nFil = max(2.0, floor(p_filaments + 0.5));
  float nSub = max(1.0, nFil - 2.0);
  float angWarp = ang + (nMacro - 0.5) * 1.9 * p_tear;
  float h1 = 0.5 + 0.5 * cos(nFil * angWarp + s1 * 6.2831853);
  float h2 = 0.5 + 0.5 * cos(nSub * ang - s2 * 6.2831853 + warpX * 2.8);
  float asym = mix(0.62, h1 * 0.54 + h2 * 0.46, 0.52 + 0.48 * p_tear);

  // Ridged gas tendrils with sharp torn rifts carving through the shell as it expands.
  float ridgeA = 1.0 - abs(nMid * 2.0 - 1.0);
  float ridgeB = 1.0 - abs(nFine * 2.0 - 1.0);
  float tendrils = pow(ridgeA, 1.3) * 0.6 + pow(ridgeB, 1.55) * 0.4;
  float web = mix(0.56 + 0.44 * nMacro, asym * 0.34 + tendrils * 0.66, p_tear);

  // Sprawling ragged outer edge with protruding filament fingers and a deeply torn hollow centre.
  float finger = pow(asym, 1.4) * (0.14 + 0.16 * p_tear) + (nMacro - 0.45) * 0.18;
  float rOut = min(0.92, p_radius * (0.78 + finger));
  float band = rOut * clamp(p_thick * (0.48 + 0.85 * nMacro * (0.45 + 0.55 * h2)), 0.15, 0.72);
  float rIn = max(0.05, rOut - band);

  // Signed distance to the torn filament shell.
  // Rifts tear gaps right through the ring into shredded cosmic arcs, and dissolve erodes them cleanly to 0.
  float dBand = max(r - rOut, rIn - r);
  float rift = (0.58 - web) * (0.10 + 0.30 * p_tear);
  float erode = p_dissolve * (0.04 + 0.25 * p_dissolve);
  float d = dBand + max(0.0, rift) + erode;

  // Detached wispy filaments trailing off the outer shock front on soft themes.
  float wispMask = smoothstep(rOut * 0.62, rOut * 0.90, r) * (1.0 - smoothstep(rOut * 0.94, min(0.93, rOut + 0.15), r));
  float wisp = EDGE * 0.48 * p_bloom * (1.0 - p_dissolve) * pow(abs(ridgeB), 2.0) * wispMask * (0.4 + 0.6 * p_tear);

  // On flat themes, cut slivers thinner than ~1.5 pixels cleanly off so no dark ink hairlines linger.
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float minThick = mix(px * 1.25 * p_dissolve, 0.0, step(0.15, EDGE));
  float liveMask = step(p_dissolve, 0.992) * step(minThick, -d + mix(0.0, 0.5, step(0.15, EDGE)));

  float fillA = fillw(d, 0.46) * liveMask;
  float glowA = EDGE * 0.70 * p_bloom * (1.0 - p_dissolve) * halo(max(d, 0.0), 0.13) * step(p_dissolve, 0.995);
  float alpha = clamp(max(max(fillA, glowA), wisp * step(p_dissolve, 0.995)), 0.0, 1.0) * edgeMask;

  // Three bold, cosmic colour zones across the torn shell:
  // inner trailing clouds = c2 (secondary), mid glowing gas = c0 (primary), outer torn filaments & knots = c1 (accent).
  float tRad = clamp((r - rIn) / max(rOut - rIn, 0.02), 0.0, 1.0);
  float softMix = mix(0.04, 0.16, EDGE);
  float innerW = 1.0 - smoothstep(0.30 - softMix, 0.48 + softMix, tRad + (nMacro - 0.5) * 0.28);
  float outerW = smoothstep(0.55 - softMix, 0.72 + softMix, tRad + (ridgeA - 0.5) * 0.35);
  float knotW = smoothstep(0.68 - softMix * 0.5, 0.85, tendrils) * smoothstep(0.18, 0.65, tRad);

  vec3 col = mix(c0, c2, innerW);
  col = mix(col, c1, clamp(max(outerW, knotW), 0.0, 1.0));

  // Scale ink outline down as filaments thin so toon keeps bright colourful arcs instead of dark hairlines.
  float inkD = d * (1.0 + 2.4 * p_dissolve);
  return vec4(inked(col, inkD), alpha);
}`,
});
