// Custom shapes for earth.sand-construct-shedding-grains: a standing fantasy sand-construct torso with a
// raised sandstone shoulder & arm shedding grains, plus a wind-rippled dune catch-cone at its foot.
import { defineShape } from '../core/define.ts';

/**
 * Standing sculpted fantasy sand construct (tapered chest, weathered golem head, and raised broad shoulder/arm)
 * rooted in the desert dune. As the arm shifts gently with p_tilt, grains loosen off the sunlit shoulder ridge.
 * On flat-theme close (p_thin: 1 -> 0), the construct sinks smoothly back down into the sand floor.
 * c0 is the compacted sandstone body, c1 the sunlit upper shoulder & head crest, c2 the carved joint seams & glints.
 */
export const sandShoulder = defineShape({
  name: 'sand-shoulder',
  about: 'A sculpted fantasy sand-construct torso, head and raised arm rooted in sand, shedding grains from its shoulder.',
  params: { tilt: 0.08, shift: 0, thin: 1, scale: 1 },
  glsl: `float sdSegS(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0.0, 1.0);
  return length(pa - ba * h);
}

float sminS(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 1e-4), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

vec2 rotS(vec2 p, float a) {
  float c = cos(a);
  float s = sin(a);
  return vec2(c * p.x - s * p.y, s * p.x + c * p.y);
}

vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float sc = clamp(p_scale, 0.0, 1.5);
  float th = clamp(p_thin, 0.0, 1.0);
  if (sc <= 0.001 || th <= 0.001) return vec4(0.0);

  vec2 p = uv / sc;
  // On close (th: 1 -> 0), the sand construct slumps smoothly downward into the dune base at y = -0.68.
  float sink = (1.0 - smoothstep(0.0, 0.92, th)) * 1.15;
  vec2 q = p + vec2(0.0, sink - p_shift * 0.04);
  float limbThin = smoothstep(0.0, 0.35, th);
  float pixFloor = PIXEL > 0.0 ? PIXEL * 0.85 * limbThin : 0.0;

  // Standing broad sand-golem torso rooted at the dune base (-0.68) up to the collarbone (+0.26).
  float torsoW = max(0.24 * (0.55 + 0.45 * limbThin), pixFloor);
  float dTorso = sdSegS(q, vec2(-0.26, -0.64), vec2(-0.22, 0.24)) - torsoW;
  // Left resting shoulder flank rounding out the figure silhouette.
  float dLeftSh = sdSegS(q, vec2(-0.48, -0.22), vec2(-0.36, 0.20)) - max(0.145 * (0.55 + 0.45 * limbThin), pixFloor);
  // Sculpted sand-golem head & brow cresting cleanly above the shoulders.
  float dHead = length((q - vec2(-0.24, 0.58)) * vec2(1.06, 0.92)) - max(0.175 * (0.55 + 0.45 * limbThin), pixFloor);

  // Raised right shoulder & outstretched arm pivoting from the shoulder joint (-0.02, 0.22).
  vec2 shPivot = vec2(-0.02, 0.22);
  vec2 armP = rotS(q - shPivot, p_tilt) + shPivot;
  float armW = max(0.135 * (0.55 + 0.45 * limbThin), pixFloor);
  float dShoulder = sdSegS(armP, vec2(-0.04, 0.22), vec2(0.32, 0.22)) - armW * 1.15;
  float dForearm = sdSegS(armP, vec2(0.32, 0.22), vec2(0.56, 0.36)) - armW * 0.82;

  float kU = 0.085;
  float dBody = sminS(sminS(dTorso, dLeftSh, kU), dHead, kU * 0.75);
  dBody = sminS(dBody, sminS(dShoulder, dForearm, kU * 0.65), kU);
  // Clip cleanly at the dune floor line y = -0.68 so the figure stands rooted and sinks smoothly into the sand.
  dBody = max(dBody, -0.68 - p.y);

  // Carved sandstone joint fissure along the raised shoulder crest & chest strata where dry grains loosen.
  float seamW = max(0.024 * limbThin, pixFloor * 0.7);
  float dSeam1 = sdSegS(armP, vec2(-0.02, 0.32), vec2(0.36, 0.30)) - seamW;
  float dSeam2 = sdSegS(q, vec2(-0.40, 0.06), vec2(-0.04, 0.10)) - seamW * 0.9;
  float dEye = length(q - vec2(-0.15, 0.60)) - max(0.036 * limbThin, pixFloor * 0.75);
  float dSeams = min(min(dSeam1, dSeam2), dEye);

  float edgeSafe = 1.0 - smoothstep(0.86, 0.96, max(abs(uv.x), abs(uv.y)));
  float soft = step(0.2, EDGE);
  float bodyA = fill(dBody);
  float glowA = soft * EDGE * 0.38 * halo(max(dBody, 0.0), 0.11);
  float minVis = soft > 0.5 ? 1.0 : step(0.75 * px, 0.28 * sc);
  float a = clamp(max(bodyA, glowA), 0.0, 1.0) * minVis * edgeSafe * smoothstep(0.0, 0.1, th);

  // Sunlit top ridge & raised shoulder (c1) grades into deeper compacted torso (c0); joint seams & eye gleam (c2).
  float topLight = smoothstep(-0.42, 0.48, q.y + q.x * 0.32);
  float strata = 0.5 + 0.5 * sin(q.y * 22.0 + q.x * 3.5);
  float seamSel = (1.0 - smoothstep(-0.014, 0.018, dSeams)) * (1.0 - smoothstep(-0.03, 0.03, dBody));
  vec3 col = mix(c0, c1, clamp(topLight * 0.84 + strata * 0.16, 0.0, 1.0));
  col = mix(col, c2, clamp(seamSel * 0.95, 0.0, 1.0));

  float inkD = dBody * max(1.0, 0.11 / max(0.18 * (0.55 + 0.45 * limbThin), 1e-4));
  return vec4(inked(col, inkD), a);
}`,
});

/**
 * Low wind-rippled desert sand dune and fresh spill cone collecting beneath a shedding sand construct.
 * Gently swells and ripples as bouncing grains strike its crest, flattening cleanly on close.
 * c0 is the shaded dune slope, c1 the sunlit dune crest & spill cone, c2 the bright wind-ripple highlights.
 */
export const duneFootCone = defineShape({
  name: 'dune-foot-cone',
  about: 'A wind-rippled desert sand dune crest and spill cone collecting shed grains at the foot of a construct.',
  params: { swell: 0.5, depth: 1, thin: 1, scale: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float sc = clamp(p_scale, 0.0, 1.5);
  float th = clamp(p_thin, 0.0, 1.0);
  if (sc <= 0.001 || th <= 0.001) return vec4(0.0);

  vec2 p = uv / sc;
  float dp = clamp(p_depth, 0.5, 1.7);
  float sw = clamp(p_swell, 0.0, 1.0);
  float rise = smoothstep(0.0, 0.92, th);

  // Broad wind-carved dune base beneath the construct + fresh spill cone on the right where shoulder grains land.
  float hMound = (0.28 + 0.14 * min(dp, 1.4)) * rise;
  float moundY = -0.44 + hMound * exp(-p.x * p.x * 2.2) + (0.16 + 0.06 * sw) * rise * exp(-(p.x - 0.30) * (p.x - 0.30) * 10.0);
  float baseY = -0.52;
  float halfX = 0.84 * (0.72 + 0.28 * rise);

  float dx = abs(p.x) - halfX;
  float dy = max(p.y - moundY, baseY - p.y);
  float dDune = length(max(vec2(dx, dy), 0.0)) + min(max(dx, dy), 0.0) - 0.03 * rise;

  float edgeSafe = 1.0 - smoothstep(0.86, 0.96, max(abs(uv.x), abs(uv.y)));
  float soft = step(0.2, EDGE);
  float bodyA = fill(dDune);
  float glowA = soft * EDGE * 0.36 * halo(max(dDune, 0.0), 0.12);
  float minVis = soft > 0.5 ? 1.0 : step(0.75 * px, 0.28 * sc);
  float a = clamp(max(bodyA, glowA), 0.0, 1.0) * minVis * edgeSafe * smoothstep(0.0, 0.12, th);

  // Sunlit dune crest (c1) on the upper face, wind-carved sand ripples & bounce gleam (c2) along the spill cone.
  float crest = smoothstep(baseY + 0.04, moundY - 0.01, p.y);
  float ripple = smoothstep(0.55, 0.92, sin(p.x * 16.0 - p.y * 8.0 - sw * 3.14159)) * crest;
  float rimGlint = (1.0 - smoothstep(0.0, 0.07, abs(p.y - moundY))) * (1.0 - smoothstep(0.0, 0.55, abs(p.x - 0.28)));
  vec3 col = mix(c0, c1, clamp(crest * 0.85, 0.0, 1.0));
  col = mix(col, c2, clamp(max(ripple * 0.55, rimGlint * 0.88), 0.0, 1.0));

  float inkD = dDune * max(1.0, 0.11 / max(0.14 * rise, 1e-4));
  return vec4(inked(col, inkD), a);
}`,
});
