import { defineShape } from '../core/define.ts';

export const turbineMirror = defineShape({
  name: 'turbine-mirror',
  about: 'An inverted tower and three swept blades split by the same wave slopes as the silver moon path.',
  params: { layer: 0, phase: 0, start: 0, span: 0.55, chord: 0.052, moon: 0.39, waves: 11,
    shine: 0.54, chop: 0.048, turns: 3, drift: 2 },
  glsl: `vec4 shape(vec2 uv) {
  float clock = 6.2831853 * U;
  float t = p_drift * clock + p_phase;
  float x = uv.x;
  float y = uv.y;
  // A long swell carries shorter cross-waves. Their slopes, not the wave heights,
  // determine which part of the sky each strip of water reflects.
  float swell = sin(5.4*x + 3.1*y + t);
  float a = 3.141593*p_waves*y + 0.38*swell - t;
  float b = 2.37*a + 4.0*x + 2.37*t + clock + 0.55*sin(12.0*x - t);
  float crest = sin(a) + 0.42*sin(b);
  float ripple = sin(b + 1.8*sin(a) + 3.0*x);
  vec2 q = uv + p_chop * vec2(0.44*crest + 0.18*ripple, 0.25*cos(a) + 0.11*ripple);
  float fleck = sin(12.0*x + 0.67*b + 1.1*swell - 0.67*clock) + 0.45*cos(29.0*x - a);
  // Keep the longest wave tips inside the patch, even when both swells coincide.
  float pool = length(uv * vec2(1.0, 1.06)) - 0.835 + 0.044*crest + 0.026*fleck;
  float glint = abs(sin(a + 0.35*ripple)) - (0.11 + 0.34*p_shine);
  float band = max(glint / (3.14*p_waves), (fleck - 0.12 - p_shine)*0.05);
  vec2 lunar = q - vec2(0.065, -0.17);
  float disc = length(lunar) - p_moon;
  if (p_layer < 0.5) {
    float ridge = sin(a + 0.55*ripple) + 0.58*fleck;
    float d = max(pool, (ridge - 0.38 + 0.64*pool)*0.045);
    vec3 blue = mix(c0, c1, 0.35 + 0.26*sin(b) + 0.09*swell);
    blue = mix(blue, c2, 0.29*smoothstep(-0.8, 0.6, crest));
    return vec4(blue, fillw(d, 0.045) * (1.0 - 0.38*EDGE));
  }
  if (p_layer < 1.5) {
    float slit = (0.955 - sin(b + 0.28*swell) - 0.13*fleck)*0.034;
    float d = max(disc, -slit);
    float road = abs(lunar.x + 0.05*swell) - p_moon*(0.62 - 0.28*y) + 0.072*fleck;
    float trail = max(max(road, pool), band);
    float rim = smoothstep(-0.09, 0.02, disc);
    vec3 pearl = mix(c1, c0, 0.24 + 0.44*rim + 0.22*crest);
    vec3 reflected = mix(c0, c2, 0.36 + 0.31*sin(b));
    float haze = EDGE*0.36*halo(max(disc, 0.0), 0.13);
    return vec4(mix(reflected, pearl, fillw(d, 0.04)), max(fillw(min(d, trail), 0.06), haze));
  }
  if (p_layer < 2.5) {
    vec2 v = q - vec2(-0.048, -0.18);
    float h = clamp(v.y, 0.0, 0.96);
    float tower = max(abs(v.x) - p_chord*(0.68 + 0.76*h), abs(v.y - 0.48) - 0.48);
    float foot = max(abs(v.x) - 2.12*p_chord, abs(v.y - 0.94) - 0.047);
    float blade = 2.0;
    float angle = p_start + 2.0943951*p_turns*U;
    for (int i = 0; i < 3; ++i) {
      float theta = angle + 2.0943951*float(i);
      vec2 axis = vec2(cos(theta), sin(theta));
      float along = dot(v, axis);
      float across = dot(v, vec2(-axis.y, axis.x));
      float f = clamp(along / p_span, 0.0, 1.0);
      float width = p_chord * (0.5 + 1.04*smoothstep(0.05, 0.29, f)) * (1.0 - 0.78*f);
      float edge = across - p_chord*(0.55*sin(3.14*f) - 0.55*f*f);
      blade = min(blade, max(abs(edge) - max(width, PIXEL*0.56), abs(along - 0.5*p_span) - 0.5*p_span));
    }
    float hub = length(v) - p_chord*1.59;
    float outline = min(min(tower, foot), min(blade, hub));
    float lip = smoothstep(-0.017, 0.004, outline);
    vec3 steel = mix(0.14*c0, c1, 0.025 + 0.42*lip);
    steel = mix(steel, c2, 0.91*fillw(hub + p_chord*0.66, 0.025));
    return vec4(inked(steel, outline*3.5), fillw(outline, 0.055));
  }
  float ridge = max(band, (0.64 - p_shine - fleck)*0.06);
  float d = max(pool, ridge);
  vec3 silver = mix(c0, c2, 0.48 + 0.46*sin(b));
  silver = mix(silver, c1, 0.85*smoothstep(0.1, 1.2, crest));
  return vec4(silver, fillw(d, 0.018));
}`,
});
