// Storm cloud shapes: a billowing multi-dome cumulonimbus deck (`stormCloudBank`) with lit underside patches and
// sagging torn lower lobes, plus a jagged internal backlit cloud-cavity glow (`stormSheetFlash`). Both loop
// seamlessly over U in 0..1 when `drift` is an integer, never read T or SEED, and erode cleanly to empty on stop.
import { defineShape } from '../core/define.ts';

/**
 * Heavy churning cumulonimbus cloud bank built from overlapping drifting cloud domes over a sagging dark shelf,
 * with patchy underside illumination (c1 and c2) and ragged edge dissolution via `open`.
 */
export const stormCloudBank = defineShape({
  name: 'storm-cloud-bank',
  about:
    'A thick rolling band of billowing storm cloud domes in c0, shaded by darkness with lit underside patches in c1 ' +
    'and c2, sagging lower billows and clean edge erosion via open.',
  params: {
    /** How dark and heavy the cloud interior looks, 0.15..1. */
    darkness: 0.72,
    /** Depth of sagging lower cloud pouches, 0.1..1.2. */
    sag: 0.45,
    /** Whole horizontal drift cycles per period; negative drifts left, 0 holds steady. */
    drift: 1,
    /** Strength of the lit patches along the cloud underside and billow crests, 0.1..1.8. */
    under: 0.85,
    /** Constant per-play phase offset, 0..1. */
    phase: 0,
    /** Release openness 0..1: 1 is full cloud deck, 0 erodes everything cleanly to empty. */
    open: 1,
    /** Width/fullness share inside the quad, 0.4..1. */
    band: 0.92,
  },
  thin: '',
  glsl: `float sminCloud(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
vec4 shape(vec2 uv) {
  float cut = 1.0 - clamp(p_open, 0.0, 1.0);
  float uAng = 6.2831853 * p_drift * U;
  float ph = 6.2831853 * p_phase;
  float x1 = uv.x * 3.14159265 - uAng + ph;
  float x2 = uv.x * 6.2831853 - 2.0 * uAng + ph * 1.7 + 1.25;
  float x3 = uv.x * 9.4247779 - 2.0 * uAng - ph * 1.3 + 2.4;

  // Seven overlapping cumulus domes rolling periodically across [-0.75, 0.75] so every dome stays fully rounded
  // inside the quad with zero flat clipping against the left or right border.
  float spanX = 1.54 * p_band;
  float dCloud = 2.0;
  float domeHi = 0.0;
  for (int i = 0; i < 7; i++) {
    float fi = float(i);
    float slot = fract((fi + 0.5) / 7.0 + p_phase * 0.73 + p_drift * U);
    float cx = (slot - 0.5) * spanX;
    // Shrink domes smoothly as they enter and leave the left/right edges so nothing ever clips the quad.
    float edgeFade = smoothstep(0.02, 0.22, slot) * (1.0 - smoothstep(0.78, 0.98, slot));
    float hVar = 0.5 + 0.5 * sin(fi * 2.17 + ph * 1.3);
    float cy = 0.0 + 0.24 * hVar + 0.07 * sin(uAng + fi * 1.9);
    float rx = (0.21 + 0.09 * hVar) * p_band * (0.28 + 0.72 * edgeFade);
    float ry = (0.32 + 0.19 * hVar) * (0.22 + 0.78 * edgeFade);
    vec2 q = (uv - vec2(cx, cy)) / vec2(max(rx, 0.04), max(ry, 0.04));
    float dDome = (length(q) - 1.0) * min(rx, ry);
    dCloud = sminCloud(dCloud, dDome, 0.14);
    domeHi = max(domeHi, (1.0 - smoothstep(-0.22, 0.18, dDome)) * (0.55 + 0.45 * hVar));
  }

  // Heavy sagging lower storm shelf underneath the billowing domes.
  float shelfSide = 1.0 - smoothstep(0.46 * p_band, 0.84 * p_band, abs(uv.x));
  float sagWave = 0.20 + 0.26 * p_sag * (0.5 + 0.5 * sin(x1 + 1.2))
    + 0.14 * p_sag * sin(x2 - 0.6) + 0.07 * p_sag * sin(x3 + 0.5);
  float botY = -min(sagWave, 0.76) * shelfSide;
  float midTop = (0.18 + 0.10 * sin(x1 - 0.5)) * shelfSide;
  float dShelf = max(max(uv.y - midTop, botY - uv.y), abs(uv.x) - 0.82 * p_band);
  dCloud = sminCloud(dCloud, dShelf, 0.16);

  // Periodic convective folds for churning interior depth and organic torn dissolution on stop.
  float churn = 0.5 + 0.24 * sin(x1 + uv.y * 4.5) + 0.16 * cos(x2 - uv.y * 6.5) + 0.10 * sin(x3 + uv.y * 9.0);
  dCloud += cut * (0.56 + 0.42 * (1.0 - churn));
  // Softly guard the outer quad border so nothing clips.
  float borderD = max(abs(uv.x) - 0.92, abs(uv.y) - 0.90);
  dCloud = max(dCloud, borderD);

  float vFrac = clamp((uv.y - botY) / max(0.72 - botY, 0.15), 0.0, 1.0);

  // Brooding dark cloud mass: deeper in the heavy lower-middle core, slightly lifted along churning billow tops.
  float coreShade = mix(1.04 - 0.42 * p_darkness, 0.54 - 0.32 * p_darkness, smoothstep(0.12, 0.72, vFrac));
  coreShade *= 0.80 + 0.34 * churn + 0.14 * domeHi * smoothstep(0.45, 0.95, vFrac);
  vec3 col = c0 * clamp(coreShade, 0.14, 1.25);

  // Patchy underside illumination (c1 and c2) along the sagging belly plus subtle storm-lit upper billow rims.
  float belly = 1.0 - smoothstep(0.0, 0.46, vFrac);
  float patchA = smoothstep(0.28, 0.76, 0.5 + 0.32 * sin(x1 - 0.4) + 0.22 * cos(x2 + 1.1));
  float patchB = smoothstep(0.32, 0.78, 0.5 + 0.32 * cos(x1 + 1.9) + 0.22 * sin(x2 - 0.8));
  float crestRim = smoothstep(0.66, 0.95, vFrac) * smoothstep(0.44, 0.82, churn) * 0.42;
  col = mix(col, c1, clamp((belly * patchA * 0.80 + crestRim) * p_under, 0.0, 0.92));
  col = mix(col, c2, clamp(belly * patchB * 0.74 * p_under, 0.0, 0.88));

  float cov = fill(dCloud);
  float softHalo = EDGE * 0.36 * halo(max(dCloud, 0.0), 0.11) * (1.0 - smoothstep(0.60, 0.95, cut)) * step(0.2, EDGE);
  float a = clamp(max(cov, softHalo), 0.0, 1.0) * (1.0 - smoothstep(0.92, 0.99, cut));
  return vec4(inked(col, dCloud), a);
}`,
});

/**
 * Localized internal sheet-lightning glow flickering inside the cloud deck (never a full-screen flash).
 * Jagged cloud-cavity silhouette with an internal branching core vein: c0 core, c1 inner glow, c2 outer cavity.
 */
export const stormSheetFlash = defineShape({
  name: 'storm-sheet-flash',
  about:
    'A soft localized sheet-lightning glow inside a storm cloud: c0 core vein, c1 inner glow, c2 backlit cavity. ' +
    'Animate power 0..1 for brief internal flickers with no screen flash.',
  params: {
    /** Instantaneous flash strength, 0..1. 0 draws nothing. */
    power: 0,
    /** Horizontal spot inside the cloud quad, -0.55..0.55. */
    spot: 0,
    /** Whole horizontal drift cycles per period, matching the cloud bank. */
    drift: 1,
    /** Constant per-play phase offset, 0..1. */
    phase: 0,
  },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float pw = clamp(p_power, 0.0, 1.0);
  float uAng = 6.2831853 * p_drift * U;
  float ph = 6.2831853 * p_phase;
  vec2 q = vec2((uv.x - p_spot) * 1.45, (uv.y - 0.02) * 2.1);

  // Irregular cloud-rift pocket: two offset lobes modulated by craggy cloud folds so flat themes never read as a plain oval.
  float ang = atan(q.y, q.x);
  float crag = 0.16 * sin(ang * 3.0 + ph) + 0.11 * cos(ang * 5.0 - uAng + ph * 1.7)
    + 0.08 * sin(uv.x * 11.0 - uAng + uv.y * 6.0);
  float rad = pw * 0.66;
  float dLobeA = length(q - vec2(-0.14 * pw, 0.04 * pw)) - rad * 0.85;
  float dLobeB = length(q - vec2(0.18 * pw, -0.05 * pw)) - rad * 0.72;
  float dist = min(dLobeA, dLobeB) + crag * pw;

  // Jagged internal sheet-lightning vein threading through the backlit cloud cavity.
  float zig = 0.11 * sin(uv.x * 14.0 + ph * 2.1) + 0.055 * cos(uv.x * 29.0 - ph * 1.3);
  float veinD = abs(q.y - zig) + max(0.0, abs(q.x) - rad * 0.92);
  float branchD = abs((q.y - zig) - 0.55 * (q.x - 0.08)) + max(0.0, abs(q.x - 0.12) - rad * 0.45);
  float vein = (1.0 - smoothstep(0.0, 0.14, min(veinD, branchD))) * pw;
  float inner = smoothstep(max(rad * 1.1, 0.01), 0.0, length(q));

  vec3 col = mix(c2, c1, clamp(inner * 1.1, 0.0, 1.0));
  col = mix(col, c0, clamp(vein * 0.95 + inner * inner * 0.4, 0.0, 1.0));

  float flatA = max(fill(dist), fill(min(veinD, branchD) - 0.06 * pw)) * step(0.10, pw);
  float softA = clamp(max(fill(dist) * 0.76, halo(max(dist, 0.0), 0.36) * 0.90) * pw, 0.0, 1.0);
  float a = mix(flatA, softA, step(0.2, EDGE));
  float bound = (1.0 - smoothstep(0.74, 0.92, abs(uv.x))) * (1.0 - smoothstep(0.70, 0.90, abs(uv.y)));
  return vec4(col, a * bound);
}`,
});
