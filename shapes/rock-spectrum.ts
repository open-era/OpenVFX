import { defineShape } from '../core/define.ts';

// All passes sample the same fractured plane. The crease displaces the projected
// coordinate, not the stone texture, so the light slides over stationary ridges.
export const rockSpectrum = defineShape({
  name: 'rock-spectrum',
  about: 'A split shaft of light following the ledges of a coarse stone face.',
  params: { layer: 0, surface: 1, grain: 8, relief: 0.85, slope: 0.34, breadth: 0.43, focus: 0.62, drift: 0, glint: 0.5, tint: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv + vec2(p_surface, 0.37 * p_surface);
  float grit = vnoise(q * p_grain * 3.5);
  float strata = vnoise(q * p_grain * vec2(0.6, 1.3));
  float rough = (grit - 0.5) * 0.027 + (strata - 0.5) * 0.083;
  float x = uv.x;
  float y = uv.y;
  float wall = max(abs(x + 0.08*y) - 0.9, abs(y + 0.04) - 0.67);
  wall = max(wall, max(y - 0.48*x - 0.69, y + 0.71*x - 0.81));
  wall = max(wall, max(-y - 0.87*x - 1.16, -y + 0.55*x - 0.99));
  wall = max(wall, abs(x) + 0.32*y - 0.94) + rough;
  float edge = fillw(wall, 0.22);
  float ledge = y - 0.23*x - 0.28 + abs(x + 0.31)*0.54 + rough;
  float fault = x + 0.21 + 0.39*y - 0.33*abs(y - 0.05) + rough*1.6;
  float heel = y + 0.44 - 0.22*abs(x - 0.18) + 0.1*x + rough;
  float split = x - 0.5 + 0.38*y + rough;
  float crown = smoothstep(-0.012, 0.012, ledge);
  float side = smoothstep(-0.018, 0.018, fault);
  float foot = smoothstep(-0.015, 0.015, heel);
  float lip = smoothstep(-0.01, 0.01, split);
  float seam = min(abs(ledge), min(abs(heel), min(abs(fault), abs(split))));
  float crack = 1.0 - smoothstep(0.001, 0.018, seam);
  float fleck = 0.65 * strata + 0.35 * grit;
  float shade = 0.23 + 0.26*crown + 0.15*foot + 0.12*side - 0.23*lip + 0.29*fleck;
  shade *= 1.0 - 0.58*crack;
  if (p_layer < 0.5) {
    vec3 mineral = mix(c0, c1, clamp(shade - 0.17, 0.0, 1.0));
    mineral = mix(mineral, c2, 0.24*crown + 0.13*fleck);
    float value = dot(mineral, vec3(0.333333));
    vec3 slate = mix(vec3(value), mineral, mix(0.25, 0.88, p_tint));
    return vec4(inked(slate * (0.13 + 0.77*shade), wall), edge);
  }
  float lift = 0.085*(side - 0.5) - 0.066*lip + 0.075*crown - 0.09*(1.0 - foot);
  lift += 0.19*max(ledge, 0.0) - 0.27*max(split, 0.0) + 0.56*rough;
  float bend = p_relief * smoothstep(0.0, 0.44, p_breadth);
  float band = (y - x*p_slope - p_drift - lift*bend) / (p_breadth * (1.0 + 0.17*x));
  float d = abs(band) - 0.5;
  float lit = 1.0 - smoothstep(-0.13, 0.15, d);
  if (EDGE < 0.2) lit = fillw(d*p_breadth, 0.08);
  if (p_layer > 1.5) {
    float grain = smoothstep(0.73, 0.93, grit) * smoothstep(0.5, 0.76, strata);
    float spark = grain * (1.0 - smoothstep(0.03, 0.36, abs(band + p_glint - 0.5 + 0.25*(strata - 0.5))));
    float shine = max(spark, crack * crown * grit * lit * 0.65);
    if (EDGE < 0.2) shine = step(0.44, shine);
    return vec4(mix(c0, c2, 0.83*shine), edge * lit * shine);
  }
  float t = clamp(0.5 - band, 0.0, 1.0);
  float stops = t * 6.0;
  float locus = mix(stops, floor(stops) + smoothstep(0.22, 0.78, fract(stops)), p_focus) / 6.0;
  vec3 paint = mix(mix(c0, c1, smoothstep(0.12, 0.44, locus)), c2, smoothstep(0.56, 0.88, locus));
  // Disperse the theme's incident light around the neutral axis. Explicit
  // palettes replace the optical rotation with the player's own ordered stops.
  vec3 axis = normalize(vec3(1.0));
  float angle = (locus - 0.62) * 5.28;
  vec3 base = axis * dot(axis, c0);
  vec3 hue = base + 1.25*((c0 - base)*cos(angle) + cross(axis, c0)*sin(angle));
  vec3 beam = mix(max(hue, vec3(0.0)), paint, mix(0.09, 1.0, p_tint));
  float bounce = 0.43 + 0.63*shade + 0.15*grit;
  float spill = EDGE * 0.27 * halo(max(d, 0.0), 0.36);
  return vec4(beam * bounce, edge * max(lit, spill) * (1.0 - crack*0.55));
}`,
});
