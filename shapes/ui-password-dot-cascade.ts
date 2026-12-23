// Custom WGSL-portable shapes for ui.password-dot-cascade:
// 1. brassLockplate: a beveled horizontal lockplate with aspect-true circular rivets, recessed trough and empty dot sockets.
// 2. cascadeDotsRow: perfectly round masked entry dots seated in the lockplate slots that light, swell and settle left-to-right.
// 3. cascadePopRings: perfectly round outward keystroke rings blooming around each slot as its dot lights.
import { defineShape } from '../core/define.ts';

export const brassLockplate = defineShape({
  name: 'password-brass-lockplate',
  about: 'A beveled brass lockplate with corner rivets, a recessed entry trough and evenly spaced round empty dot sockets.',
  thin: '',
  params: {
    slots: 6,
    fill: 0.5,
    glow: 1,
    dotScale: 1,
  },
  glsl: `float sdBoxR(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

vec4 shape(vec2 uv) {
  // Work in isotropic coordinates (x scaled by ASPECT) so bevels, rivets and circular sockets are perfectly round.
  float asp = max(ASPECT, 0.5);
  vec2 p = vec2(uv.x * asp, uv.y);
  float halfX = 0.78 * asp;
  float halfY = 0.5;

  float plateD = sdBoxR(p, vec2(halfX, halfY), 0.14);
  float innerBevelD = sdBoxR(p, vec2(halfX - 0.1, halfY - 0.09), 0.1);
  float troughD = sdBoxR(p, vec2(halfX - 0.18, halfY - 0.17), 0.08);

  float aa = EDGE > 0.2 ? 0.022 : max(0.01, PIXEL * 0.9);

  // Outer beveled brass face (c0 primary) with metallic sheen sweep (c1 accent) tracking the active keystroke.
  float topLight = clamp((p.y + halfY) / (2.0 * halfY), 0.0, 1.0);
  vec3 brassFace = mix(mix(c2, c0, 0.58), c0, 0.32 + 0.68 * topLight);

  float sheenX = mix(-halfX * 0.8, halfX * 0.8, clamp(p_fill, 0.0, 1.0));
  float sheenBand = exp(-pow(abs((p.x - sheenX - p.y * 0.45) * 2.4), 2.0));
  brassFace = mix(brassFace, c1, sheenBand * (0.28 + 0.22 * clamp(p_glow, 0.0, 1.5)));

  // Inner chamfer ring framing the recessed slot channel.
  float bevelRim = (1.0 - smoothstep(-aa, aa, innerBevelD)) * smoothstep(-aa, aa, troughD);
  vec3 col = mix(brassFace, mix(c0, c2, 0.48), bevelRim * 0.48);

  // Four round corner mounting rivets.
  vec2 rivetP = abs(p) - vec2(halfX - 0.09, halfY - 0.09);
  float rivetD = length(rivetP) - 0.055;
  float rivetMask = 1.0 - smoothstep(-aa, aa, rivetD);
  col = mix(col, c2 * 0.72, rivetMask * 0.9);

  // Deep recessed entry trough (c2 secondary) holding the masked-dot sockets.
  float inTrough = 1.0 - smoothstep(-aa, aa, troughD);
  vec3 troughCol = c2 * (0.64 + 0.16 * (1.0 - topLight));
  col = mix(col, troughCol, inTrough);

  // Evenly spaced, perfectly round empty circular dot sockets along the trough (zero loops).
  float span = (halfX - 0.24) * 2.0;
  float n = max(3.0, floor(p_slots + 0.5));
  float stepX = span / n;
  float idx = clamp(floor((p.x + span * 0.5) / stepX), 0.0, n - 1.0);
  float slotX = -span * 0.5 + (idx + 0.5) * stepX;
  float sockR = min(stepX * 0.42, min(stepX * 0.35, 0.19) * clamp(p_dotScale, 0.6, 1.35));
  float sockD = length(p - vec2(slotX, 0.03)) - sockR;
  float sockMask = (1.0 - smoothstep(-aa, aa, sockD)) * inTrough;
  float sockRing = (1.0 - smoothstep(0.02, 0.02 + aa, abs(sockD))) * inTrough;
  col = mix(col, c2 * 0.36, sockMask);
  col = mix(col, c0, sockRing * 0.62);

  float a = fill(plateD);
  return vec4(inked(col, plateD), a);
}`,
});

export const cascadeDotsRow = defineShape({
  name: 'password-cascade-dots',
  about: 'A horizontal row of round masked dots that light left-to-right, swell with a keystroke bloom and settle into their slots.',
  thin: '',
  params: {
    slots: 6,
    fill: 0.5,
    clear: 0,
    glow: 1,
    dotScale: 1,
    swell: 0.45,
  },
  glsl: `vec4 shape(vec2 uv) {
  float asp = max(ASPECT, 0.5);
  vec2 p = vec2(uv.x * asp, uv.y);
  float halfX = 0.78 * asp;
  float span = (halfX - 0.24) * 2.0;
  float n = max(3.0, floor(p_slots + 0.5));
  float stepX = span / n;
  float idx = clamp(floor((p.x + span * 0.5) / stepX), 0.0, n - 1.0);
  float slotX = -span * 0.5 + (idx + 0.5) * stepX;

  // Per-slot activation age as fill sweeps left to right across 0..n, and clean clear sweep at loop end.
  float lead = p_fill * (n + 0.85) - idx;
  float clearCut = p_clear * (n + 1.0) - idx;
  float lit = clamp(lead, 0.0, 1.0) * (1.0 - clamp(clearCut, 0.0, 1.0));
  if (lit <= 0.002) return vec4(c0, 0.0);

  // Expressive keystroke swell overshoot right as this slot lights, then smoothly settles into the socket.
  float hitAge = clamp(lead, 0.0, 1.6);
  float popWave = sin(min(hitAge, 1.0) * 3.14159) * (1.0 - smoothstep(0.55, 1.3, hitAge));
  float radMul = clamp(lit * 1.18, 0.0, 1.0) * (1.0 + p_swell * 0.48 * popWave);

  float baseR = min(stepX * 0.39, min(stepX * 0.33, 0.18) * clamp(p_dotScale, 0.6, 1.35));
  float r = baseR * radMul;
  vec2 dp = p - vec2(slotX, 0.03);
  float dist = length(dp);
  float d = dist - r;

  float aa = EDGE > 0.2 ? 0.02 : max(0.01, PIXEL * 0.9);
  // Vivid lit dot in c0 (accent) with glowing core highlight c1 (core/primary) and subtle c2 rim.
  float coreR = r * clamp(0.38 + 0.22 * p_glow + 0.2 * popWave, 0.3, 0.82);
  float onCore = 1.0 - smoothstep(-aa, aa + 0.03 * EDGE, dist - coreR);
  float rimBand = smoothstep(r * 0.72, r, dist);

  vec3 col = mix(c0, c2, rimBand * 0.28);
  col = mix(col, c1, onCore * (0.48 + 0.32 * clamp(p_glow, 0.0, 1.5)));
  // Crisp upper-left domed specular highlight bead.
  float specD = length(dp - vec2(-r * 0.28, r * 0.28)) - r * 0.22;
  float specMask = 1.0 - smoothstep(-aa, aa, specD);
  col = mix(col, c1, specMask * 0.78);

  float bodyA = fill(d);
  if (EDGE > 0.2) {
    float gRad = min(r * (0.7 + 0.5 * p_glow + 0.4 * popWave), 0.24);
    float g = halo(max(d, 0.0), max(gRad, 0.03)) * EDGE * clamp(0.32 + 0.42 * p_glow + 0.35 * popWave, 0.0, 1.0);
    vec3 outCol = mix(c0, col, clamp(bodyA * 1.2, 0.0, 1.0));
    return vec4(outCol, clamp(max(bodyA, g), 0.0, 1.0));
  }
  return vec4(inked(col, d), bodyA);
}`,
});

export const cascadePopRings = defineShape({
  name: 'password-dot-pop-rings',
  about: 'Short round outward confirmation rings blooming around each lockplate slot at the instant its keystroke dot lights.',
  thin: '',
  params: {
    slots: 6,
    fill: 0.5,
    reach: 1,
    glow: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float asp = max(ASPECT, 0.5);
  vec2 p = vec2(uv.x * asp, uv.y);
  float halfX = 0.78 * asp;
  float span = (halfX - 0.24) * 2.0;
  float n = max(3.0, floor(p_slots + 0.5));
  float stepX = span / n;
  float idx = clamp(floor((p.x + span * 0.5) / stepX), 0.0, n - 1.0);
  float slotX = -span * 0.5 + (idx + 0.5) * stepX;

  float age = p_fill * (n + 0.85) - idx;
  if (age <= 0.01 || age >= 1.45) return vec4(c0, 0.0);

  float u = clamp(age / 1.45, 0.0, 1.0);
  float easeU = 1.0 - pow(1.0 - u, 3.0);
  float maxR = min(stepX * 0.58, 0.34) * clamp(p_reach, 0.45, 1.55);
  float rad = mix(maxR * 0.32, maxR, easeU);
  float w = mix(0.085, 0.0, u);
  if (w < 0.005) return vec4(c0, 0.0);

  float d = abs(length(p - vec2(slotX, 0.03)) - rad) - w * 0.5;
  vec3 col = mix(c0, c1, u * 0.5);

  float bodyA = fill(d);
  if (EDGE > 0.2) {
    float g = halo(max(d, 0.0), w * 1.1 + 0.025) * EDGE * 0.48 * (1.0 - u) * clamp(p_glow, 0.3, 1.5);
    return vec4(col, clamp(max(bodyA, g) * (1.0 - u * 0.45), 0.0, 1.0));
  }
  float inkD = d * max(1.0, 0.14 / max(w, 1e-4));
  return vec4(inked(col, inkD), bodyA);
}`,
});
