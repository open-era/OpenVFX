// Shapes for the buried-bulb dive: a ground-space patch of layered earth in radial strata that rush outward past
// the view as the camera falls, and the soft halo that sits behind the buried bulb once its hollow has opened.
import { defineShape } from '../core/define.ts';

export const soilDive = defineShape({
  name: 'buried-soil-dive',
  about: 'A patch of earth in radial strata that rush outward, with pebbles, a dark hollow opening around the centre and warm light spilling over its lip.',
  params: { bands: 5, phase: 0, hole: 0.04, rim: 0, grain: 0.5, stones: 1, iris: 2 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float r = length(uv);
  float d = max(abs(uv.x), abs(uv.y)) - 0.965;
  float ang = atan(uv.y, uv.x + 0.000001);
  float ac = ang / 6.2831853;

  // Radial strata: bands compressed toward the centre and widening toward the frame edge like looking down a shaft.
  float rc = pow(max(r, 0.0005), 0.58);
  float wob = 0.13 * vnoise(vec2(ang * 2.3 + PLAY * 6.0, rc * 2.4 + 1.3))
    + 0.05 * vnoise(vec2(ang * 5.1 + 2.7, rc * 4.6 + PLAY * 3.0));
  float s = rc * p_bands - p_phase + wob;
  float bi = floor(s);
  float f = fract(s);
  float m = mod(bi, 3.0);
  vec3 col = m < 0.5 ? c0 : (m < 1.5 ? c1 : c2);
  float shade = 0.78 + 0.34 * hash21(vec2(bi + 7.0, floor(PLAY * 53.0)));
  float seam = 1.0 - 0.42 * (1.0 - smoothstep(0.0, 0.09, f));
  float gr = (vnoise(q * 5.0 + bi * 3.9) - 0.5) * p_grain;
  col *= shade * (1.0 + gr) * seam;

  // Dark radial fissures running out from the hollow, so the earth is not a neat bullseye.
  float rci = floor((ac + 0.5) * 9.0);
  float rch = hash21(vec2(rci, floor(PLAY * 29.0) + 3.0));
  float rcw = abs(fract((ac + 0.5) * 9.0 + 0.5) - 0.5) * (6.2831853 / 9.0) * r;
  float rlen = 0.38 + 0.55 * rch;
  float crack = step(0.38, rch) * fillw(rcw - 0.013, 0.2)
    * smoothstep(0.0, 0.10, r - p_hole) * (1.0 - smoothstep(rlen, rlen + 0.14, r));
  col *= 1.0 - 0.52 * crack;

  // Pebbles riding the strata outward: cells in angle and band coordinate.
  float cells = 14.0;
  vec2 sc = vec2(clamp(ac + 0.5, 0.0, 0.99999) * cells, s * 1.7);
  vec2 ci = floor(sc);
  vec2 cf = fract(sc) - 0.5;
  float h1 = hash21(ci + 11.0 + floor(PLAY * 37.0));
  float h2 = hash21(ci + 23.0);
  float h3 = hash21(ci + 41.0);
  vec2 off = (vec2(h2, h3) - 0.5) * 0.44;
  float pr = 0.10 + 0.10 * h1;
  float peb = step(0.64, h1) * p_stones * fillw(length(cf - off) - pr, 0.2);
  vec3 pebCol = mix(c2, c0, 0.45) * (0.72 + 0.42 * h2);
  col = mix(col, pebCol, peb * 0.85);

  // The hollow dug around the bulb: a dark pit, a bright lip of turned soil and warm light spilling over the earth.
  float hd = r - p_hole;
  float inside = 1.0 - smoothstep(-0.014, 0.014, hd);
  float lip = fillw(abs(hd) - 0.026, 0.25);
  vec3 lipCol = mix(c2, c0, 0.4);
  float spill = p_rim * halo(max(hd, 0.0), 0.36);
  col = mix(col, lipCol, lip * 0.9);
  col = mix(col, c0, spill * 0.32) + c2 * 0.28 * spill;
  vec3 pit = mix(c1 * 0.06, c1 * 0.20, smoothstep(0.0, max(p_hole, 0.0001), r));
  col = mix(col, pit, inside);

  // The frame edges fall into shadow so the eye drops to the centre.
  col *= mix(1.0, 0.45, smoothstep(0.55, 1.2, r));
  // The iris keeps the soil hidden beyond a radius in uv; above 1.5 it covers nothing.
  float mask = fillw(r - p_iris, 0.3);
  return vec4(col, fillw(d, 0.3) * mask);
}`,
});

export const buriedHalo = defineShape({
  name: 'buried-halo',
  about: 'A soft round light behind the bulb: a disc of colour from c0 at its heart to c1, with a soft bloom in soft styles.',
  params: { radius: 0.68, bloom: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d = r - p_radius;
  float a = max(fill(d), EDGE * 0.9 * p_bloom * halo(max(d, 0.0), 0.27));
  vec3 col = mix(c0, c1, smoothstep(0.0, p_radius, r));
  return vec4(col, a);
}`,
});
