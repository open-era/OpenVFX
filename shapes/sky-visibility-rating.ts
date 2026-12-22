// Shapes for the sky visibility rating effect: a glowing sky orb whose clarity opens with the rating.
import { defineShape } from '../core/define.ts';

/**
 * A glowing sky orb with a rotating crown of clarity rays, a thin broken rating ring and twinkling stars in the
 * annulus outside it. `clear` (0..1) opens the rays, the ring reach and the stars; flat themes keep crisp solid paint
 * with no soft halo.
 */
export const claritySky = defineShape({
  name: 'clarity-sky',
  about: 'A glowing sky orb with clarity rays, a broken rating ring and twinkling stars; clear 0..1 opens them.',
  params: { clear: 0.7, spin: 0.16 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float soft = smoothstep(0.15, 0.45, EDGE);
  float cl = clamp(p_clear, 0.0, 1.0);
  float rad = 0.27 + 0.05 * cl;
  float dOrb = r - rad;
  vec3 orb = mix(c0, c1, 1.0 - smoothstep(0.0, rad, r));
  float aOrb = fill(dOrb);

  // Soft halo around the orb: soft themes only, so flat styles stay crisp solid paint.
  float haloA = halo(max(dOrb, 0.0), 0.55) * soft * (0.28 + 0.58 * cl);

  float ang = atan(uv.y, uv.x) / 6.2831853 + T * p_spin;

  // Crown of rays hugging the orb: smooth in soft themes, crisp spokes in flat ones.
  float rays = pow(0.5 + 0.5 * cos(ang * 6.2831853 * 8.0), 5.0);
  float band = (1.0 - smoothstep(rad + 0.03, rad + 0.12, r)) * step(rad + 0.012, r);
  float rayA = clamp(rays * band * cl * 0.9, 0.0, 1.0);
  rayA = mix(step(0.28, rayA), rayA, soft);

  // Thin rating ring broken into arcs outside the rays; reach and weight open with clarity.
  float ringR = rad + 0.15 + 0.07 * cl;
  float ringW = 0.01 + 0.012 * cl;
  float gaps = smoothstep(0.10, 0.24, abs(fract(ang * 10.0) - 0.5));
  float ringA = stroke(abs(r - ringR), ringW) * mix(1.0, 0.35 + 0.65 * gaps, soft)
    * step(0.12, cl) * (0.55 + 0.45 * cl);

  // Twinkling stars in an annulus outside the ring; they open as clarity rises.
  vec2 g = uv * 4.5;
  vec2 cell = floor(g);
  vec2 f = fract(g) - 0.5;
  vec2 o = (vec2(hash21(cell + 3.7), hash21(cell + 11.3)) - 0.5) * 0.55;
  float hsh = hash21(cell + 27.1);
  float sd = length(f - o);
  float ss = 0.05 + 0.045 * hsh;
  float tw = 0.55 + 0.45 * sin(T * 3.2 + hsh * 6.2831853);
  float zone = smoothstep(ringR + 0.03, ringR + 0.12, r) * (1.0 - smoothstep(0.78, 0.94, r));
  float starA = fillw(sd - ss, 0.12) * zone * step(0.45, hsh) * smoothstep(0.15, 0.65, cl)
    * mix(step(0.42, tw * (0.4 + 0.6 * cl)), tw, soft);

  float aGlow = clamp(max(max(haloA, ringA), max(rayA, starA)), 0.0, 1.0);
  vec3 glowRgb = mix(c2, c1, clamp(starA + rayA * 0.25, 0.0, 1.0));
  float aOut = max(aOrb, aGlow * (1.0 - aOrb));
  vec3 rgbOut = mix(glowRgb, inked(orb, dOrb), aOrb);
  return vec4(rgbOut, aOut);
}`,
});
