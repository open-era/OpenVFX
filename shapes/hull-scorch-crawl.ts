import { defineShape } from '../core/define.ts';

const BURN_A1 = 0.115;
const BURN_F1 = 2.1;
const BURN_P1 = 0.45;
const BURN_A2 = 0.055;
const BURN_F2 = 4.4;
const BURN_P2 = 1.25;

/** The burn line in hull-plate uv coordinates (x -1..1). The effect traces its ember along this same curve. */
export const burnY = (x: number): number => BURN_A1 * Math.sin(x * BURN_F1 + BURN_P1) + BURN_A2 * Math.sin(x * BURN_F2 + BURN_P2);

/** Slope of the burn line in plate uv coordinates. */
export const burnSlope = (x: number): number =>
  BURN_A1 * BURN_F1 * Math.cos(x * BURN_F1 + BURN_P1) + BURN_A2 * BURN_F2 * Math.cos(x * BURN_F2 + BURN_P2);

/**
 * A bowed, riveted ship-hull plate with a fixed charred burn scar and a split fissure along the scorch.
 * The burn never grows or spreads: only the separate crawling ember layer brightens the seam over time.
 */
export const scorchedHull = defineShape({
  name: 'hull-scorch',
  about: 'A riveted hull plate with a fixed charred burn streak, soot halo and split seam glowing faintly with residual embers.',
  params: { burn: 1, crack: 1 },
  glsl: `float burnLine(float x) {
  return ${BURN_A1} * sin(x * ${BURN_F1} + ${BURN_P1}) + ${BURN_A2} * sin(x * ${BURN_F2} + ${BURN_P2});
}
vec4 shape(vec2 uv) {
  // Sheer of the hull side: strakes sweep up toward bow and stern, narrowing a little toward the prow.
  float bow = 0.085 * uv.x * uv.x;
  vec2 p = vec2(uv.x, uv.y - bow);
  vec2 box = abs(p) - vec2(0.89, 0.525 - 0.03 * uv.x);
  float dPlate = length(max(box, 0.0)) + min(max(box.x, box.y), 0.0) - 0.075;
  float plate = fillw(dPlate, 0.55);

  // Brushed hull metal: three strakes with riveted seams, two butt seams and a broad reflection on the upper strake.
  float grain = vnoise(vec2(uv.x * 4.0 + PLAY * 7.0, uv.y * 24.0 + PLAY * 3.0));
  float cloud = fbm(vec2(uv.x * 2.7 + PLAY * 5.0, uv.y * 4.2 + 1.3));
  vec3 rgb = c0 * (0.54 + 0.17 * grain + 0.16 * cloud);
  rgb *= 1.0 + 0.07 * step(0.235, p.y) - 0.08 * step(0.235, -p.y);
  float scuff = smoothstep(0.80, 0.97, vnoise(vec2(uv.x * 10.0 + 1.7, p.y * 36.0)));
  rgb *= 1.0 - 0.20 * scuff;
  // Broad metallic reflection along the upper strake catching the style's accent light.
  float sheenPos = p.y + 0.045 * sin(uv.x * 2.3 + 0.7);
  float sheen = smoothstep(0.10, 0.22, sheenPos) * (1.0 - smoothstep(0.32, 0.44, sheenPos));
  rgb = mix(rgb, c2 * 0.95, sheen * 0.52);
  float rimTop = smoothstep(0.42, 0.50, abs(p.y)) * (1.0 - smoothstep(0.51, 0.57, abs(p.y)));
  rgb = mix(rgb, c1 * 0.62, rimTop * 0.28);
  float strakeSeam = 1.0 - smoothstep(0.004, 0.014, abs(abs(p.y) - 0.235));
  rgb = mix(rgb, c0 * (0.33 + 0.08 * grain), strakeSeam * 0.65);
  float seam = 1.0 - smoothstep(0.004, 0.013, min(abs(uv.x + 0.35), abs(uv.x - 0.39)));
  rgb = mix(rgb, c0 * (0.34 + 0.08 * grain), seam * 0.45);
  float rivetX = (fract(uv.x * 7.0 + 0.5) - 0.5) * (2.0 / 7.0);
  float rivet = 1.0 - smoothstep(0.014, 0.027, length(vec2(rivetX, abs(p.y) - 0.235)));
  rgb = mix(rgb, c0 * 1.32 + c1 * 0.10, rivet * 0.55);

  // Fixed hull burn: ragged charred band with a soot halo, ash rim and split ember seam along the burn line.
  float dy = uv.y - burnLine(uv.x);
  float span = smoothstep(0.0, 0.16, 0.92 - abs(uv.x));
  float across = 0.45 + 0.55 * sqrt(max(0.0, 1.0 - uv.x * uv.x * 0.80));
  float sn = fbm(vec2(uv.x * 3.2 + PLAY * 9.0, uv.y * 6.4 + 2.3));
  float sn2 = vnoise(vec2(uv.x * 18.0 + PLAY * 4.0, uv.y * 12.0));
  float halfW = (0.145 + 0.105 * sn) * (0.72 + 0.28 * p_burn) * across;
  float dChar = abs(dy + (sn2 - 0.5) * 0.05) - halfW * span;
  float soot = (1.0 - smoothstep(0.0, 0.11, dChar)) * smoothstep(-0.04, 0.01, dChar);
  rgb = mix(rgb, c1 * 0.42, soot * 0.48);
  float charMask = fillw(dChar, 0.30);
  rgb = mix(rgb, c1 * (0.16 + 0.15 * sn2 + 0.07 * sn) * (1.20 - 0.22 * p_burn), charMask);
  float ash = (1.0 - smoothstep(0.0, 0.045, abs(dChar + 0.03))) * span;
  rgb = mix(rgb, mix(c1, c2, 0.40) * 0.52, ash * 0.32 * charMask);

  float wob = 0.020 * sin(uv.x * 14.0 + PLAY * 5.0) + 0.012 * (vnoise(vec2(uv.x * 7.0, PLAY * 6.0)) - 0.5);
  float cw = 0.018 * p_crack * (0.65 + 0.55 * vnoise(vec2(uv.x * 20.0, 1.7))) * span;
  float dCrack = abs(dy - wob) - cw;
  float crack = fillw(dCrack, 0.12);
  float emberNoise = vnoise(vec2(uv.x * 26.0 + PLAY * 11.0, 2.4));
  float ember = smoothstep(0.42, 0.86, emberNoise);
  rgb = mix(rgb, mix(c1 * 0.06, c1 * 0.72 + c0 * 0.10, ember * 0.80), crack);

  return vec4(inked(rgb, dPlate), plate);
}`,
});

/**
 * A hot molten ember knot for the crawl: a bright core, an irregular wobbling rim, short sputtering tongues and a
 * soft bloom on soft themes. Its rear (negative local x) stretches into a short tail.
 */
export const crawlEmber = defineShape({
  name: 'crawl-ember',
  about: 'A hot ember knot with a bright core, an irregular sputtering rim and a short glowing tail behind its creep.',
  params: { radius: 0.72, core: 0.36, flicker: 1, phase: 0, bloom: 1, tail: 0.55 },
  glsl: `vec4 shape(vec2 uv) {
  float cyc = U * 6.2831853;
  float ph = p_phase + PLAY * 6.2831853;
  float wob = 1.0 + p_flicker * (0.10 * sin(cyc * 4.0 + ph + uv.x * 2.5) + 0.06 * sin(cyc * 3.0 - ph + uv.y * 3.5));
  // Asymmetric head/tail mapping keeps the whole ember, tongues and tail inside its own quad.
  float tailSpan = 0.94 + 0.10 * p_tail;
  float xk = mix(1.0 / tailSpan, 1.50, step(0.0, uv.x));
  vec2 q = vec2(uv.x * xk, uv.y * 1.46);
  float r = length(q);
  float ang = atan(q.y, q.x + 0.00001);
  float rim = p_radius * (0.84 + 0.11 * sin(ang * 3.0 + cyc + ph) + 0.07 * sin(ang * 5.0 - cyc * 2.0 + ph * 1.7));

  // Short sputtering tongues that step twelve times a loop, unchanged at the period boundary.
  float sec = 6.2831853 / 7.0;
  float cell = floor((ang + p_phase + cyc) / sec);
  float f = fract((ang + p_phase + cyc) / sec) - 0.5;
  float tick = mod(floor(U * 12.0), 12.0);
  float h = hash21(vec2(mod(cell, 7.0) + 1.0, tick + PLAY * 7.0));
  float spike = rim + p_radius * (0.06 + 0.15 * h) * (1.0 - abs(f) * 2.0) * p_flicker;
  float dBody = min(r - rim * wob, r - spike);
  float cov = fillw(dBody, 0.34);

  float dCore = r - p_core * (0.88 + 0.12 * wob);
  float coreMask = fillw(dCore, 0.20);
  vec3 rgb = mix(c2, c1, smoothstep(rim, rim * 0.40, r));
  rgb = mix(rgb, c0, coreMask);

  float bloomA = EDGE * p_bloom * 0.62 * halo(max(dBody, 0.0), 0.40) * (1.0 - smoothstep(0.62, 0.92, length(uv)));
  vec3 haloRgb = mix(c1, c2, 0.35);
  float a = max(cov, bloomA);
  vec3 outRgb = mix(haloRgb, inked(rgb, dBody), clamp(cov / max(a, 0.0001), 0.0, 1.0));
  return vec4(outRgb, a);
}`,
});
