import { defineShape } from '../core/define.ts';

export const roseLights = defineShape({
  name: 'rose-lights',
  about: 'Pointed lancets and round jewels joined by lead cames in a banded rose window.',
  params: { count: 8, lead: 0.014, grain: 0, sun: 0, heat: 0 },
  glsl: `vec4 shape(vec2 point) {
  vec2 uv = point * 1.12;
  float r = length(uv);
  float pitch = 6.2831853 / p_count;
  float turn = atan(uv.y, uv.x + 0.00001) / pitch;
  float sector = floor(turn + 0.5);
  float a = (turn - sector) * pitch;
  vec2 q = r * vec2(cos(a), abs(sin(a)));
  float alt = mod(sector, 2.0);
  float coarse = smoothstep(0.025,0.075,PIXEL);
  float seam = mix(p_lead, min(0.036, p_lead + PIXEL*0.16), coarse);
  // Each arch is the intersection of two circles passing through its tips.
  float bow = 0.36 * sin(0.5 * pitch);
  float offset = (0.31 * 0.31 - bow * bow) / (2.0 * bow);
  float arch = length(vec2(q.x - 0.43, q.y + offset)) - (offset + bow);
  float jewel = length(q - vec2(0.555, 0.0)) - bow * 0.58;
  float rib = r * sin(0.5 * pitch - abs(a));
  float bead = length(vec2(r * cos(0.5*pitch-abs(a)) - 0.657, rib)) - min(0.106, pitch*0.14);
  vec3 glass = mix(c1, c0, 0.14 + 0.3*alt);
  float line = min(abs(arch), abs(bead));
  if (arch < 0.0) {
    glass = mix(c0, c2, alt);
    line = min(line, min(abs(jewel), abs(r - 0.377)));
    if (jewel < 0.0) glass = mix(c2, c1, alt);
    if (r < 0.377) glass = mix(c2, c0, alt);
  } else if (bead < 0.0) {
    glass = mix(c2, c0, alt);
  } else {
    line = min(line, min(rib, abs(r-0.48)));
  }
  if (r > 0.79) {
    float tile = abs(fract(turn*3.0+0.5)-0.5);
    float facet = abs(r-0.869) + tile*0.155 - 0.065;
    glass = mix(c0, c1, 0.85);
    if (facet < 0.0) glass = mix(c2, c0, mod(floor(turn*3.0+0.5), 2.0));
    line = min(abs(facet), abs(r-0.946));
  }
  if (r < 0.19) {
    float star = r - 0.108 - 0.04*cos(a*p_count);
    line = abs(star);
    glass = mix(c1, c2, 1.0 - step(0.0, star));
  }
  // At art-pixel scale a single lead strip can cover a whole jewel.
  // Keep the broad petals, outer band and centre instead of sampling tiny cuts.
  if (coarse > 0.36) {
    line = abs(arch);
    glass = mix(c1, mix(c0,c2,alt), 1.0-step(0.0,arch));
    if (r > 0.79) {
      glass = mix(c2,c0,alt);
      line = rib;
    }
    if (r < 0.19) {
      glass = c2;
      line = 1.0;
    }
  }
  line = min(line, min(abs(r-0.19), abs(r-0.79)));
  float grain = vnoise(uv*19.0 + p_grain) * 0.22 + vnoise(uv*7.0) * 0.24;
  float sun = 0.5 + 0.5*cos(2.0*(turn*pitch-p_sun));
  float gleam = pow(sun, 8.0) * p_heat;
  vec3 enamel = glass * (0.6 + grain + 0.34*gleam);
  enamel += glass * 0.36 * (1.0-smoothstep(seam, seam+0.025, line));
  vec3 metal = (c1*0.48 + c0*0.52) * 0.14;
  vec3 col = mix(enamel, metal, fillw(line-seam, 0.024));
  float d = r-0.978;
  return vec4(inked(col,d*2.0),fillw(d,0.08));
}`,
});

export const roseShafts = defineShape({
  name: 'rose-shafts',
  about: 'Pairs of tapered shafts of coloured sunlight passing through opposite panes.',
  params: { count: 8, spread: 0.16, angle: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float turn = (atan(uv.y,uv.x+0.00001)-p_angle) * p_count / 6.2831853;
  float n = floor(turn+0.5);
  float t = abs(turn-n);
  float longRay = mod(n,2.0);
  float reach = 0.79 + longRay*0.17;
  float arc = 6.2831853*r/p_count;
  float d = max(r-reach, (t-p_spread*(reach-r)*1.55)*arc);
  float fringe = max(r-reach*0.87, (abs(t-0.18)-p_spread*0.24*(reach-r))*arc);
  float mask = fillw(min(d,fringe),0.045);
  float soft = (1.0-smoothstep(0.36,reach,r)) * (0.4+0.6*mask);
  vec3 ray = mix(c0,c1,longRay);
  return vec4(mix(ray,c2,0.12+0.48*fillw(fringe,0.045)), mix(mask, soft*0.9 + mask*0.25, EDGE));
}`,
});

export const roseGlint = defineShape({
  name: 'rose-glint',
  about: 'A sharp anamorphic glint with a smaller pair of diagonal points.',
  params: { taper: 0.1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv);
  float r = length(q);
  float taper = p_taper + (1.0-EDGE)*0.09;
  float arm = taper * pow(max(0.0,1.0-r),2.7) + min(PIXEL*0.48,0.06);
  float d = min(q.x,q.y) - arm;
  float prong = abs(q.x-q.y)*0.707 - taper*0.43*(1.0-r*2.6);
  d = min(d, prong);
  d = max(d, r-0.9);
  float spike = fillw(d,0.06)*(1.0-smoothstep(0.49,0.92,r));
  float haze = EDGE * halo(r,0.37);
  return vec4(mix(c0,c1,smoothstep(0.04,0.38,r)), max(spike,haze));
}`,
});
