import { defineShape } from '../core/define.ts';

export const snowCast = defineShape({
  name: 'snow-cast',
  about: 'A drift of snow, a row of firs and their sheared projections.',
  params: { mode: 0, count: 3, width: .13, height: .52, mist: 0, posts: 0, frost: 1, reveal: 1, calm: 0, tree: -1, shrink: 1,
    reach: 1.2, slope: .44, softness: .02, drift: 0 },
  glsl: `vec4 shape(vec2 uv) {
  // A tree layer draws one pine on its own upright card; its anchor in the snowfield's painted coordinates puts
  // the same pine at the same place in the 2D projection as the whole-grove pass does.
  vec2 anchor = vec2(0.);
  if (p_tree >= 0.) {
    float tr = (p_tree + .5) / p_count - .5;
    anchor = vec2(0., .02 + tr * .8);
  }
  // On a pine's own card the painted snowfield shrinks toward the effect origin over the release, matching the
  // whole-grove pass; the other layers keep scale 1. The card covers the band of the painting that holds the pines.
  float sc = max(p_shrink, 1e-4);
  if (p_tree >= 0. && p_shrink <= 1e-4) return vec4(0.);
  // Window of the painting each pine card spans (same HX, HY as the effect's card size).
  vec2 g = p_tree >= 0. ? (anchor + vec2(1.08, 0.68) * uv) / sc : uv;
  vec2 wind = vec2(cos(p_drift), sin(p_drift));
  float fog = p_mist * smoothstep(.12,.85,vnoise(g * vec2(2.,7.) + .58 * wind + PLAY));
  float ridges = vnoise(g * vec2(4.,17.) + PLAY * 7.);
  vec2 q = abs(g * vec2(1.09,1.16));
  float field = pow(dot(q*q,q*q),.25) - .92 + .13*(ridges-.5);
  field = mix(field, max(abs(g.x)-.87,abs(g.y)-.79), p_posts);
  vec3 ice = mix(c2,vec3(max(c2.r,max(c2.g,c2.b))),.82) * 1.07;
  vec3 snow = mix(c0,mix(c2,ice,p_frost),.72 + .26*ridges);
  snow *= 1.-.34*p_calm;
  float wipe = fillw(g.x + 1.05 - 2.1*p_reveal,.14);
  if (p_mode < .5) {
    float tile = min(abs(fract(g.x*3.)-.5),abs(fract(g.y*5.)-.5));
    float grooves = mix(smoothstep(.6,.84,ridges),1.-smoothstep(.005,.022,tile),p_posts);
    vec3 ground = mix(snow,c0,.22 * grooves + .22 * smoothstep(.56,.9,-g.y));
    return vec4(inked(ground,field*3.),fillw(field,.12)*wipe);
  }
  bool projected = p_mode < 1.5;
  float nearest = 2.;
  float shade = 0.;
  float along = 0.;
  int best = -1;
  for (int i=0; i<4; i++) {
    float n = float(i);
    float row = (n+.5)/p_count-.5;
    float h = mix(.78+.21*hash21(vec2(n,PLAY)),1.,p_posts);
    vec2 v = g - vec2(-.49 + row*.61, .02 + row*.8);
    // Project the same stepped crown away from the base of each trunk.
    float t = projected ? v.x / (p_reach*h) : v.y / (p_height*h);
    float side = projected ? v.y + v.x*p_slope : v.x;
    float top = clamp(t,0.,1.);
    float tier = fract(top*4.8+.1);
    float bough = (1.10-top) * (1.17-.57*tier + .095*sin(47.*t));
    float fringe = .09*sin(94.*top+sign(side)*5.)+.04*sin(163.*top);
    float radius = mix(max(.15,bough*(1.+fringe)*step(.18,t)),.46,p_posts)*p_width*h;
    radius = max(radius,PIXEL*.8);
    float d = max(abs(side)-radius,max(-t,t-1.)*.56);
    if (n < p_count && d < nearest) {
      nearest = d;
      along = top;
      shade = mix(.08 + .51*step(.68,tier+fringe)*step(.18,t),.32*step(side,0.),p_posts);
      best = i;
    }
  }
  // A single pine on its own upright card keeps only the pixels the whole-grove pass gives to that pine.
  if (p_tree >= 0. && float(best) != p_tree) return vec4(0.);
  float blur = .002 + p_softness*along;
  float penumbra = 1.-smoothstep(-blur,blur,nearest);
  vec3 blue = mix(c1,c0,.19+.34*along+.12*ridges);
  vec3 rgb = projected ? blue : mix(c1,snow,shade);
  rgb = mix(rgb,snow,fog*.68);
  float mask = projected ? penumbra*fillw(field,.12) : fillw(nearest,.07);
  if (EDGE < .2 && projected) {
    rgb = mix(snow,rgb,.6+.4*penumbra);
    mask = step(.36,penumbra)*fillw(field,.12);
  }
  return vec4(rgb,mask*wipe);
}`,
});
