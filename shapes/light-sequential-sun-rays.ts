// Shapes for light.sequential-sun-rays: a fan of sun rays that flash one after another, and the sun's hot core.
import { defineShape } from '../core/define.ts';

/**
 * A fan of wedged sun rays radiating from the centre. Each ray brightens in its turn as a pulse sweeps around
 * the fan; the short rays alternate with the long ones for a classic sunburst rhythm. c0 is the ray body,
 * c1 the outer tips and short rays, and c2 the hot inner light that flares as each ray pulses.
 */
export const sunRays = defineShape({
  name: 'sequential-sun-rays',
  about: 'Wedged sun rays fanning from the centre that flash in sequence as a pulse sweeps around them.',
  params: {
    count: 9,
    reach: 0.833,
    width: 0.38,
    spread: 6.2831853,
    cycles: 1,
    sharp: 2.4,
    vary: 0.32,
    inner: 0.27,
    calm: 0,
    phase: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.x, uv.y);
  float n = max(4.0, floor(p_count + 0.5));
  float spread = clamp(p_spread, 0.8, 6.2831853);
  float full = step(6.0, spread);
  float sp = mix(spread, 6.2831853, full);
  float off = mix(spread * 0.5, 3.14159265, full);
  float tt = (ang + off) / sp * n;
  float cell = floor(tt);
  float local = fract(tt) - 0.5;
  float idx = mod(cell, n);
  float spacing = sp / n;
  float dAng = local * spacing;
  float dPerp = r * sin(dAng);
  // A pulse sweeps each ray in turn; the calm version lights them together with a slow breath.
  float cyc = max(1.0, floor(p_cycles + 0.5));
  float phase = 6.2831853 * (cyc * U - idx / n + p_phase);
  float wave = 0.5 + 0.5 * cos(phase);
  float pulse = pow(wave, max(p_sharp, 0.6));
  float calmV = 0.74 + 0.10 * cos(6.2831853 * U);
  pulse = mix(pulse, calmV, clamp(p_calm, 0.0, 1.0));

  float flatT = step(EDGE, 0.2);
  float hwAng = 0.5 * p_width * spacing;
  // Flat themes show the pulse as width as well as colour, so the wave reads in every art style.
  float pulseW = mix(1.0, 0.5 + 0.5 * pulse, flatT);
  float halfW = max(r * sin(hwAng) * pulseW, 0.55 * PIXEL + 0.0004);
  float alt = mod(idx, 2.0);
  float jit = hash21(vec2(idx + 2.0, PLAY * 71.0));
  float tipLen = max(p_reach, 0.05) * (1.0 - p_vary * alt) * (1.0 - 0.10 * jit);
  float innerR = max(p_inner, 0.01) * 0.26;
  float dSide = abs(dPerp) - halfW;
  float dRad = max(innerR - r, r - tipLen);
  float d = max(dSide, dRad);
  float inFan = mix(step(-spread * 0.5, ang) * step(ang, spread * 0.5), 1.0, full);
  d = mix(d, 10.0, 1.0 - inFan);

  // Colour: hot core light at the base, main body down the ray, cooler second colour at the tips and short rays.
  float g = clamp((r - innerR) / max(tipLen - innerR, 0.001), 0.0, 1.0);
  vec3 rgb = mix(c2, c0, smoothstep(0.0, 0.42, g));
  rgb = mix(rgb, c1, smoothstep(0.46, 1.0, g));
  rgb = mix(rgb, c1, 0.16 * alt);
  float tipFlare = smoothstep(0.76, 1.0, r / max(tipLen, 0.001));
  rgb = mix(rgb, c1, flatT * 0.62 * (1.0 - pulse));
  rgb = mix(rgb, c0, flatT * 0.42 * pulse);
  rgb = mix(rgb, c2, clamp(0.42 * pulse + 0.34 * tipFlare * pulse, 0.0, 0.85));

  float cover = fillw(d, 0.16);
  float glowBand = halo(max(d, 0.0), 0.10);
  float softA = max(cover * (0.26 + 0.74 * pulse), glowBand * (0.10 + 0.42 * pulse) * (0.4 + 0.6 * EDGE));
  float alpha = mix(softA, cover, flatT);
  rgb = inked(rgb, d * 1.8);
  return vec4(rgb, clamp(alpha, 0.0, 1.0));
}`,
});

/**
 * The sun's hot disc: c0 at the white-hot centre, c1 across the body, and a thin c2 ring near the rim.
 * Soft themes also receive a gentle outer halo through the theme's edge value.
 */
export const sunCore = defineShape({
  name: 'sequential-sun-core',
  about: 'A hot sun disc shading from a bright centre to a coloured rim with a thin inner ring.',
  params: { radius: 0.78, rim: 0.09, bloom: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d = r - p_radius;
  float cover = fillw(d, 0.5);
  float g = clamp(r / max(p_radius, 0.001), 0.0, 1.0);
  vec3 rgb = mix(c0, c1, smoothstep(0.18, 0.82, g));
  rgb = mix(rgb, c2, smoothstep(0.74, 0.96, g) * 0.72);
  float ringD = abs(r - p_radius * 0.86) - p_radius * p_rim;
  rgb = mix(rgb, c0, fillw(ringD, 0.12) * 0.55);
  float softA = max(cover, EDGE * 0.55 * p_bloom * halo(max(d, 0.0), 0.20));
  float flatT = step(EDGE, 0.2);
  float alpha = mix(softA, cover, flatT);
  return vec4(inked(rgb, d * 1.5), clamp(alpha, 0.0, 1.0));
}`,
});
