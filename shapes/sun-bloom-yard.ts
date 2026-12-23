// Shapes for ambient.sun-bloom-yard: a bright sun blooms open and floods a yard with a fan of light
// shafts, a dappled pool of sunlight across the ground and drifting dust motes.
import { defineShape } from '../core/define.ts';

/** Hot sun disc: white-hot heart, scalloped limb and short uneven corona rays. */
export const sunCore = defineShape({
  name: 'sun-bloom-core',
  about: 'The bright sun disc at the heart of a sun bloom: c0 core, c1 primary body, c2 accent rim and rays.',
  params: { grow: 1, heat: 1, flare: 1, spin: 0, flat: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float g = max(p_grow, 0.001);
  vec2 p = uv / g;
  float isFlat = clamp(p_flat, 0.0, 1.0);
  float r = length(p);
  float a = atan(p.y, p.x + 1e-5);
  float gran = vnoise(p * 5.0 + vec2(cos(p_spin), sin(p_spin)) * 0.7 + PLAY * 7.0);
  float fleck = vnoise(p * 13.0 - vec2(sin(p_spin), cos(p_spin)) * 0.9 + gran * 1.3);
  float scallop = 0.5 + 0.5 * sin(a * 9.0 + p_spin * 1.2 + gran * 2.0);
  float rad = 0.72 - 0.028 * p_heat * (1.0 - gran) - 0.014 * p_heat * scallop;
  float lobes = 0.5 + 0.5 * cos(a * 12.0 + 0.8 * sin(a * 5.0 + p_spin * 0.7) + SEED * 6.283185);
  float ray = rad + p_flare * (0.05 + 0.17 * lobes * lobes * (0.72 + 0.28 * fleck));
  float dDisc = r - rad;
  float dRay = max(r - ray, rad - 0.12 - r);
  float dBody = min(dDisc, dRay);
  vec3 body = mix(c1, c0, (1.0 - smoothstep(0.16, 0.80, r + 0.22 * (gran - 0.5) * p_heat)));
  body = mix(body, c2, smoothstep(0.46, 0.76, r) * 0.62);
  body = mix(body, c0, step(rad, r) * 0.35);
  // Soft themes: solid disc and rays wrapped in a warm glow halo.
  float glow = pow(clamp(1.0 - r, 0.0, 1.0), 3.0);
  float softA = max(fillw(dBody, 0.5), glow * 0.7);
  // Flat themes: crisp disc and rays with an ink rim and a thin corona ring.
  float ringD = abs(r - 0.9) - 0.032;
  float aRing = fillw(ringD, 0.1) * step(0.55, p_flare);
  float flatA = max(max(fillw(dDisc, 0.8), fillw(dRay, 0.3)), aRing);
  vec3 flatCol = mix(body, c2, aRing);
  flatCol = inked(flatCol, min(dDisc, dRay));
  vec3 col = mix(body, flatCol, isFlat);
  float al = mix(softA, flatA, isFlat) * step(0.015, p_grow);
  return vec4(col, clamp(al, 0.0, 1.0));
}`,
});

/** The bloom: a wide radial halo with an even star flare, a horizontal lens streak and an expanding halo ring. */
export const sunBloom = defineShape({
  name: 'sun-bloom-halo',
  about: 'The expanding bloom around a sun: c0 primary halo and star, c1 accent outer falloff and ring, c2 core hot streak.',
  params: { grow: 1, power: 2.6, spikes: 8, spin: 0, ring: 0.7, streak: 1, flat: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float g = max(p_grow, 0.001);
  vec2 p = uv / g;
  float r = length(p);
  float isFlat = clamp(p_flat, 0.0, 1.0);
  float a = atan(p.y, p.x + 1e-5) + p_spin;
  float np = max(floor(p_spikes + 0.5), 4.0);
  float spk = pow(abs(cos(a * np * 0.5)), 9.0);
  float sr = 0.30 + 0.64 * spk;
  float ringR = clamp(p_ring, 0.0, 1.0) * 0.82;
  float hasRing = step(0.01, p_ring);
  // Soft themes: smooth bloom, star flare, lens streak and halo ring.
  float haloA = pow(clamp(1.0 - r / 0.95, 0.0, 1.0), max(p_power, 0.4)) * 0.8;
  float spikeA = pow(clamp(1.0 - r / max(sr, 0.05), 0.0, 1.0), 2.4) * 0.85;
  float ringA = halo(abs(r - ringR), 0.06) * 0.45 * hasRing;
  float streakA = exp(-pow(abs(p.y / 0.05), 2.0)) * pow(clamp(1.0 - abs(p.x) / 0.95, 0.0, 1.0), 1.6) * p_streak * 0.7;
  float softA = clamp(max(max(haloA, spikeA), max(ringA, streakA)), 0.0, 1.0);
  vec3 col = mix(c2, c0, smoothstep(0.0, 0.55, r));
  col = mix(col, c1, smoothstep(0.55, 1.0, r));
  col = mix(col, c2, clamp(streakA * 1.1, 0.0, 1.0));
  col = mix(col, c1, clamp(ringA * 1.2, 0.0, 1.0) * 0.5);
  // Flat themes: crisp star flare, hot core disc, lens bar and ring.
  float dStar = r - sr * 0.9;
  float dDisc = r - 0.4;
  float dBar = max(abs(p.y) - 0.05, abs(p.x) - 0.9);
  float aStar = fillw(dStar, 0.5);
  float aDisc = fillw(dDisc, 0.5);
  float aRing = stroke(abs(r - ringR), 0.032) * hasRing;
  float aBar = fillw(dBar, 0.2) * step(0.55, p_streak);
  vec3 fcol = inked(c0, min(dStar, dBar));
  fcol = mix(fcol, c2, aDisc);
  fcol = mix(fcol, c1, aRing);
  fcol = mix(fcol, c2, aBar);
  float flatA = max(max(aStar, aDisc), max(aRing, aBar));
  vec3 outc = mix(col, fcol, isFlat);
  float outA = mix(softA, flatA, isFlat) * step(0.015, p_grow);
  return vec4(outc, clamp(outA, 0.0, 1.0));
}`,
});

/** A downward fan of sunlight shafts starting just below the sun. */
export const sunRays = defineShape({
  name: 'sun-bloom-shafts',
  about: 'A fan of tapered sunlight shafts pointing down from the top of the quad: c0 primary beam body, c1 accent tips, c2 core near the sun.',
  params: { grow: 1, beams: 11, width: 0.075, spread: 0.98, turn: 0, flat: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float isFlat = clamp(p_flat, 0.0, 1.0);
  float np = max(floor(p_beams + 0.5), 1.0);
  float c = cos(p_turn), s = sin(p_turn);
  vec2 q = vec2(uv.x * c - uv.y * s, uv.x * s + uv.y * c);
  float r = length(q);
  float halfCone = max(p_spread, 0.08);
  float ang = atan(q.x, -q.y + 1e-5);
  float seg = ang / (2.0 * halfCone) + 0.5;
  float inFan = step(0.0, seg) * step(seg, 1.0);
  float b = clamp(seg, 0.0, 0.9999) * np;
  float cell = floor(b);
  float f = b - cell - 0.5;
  float h = hash21(vec2(cell + 1.0, 3.0 + floor(PLAY * 97.0)));
  float h2 = hash21(vec2(cell + 9.0, 7.0 + floor(PLAY * 61.0)));
  float spacing = 2.0 * halfCone / np;
  float angOff = f * spacing;
  float wA = max(p_width * (0.72 + 0.5 * h), max(0.014, PIXEL * 1.1 / max(r, 0.25)));
  wA = min(wA, spacing * 0.47);
  float dAng = (abs(angOff) - wA) * r;
  float r0 = 0.16 + 0.10 * h2;
  float fanT = abs(clamp(seg, 0.0, 1.0) - 0.5) * 2.0;
  float edgeLen = 1.0 - 0.40 * pow(fanT, 1.7);
  float r1 = max(r0 + 0.04, p_grow * (0.56 + 0.34 * h) * edgeLen);
  float d = max(dAng, max(r0 - r, r - r1));
  float tR = clamp((r - r0) / max(r1 - r0, 1e-3), 0.0, 1.0);
  // Soft themes: glowing shafts fading toward their tips.
  vec3 col = mix(c2, c0, smoothstep(0.0, 0.25, tR));
  col = mix(col, c1, smoothstep(0.68, 1.0, tR) * 0.9);
  float body = 1.0 - smoothstep(-0.022, 0.016, d);
  float nearFade = smoothstep(r0 - 0.02, r0 + 0.16, r);
  float tipFade = 1.0 - smoothstep(0.80, 1.0, tR);
  float softA = body * nearFade * tipFade * inFan * (0.62 + 0.34 * h);
  // Flat themes: hard tapered bands of light.
  float flatA = fillw(d, 0.16) * step(r0, r) * step(r, r1) * inFan;
  vec3 fcol = mix(c2, c0, step(0.22, tR));
  fcol = mix(fcol, c1, step(0.80, tR));
  vec3 outc = mix(col, fcol, isFlat);
  float outA = mix(softA, flatA, isFlat) * step(0.015, p_grow);
  return vec4(outc, clamp(outA, 0.0, 1.0));
}`,
});

/** Sunlight pool spreading over the yard ground with slanted dappled patches and an expanding rim. */
export const yardLight = defineShape({
  name: 'sun-bloom-yard-pool',
  about: 'A pool of sunlight on the ground with dappled bars across it: c0 primary lit dapples, c1 accent rim wave, c2 secondary shaded pool.',
  params: { grow: 1, wave: 1, shift: 0, dapple: 1, flat: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float isFlat = clamp(p_flat, 0.0, 1.0);
  float g = max(p_grow, 0.001);
  vec2 p = uv / g;
  float r = length(p);
  float dPool = r - 0.84;
  float s = p.x * 5.0 + p.y * 2.4 + p_shift;
  float wave = 0.5 + 0.5 * cos(s * 2.0);
  float grain = vnoise(p * 3.5 + vec2(p_shift * 0.5, 1.7) + PLAY * 5.0);
  float barOn = smoothstep(0.28, 0.72, wave * (0.68 + 0.32 * grain));
  float pat = mix(0.5, barOn, p_dapple);
  // Soft themes: warm elliptical pool, dappled bars and a bright rim spreading outward.
  float inPool = clamp(1.0 - r / 0.86, 0.0, 1.0);
  float pool = inPool * inPool * (3.0 - 2.0 * inPool);
  float wr = 0.80 * clamp(p_wave, 0.0, 1.0);
  float rim = halo(abs(r - wr), 0.10) * step(0.02, p_wave) * (1.0 - smoothstep(0.86, 1.0, r)) * 0.55;
  float softA = clamp(pool * (0.5 + 0.5 * pat) * 0.95 + rim, 0.0, 1.0);
  float lit = clamp(pool * (0.2 + 0.8 * pat), 0.0, 1.0);
  vec3 col = mix(c2, c0, lit);
  col = mix(col, c0, (1.0 - smoothstep(0.0, 0.55, r)) * 0.5);
  col = mix(col, c1, clamp(rim * 1.5, 0.0, 1.0) * 0.85);
  // Flat themes: crisp ellipse with hard dappled bars, ink rim and ring.
  float aPool = fillw(dPool, 0.7);
  float fbar = step(0.5, mix(0.55, step(0.42, wave * (0.68 + 0.32 * grain)), p_dapple));
  float aRim = stroke(abs(r - wr), 0.026) * step(0.02, p_wave);
  vec3 fcol = mix(c2, c0, fbar);
  fcol = mix(fcol, c2, smoothstep(0.58, 0.82, r) * 0.6);
  fcol = inked(fcol, dPool);
  fcol = mix(fcol, c1, aRim);
  float flatA = max(aPool, aRim);
  vec3 outc = mix(col, fcol, isFlat);
  float outA = mix(softA, flatA, isFlat) * step(0.015, p_grow);
  return vec4(outc, clamp(outA, 0.0, 1.0));
}`,
});
