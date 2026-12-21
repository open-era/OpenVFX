import { defineShape } from '../core/define.ts';

/** Both arms share a burn front and a fixed grain, so the fissures stay put as the heat moves. */
export const cinderTick = defineShape({
  name: 'cinder-tick',
  about: 'A check cut into a rough coal crust with a wandering seam of heat.',
  params: { width: .13, depth: .43, head: 1, heat: 1, grain: 0, crust: 0, shade: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 a = vec2(-.69, .04), b = vec2(-.22, -p_depth), c = vec2(.71, .57);
  vec2 ab = b-a, bc = c-b;
  float l = clamp(dot(uv-a, ab)/dot(ab, ab), 0., min(1., p_head/.32));
  float r = clamp(dot(uv-b, bc)/dot(bc, bc), 0., max(0., (p_head-.32)/.68));
  float d1 = length(uv-a-l*ab), d2 = length(uv-b-r*bc);
  if (p_head < .32) d2 = 3.;
  float s = d1 < d2 ? .32*l : .32+.68*r;
  float radius = p_width * (1.02 - .37*smoothstep(.58, 1., s));
  vec2 q = uv*15. + vec2(p_grain, 7.3);
  float grit = vnoise(q*2.4) - .5;
  float rock = vnoise(q + .8*grit);
  float d = min(d1,d2) - radius*(1. + .29*grit + .28*(rock-.5));
  float edge = fillw(d, .2);
  if (p_crust > .5) {
    vec3 bed = mix(c0, c1, .06 + .23*rock) * (.62 + .38*p_heat);
    float aura = EDGE*.43*p_heat*halo(max(d,0.), .105);
    return vec4(inked(bed*p_shade, d*2.1), max(edge, aura));
  }
  float front = 1.-smoothstep(0.,.22,abs(p_head-s));
  float pulse = .5+.5*sin(15.*s - 6.*T + p_grain);
  float cracks = 1.-smoothstep(.018,.105,abs(rock-.49+.09*grit));
  float vein = 1.-smoothstep(.08,.72,min(d1,d2)/max(.001,radius) + .75*grit);
  float coal = clamp(.17 + .55*vein + .32*rock + .14*pulse + .23*front,0.,1.);
  float t = clamp((coal + .48*cracks)*p_heat,0.,1.);
  vec3 hot = mix(c1, c0, smoothstep(.28,.68,t));
  hot = mix(hot,c2,smoothstep(.68,.97,t));
  return vec4(hot, edge);
}`,
});
