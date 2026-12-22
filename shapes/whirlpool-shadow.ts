import { defineShape } from '../core/define.ts';

// Ground-space shapes for water.dark-whirlpool-shadow: a drifting dark whirlpool shadow with a feathered
// penumbra and dense umbra, and the broken bright surface ripple crests that swirl around its dark eye.
// Every looping motion reads U with whole turn counts, so the 4 s loop joins with no seam.

const WHIRL_HELPERS = `
const float WHIRL_TAU = 6.2831853;
`;

/**
 * Dark whirlpool shadow on the water surface: spiral bands wind inward into a darker funnel eye while
 * frayed noise tears at the rim. `bank` 0 is the wider, softer penumbra, `bank` 1 the dense umbra.
 * Colours are the layer roles: `tint` darkens them for the shadow, `chroma` quiets them toward soot.
 * c0: primary outer shadow body, c1: secondary deep funnel, c2: accent arm crests.
 */
export const whirlpoolShadow = defineShape({
  name: 'whirlpool-shadow',
  about: 'A dark spiralling whirlpool shadow on the floor with a sinking eye and torn wispy rim; bank 0 is the penumbra, bank 1 the umbra.',
  params: {
    radius: 0.80, arms: 4, twist: 5.5, spin: 1, turn: 1, phase: 0, eye: 0.26, tear: 0.6,
    bank: 1, density: 1, tint: 0.5, chroma: 0.6,
  },
  glsl: `${WHIRL_HELPERS}
vec4 shape(vec2 uv) {
  float len = length(uv);
  float r = len / max(p_radius, 0.01);
  float ang = atan(uv.y, uv.x + 1e-6);
  float arms = max(1.0, floor(p_arms + 0.5));
  float rotOuter = WHIRL_TAU * (p_spin * U + p_turn + p_phase);
  float rotInner = 2.0 * rotOuter;
  float logR = log(max(r, 0.04));
  // Frayed noise that turns with the swirl (a whole number of turns over the loop, so the seam closes).
  vec2 nuv = rot2(rotOuter) * uv * 2.3 + vec2(11.7 * PLAY, 5.1 * PLAY);
  float tearN = fbm(nuv + vec2(0.8 * logR, 0.0));
  float wispN = fbm(nuv * 1.9 - vec2(0.3 * rotInner, 0.6));
  float lobe = 0.5 + 0.5 * cos(ang * 3.0 - 0.6 * rotOuter + 4.0 * PLAY);
  float edgeWave = p_tear * (0.062 * (lobe - 0.5) + 0.105 * (tearN - 0.5));
  float bank = clamp(p_bank, 0.0, 1.0);
  float rEdge = mix(1.05, 0.90, bank) + edgeWave;
  float d = r - rEdge;
  float soft = max(0.035, mix(0.16, 0.08, bank) * (0.55 + 0.65 * p_tear));
  float aa = max(PIXEL * 0.9, 0.0045);
  float cov = EDGE > 0.2 ? 1.0 - smoothstep(-soft, soft, d) : 1.0 - smoothstep(-aa, aa, d);
  if (cov <= 0.002) return vec4(c0, 0.0);

  // Two-speed spiral bands: the outer arms turn once per loop, the inner throat twice as fast.
  float outerSpiral = 0.5 + 0.5 * cos(arms * (ang - rotOuter) + p_twist * logR + (wispN - 0.5) * 1.5 * p_tear);
  float innerSpiral = 0.5 + 0.5 * cos((arms + 1.0) * (ang - rotInner) + p_twist * 1.3 * logR + (wispN - 0.5) * 1.5 * p_tear);
  float swirl = mix(innerSpiral, outerSpiral, smoothstep(p_eye * 0.9, 0.72, r));

  // Inner spiral in primary light, outer body and rim in deeper secondary shade, arm crests catching the accent.
  float radMix = smoothstep(0.16, 0.84, r);
  vec3 body = mix(c0, c1, radMix);
  float armCrest = smoothstep(0.45, 0.86, swirl) * smoothstep(p_eye * 1.02, p_eye * 1.3, r) * (1.0 - smoothstep(0.9, 1.06, r));
  body = mix(body, c2, armCrest * 0.6);
  body *= 0.72 + 0.28 * swirl;
  float eyeMask = smoothstep(p_eye * 0.42, p_eye * 1.15, r);
  body = mix(body * 0.28, body, eyeMask);

  // Penumbra is a lighter, wider veil; umbra is the dense dark body. The penumbra rim lightens outward.
  float rim = smoothstep(0.55, 1.0, r);
  float tone = p_tint * (bank < 0.5 ? mix(1.0, 1.12, rim) : 1.0);
  float luma = body.r * 0.3 + body.g * 0.45 + body.b * 0.25;
  vec3 col = mix(vec3(luma), body, p_chroma) * tone;
  vec3 finalCol = (bank > 0.5 && EDGE < 0.2) ? inked(col, d) : col;
  float alpha = cov * (EDGE > 0.2 ? p_density : 1.0);
  return vec4(finalCol, alpha);
}`,
});

/**
 * Broken bright ripple crests spiralling inward around the dark whirlpool eye, turning faster near the
 * funnel lip. `width` widens each crest and `breakup` cuts them into drifting arcs.
 * c0: accent crest, c1: core inner glint, c2: primary outer crest.
 */
export const whirlpoolRipples = defineShape({
  name: 'whirlpool-ripples',
  about: 'Broken bright ripple crests spiralling inward around a whirlpool eye, faster near the funnel.',
  params: {
    radius: 0.80, arms: 4, twist: 5.5, spin: 1, turn: 1, phase: 0, eye: 0.26, width: 0.26, breakup: 0.72, density: 1,
  },
  glsl: `${WHIRL_HELPERS}
vec4 shape(vec2 uv) {
  if (p_width <= 0.001) return vec4(c0, 0.0);
  float len = length(uv);
  float r = len / max(p_radius, 0.01);
  float ang = atan(uv.y, uv.x + 1e-6);
  float arms = max(1.0, floor(p_arms + 0.5));
  float rotOuter = WHIRL_TAU * (p_spin * U + p_turn + p_phase);
  float rotInner = 2.0 * rotOuter;
  float logR = log(max(r, 0.04));
  vec2 nuv = rot2(rotOuter) * uv * 2.5 + vec2(7.3 * PLAY, 2.9 * PLAY);
  float n = fbm(nuv);
  float bend = (n - 0.5) * 1.1;
  float w = max(0.035, p_width);

  // Outer band: long broken crests turning at one turn per loop.
  float phaseO = arms * (ang - rotOuter) + p_twist * logR + bend;
  float lineO = 1.0 - smoothstep(0.0, w, abs(sin(phaseO * 0.5)));
  float dashO = 0.5 + 0.5 * sin(arms * (ang - rotOuter) - logR * 3.1 + 0.8 + 4.0 * PLAY);
  dashO = mix(1.0, smoothstep(0.26, 0.62, dashO), p_breakup);
  float zoneO = smoothstep(p_eye * 1.35, p_eye * 1.95, r) * (1.0 - smoothstep(0.80, 0.96, r));
  float covO = lineO * dashO * zoneO;

  // Inner band: tight fast crests hugging the funnel lip, turning twice as fast.
  float phaseI = (arms + 1.0) * (ang - rotInner) + p_twist * 1.3 * logR + bend + 2.1;
  float lineI = 1.0 - smoothstep(0.0, w * 1.12, abs(sin(phaseI * 0.5)));
  float dashI = 0.5 + 0.5 * sin((arms + 1.0) * (ang - rotInner) - logR * 3.7 + 2.4);
  dashI = mix(1.0, smoothstep(0.24, 0.58, dashI), p_breakup);
  float zoneI = smoothstep(p_eye * 1.02, p_eye * 1.32, r) * (1.0 - smoothstep(0.54, 0.80, r));
  float covI = lineI * dashI * zoneI;

  float sum = covO + covI;
  if (sum <= 0.003) return vec4(c0, 0.0);
  vec3 colO = mix(c2, c0, 0.5 + 0.5 * cos(phaseO * 0.5));
  vec3 colI = mix(c0, c1, 0.5 + 0.5 * cos(phaseI * 0.5));
  vec3 col = mix(colO, colI, covI / max(0.001, sum));
  float cov = max(covO, covI * 0.92);
  cov *= 1.0 - smoothstep(0.92, 1.0, len);
  float alpha = EDGE > 0.2 ? cov * p_density : clamp(cov * 1.7, 0.0, 1.0);
  return vec4(col, alpha);
}`,
});
