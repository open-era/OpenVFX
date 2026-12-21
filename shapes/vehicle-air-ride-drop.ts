import { defineShape } from '../core/define.ts';

/** Coordinates here are measured from the centre of the sill, not the axle. */
export const rideShell = defineShape({
  name: 'ride-shell',
  about: 'A pillarless coupe with flared wheel wells, a cutaway rocker and a swept glasshouse.',
  params: { roof: 0.62, stripe: 0.11, shine: 0.3 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(2.6, 0.85) + vec2(0.0, 0.75);
  float x = q.x;
  float y = q.y;
  float hood = 0.84 - 0.14 * max(x - 0.92, 0.0) - 0.06 * max(-x - 1.5, 0.0);
  float fender = 0.935 - 0.58 * pow(abs(abs(x) - 1.49), 2.0);
  hood = max(hood, fender);
  float edge = max(abs(x + 0.02) - 2.34, max(-y, y - hood));
  edge = max(edge, abs(x) - 2.21 - 0.55 * y);
  edge = max(edge, x + 0.8 * y - 2.73);
  float h = (y - 0.78) / p_roof;
  float rake = max(-x - 1.62 + 0.82*h, x - 1.12 + 0.90*h);
  float cabin = max(max(rake * 0.56, (h - 1.0) * p_roof), 0.68 - y);
  float arch = length(vec2(abs(x) - 1.49, max(y - 0.16, 0.0))) - 0.475;
  float d = max(min(edge, cabin), -arch);
  vec3 paint = mix(c1 * 0.54, c0, smoothstep(0.07, 0.58, y));
  float belt = y - 0.51 + 0.034*x;
  paint = mix(paint, c2, fillw(abs(belt) - p_stripe * 0.5, 0.035));
  paint = mix(paint, c1 * 0.42, fillw(abs(y - 0.13) - 0.048, 0.03));
  paint = mix(paint, c2, fillw(abs(arch - 0.052) - 0.031, 0.025));
  float windowD = max(max((rake + 0.16)*0.56, (h - 0.88)*p_roof), 0.87 - y);
  windowD = max(windowD, 0.046 - abs(x + 0.6 - h*0.13));
  float reflection = abs(x - p_shine + 0.47*h);
  vec3 glass = mix(c1 * 0.24, c1 * 0.7, clamp(h, 0.0, 1.0));
  glass = mix(glass, c2, 0.76 * fillw(reflection - 0.115, 0.05));
  paint = mix(paint, glass, fillw(windowD, 0.045));
  float lamp = max(2.02 - abs(x), abs(y - (x > 0.0 ? 0.49 : 0.61)) - 0.087);
  paint = mix(paint, x > 0.0 ? c2 : c1, fillw(lamp, 0.04));
  float handleD = max(abs(x + 0.48) - 0.12, abs(y - 0.72) - 0.034);
  paint = mix(paint, c1 * 0.3, fillw(handleD, 0.03));
  return vec4(inked(paint, d * 1.6), fillw(d, 0.09));
}`,
});

export const rideWheel = defineShape({
  name: 'ride-wheel',
  about: 'Stationary tire and polished radial spokes with a deep inset rim.',
  params: { rim: 0.61, spokes: 6, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d = r - 0.9;
  float spoke = cos(atan(uv.y, uv.x + 0.0001) * p_spokes + p_phase);
  vec3 metal = mix(c0, c2, smoothstep(-0.45, 0.6, uv.y));
  vec3 col = c1 * 0.19;
  col = mix(col, c1 * 0.5, fillw(r - p_rim, 0.055));
  col = mix(col, metal, fillw(max(r - p_rim, (0.38 - spoke)*0.18), 0.055));
  col = mix(col, c2, fillw(abs(r - p_rim) - 0.056, 0.06));
  col = mix(col, c0, fillw(r - 0.18, 0.08));
  return vec4(inked(col, d), fillw(d, 0.14));
}`,
});

export const rideWash = defineShape({
  name: 'ride-wash',
  about: 'Side view of a pool of underbody light pinching down against the road.',
  params: { clearance: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  float x = abs(uv.x);
  float y = uv.y * 0.5 + 0.28;
  float height = 0.035 + p_clearance * 0.23;
  float beam = max(x - 0.75 + y * 1.8, max(-y, y - height * (1.0 - x*x)));
  float strip = max(x - 0.88, abs(y + 0.024) - 0.034);
  float d = min(beam, strip);
  vec3 col = mix(c1 * 0.42, c0, smoothstep(0.0, height, y));
  col = mix(col, c2, fillw(strip, 0.03));
  return vec4(col, max(fillw(d, 0.04), EDGE * 0.52 * halo(max(d, 0.0), 0.09)));
}`,
});
