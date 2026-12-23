import { defineShape } from '../core/define.ts';

export const downTuft = defineShape({
  name: 'down-tuft',
  about: 'A glowing tuft of down held at its seed knot: a soft bright heart ringed by a wide fan of fine curved filaments that sway and pulse.',
  params: { strands: 14, spread: 1.22, curl: 0.38, sway: 0, shine: 0.6, vary: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  // The anchor at the bottom sits on the hooked tip; the fan and heart hang above it.
  vec2 anchor = vec2(0.0, -0.76);
  float push = p_sway * 0.16;
  vec2 hub = vec2(push * 0.4, -0.42);
  vec2 heart = vec2(push * 0.75, -0.18);
  float swell = 0.88 + 0.12 * p_shine;

  // Bright seed knot at the hooked tip.
  vec2 sd = (uv - anchor) * vec2(1.0, 1.1);
  float rSeed = length(sd);
  float dSeed = rSeed - 0.095;
  vec3 seedCol = inked(mix(c1, c2, (1.0 - smoothstep(0.02, 0.095, rSeed))), dSeed);
  float aSeed = fillw(dSeed, 0.16);

  // Short stalk from the seed to the hub.
  float stT = clamp((uv.y - anchor.y) / max(hub.y - anchor.y, 0.01), 0.0, 1.0);
  float stX = mix(anchor.x, hub.x, stT) - 0.03 * sin(stT * 3.14159) * p_sway;
  float dStalk = max(abs(uv.x - stX) - (0.044 - 0.016 * stT), max(anchor.y - uv.y, uv.y - hub.y - 0.08));
  vec3 stalkCol = mix(c0, c1, stT);
  float aStalk = fillw(dStalk, 0.075);

  // Wide fan of glowing filaments out of the hub.
  vec2 q = uv - hub;
  float r = length(q);
  float ang = atan(q.x, q.y);
  float cellf = (ang / p_spread + 1.0) * 0.5 * p_strands;
  float ci = floor(cellf);
  float h1 = hash21(vec2(ci * 1.73 + p_vary * 41.0, 2.3));
  float h2 = hash21(vec2(ci * 2.41 + p_vary * 17.0, 8.1));
  float baseAng = ((ci + 0.5) / max(p_strands, 1.0) * 2.0 - 1.0) * p_spread;
  float bend = baseAng * (1.0 + p_curl * r * 0.35)
             + (h1 - 0.5) * 0.4 * r * r
             + p_sway * (0.35 + 0.65 * r) * 0.35;
  float da = abs(ang - bend) * max(r, 0.04);
  float env = min(1.18, 0.78 / max(sin(abs(baseAng) * 1.06 + 0.06), 0.34));
  float len = env * (0.74 + 0.26 * h2) * swell;
  float tt = clamp(r / max(len, 0.01), 0.0, 1.0);
  float halfW = (0.074 + 0.026 * h1) * mix(1.0, 0.34, tt);
  float dFil = max(da - halfW, max(r - len, 0.09 - r));
  float valid = step(0.0, ci) * step(ci, p_strands - 1.0);
  vec3 filCol = mix(mix(c2, c0, smoothstep(0.06, 0.45, tt)), c1, smoothstep(0.5, 0.92, tt));
  float aFil = fillw(dFil, 0.11) * valid;

  // Compact bright downy heart at the hub.
  vec2 hq = (uv - heart) * vec2(1.06, 0.94);
  float hr = length(hq);
  float hang = atan(hq.x, hq.y);
  float lobes = 0.4 + 0.04 * sin(hang * 5.0 + p_vary * 6.28) + 0.025 * sin(hang * 8.0 + 1.7)
              + 0.014 * sin(hang * 13.0 + p_vary * 3.1);
  float cloudR = lobes * swell;
  float dCloud = hr - cloudR;
  float cr = clamp(hr / max(cloudR, 0.01), 0.0, 1.0);
  vec3 cloudCol = mix(mix(c2, c0, smoothstep(0.0, 0.42, cr)), c1, smoothstep(0.48, 0.95, cr));
  cloudCol = inked(cloudCol, dCloud);
  float aCloud = fillw(dCloud, 0.45);

  // Soft halo in soft themes only, so flat themes stay clean.
  vec2 hc = heart + vec2(0.0, 0.14);
  float haloR = max(length((uv - hc) * vec2(1.0, 0.92)) - cloudR * 0.4, 0.0);
  float aHalo = EDGE * (0.34 + 0.42 * p_shine) * max(halo(haloR, 0.56), 0.55 * halo(max(dFil, 0.0), 0.1) * valid);
  vec3 haloCol = mix(c0, c2, 0.28 + 0.3 * p_shine);

  // Composite back to front, premultiplied so straight alpha comes out clean.
  vec3 pc = haloCol * aHalo;
  float a = aHalo;
  pc = stalkCol * aStalk + pc * (1.0 - aStalk);
  a = aStalk + a * (1.0 - aStalk);
  pc = cloudCol * aCloud + pc * (1.0 - aCloud);
  a = aCloud + a * (1.0 - aCloud);
  pc = filCol * aFil + pc * (1.0 - aFil);
  a = aFil + a * (1.0 - aFil);
  pc = seedCol * aSeed + pc * (1.0 - aSeed);
  a = aSeed + a * (1.0 - aSeed);
  // Guard: nothing may touch the edge of the quad, where it would be cut off.
  float border = 1.0 - smoothstep(0.86, 0.96, max(abs(uv.x), abs(uv.y)));
  pc *= border;
  a = clamp(a * border, 0.0, 1.0);
  vec3 col = a > 0.0005 ? pc / a : vec3(0.0);
  return vec4(col, a);
}`,
});
