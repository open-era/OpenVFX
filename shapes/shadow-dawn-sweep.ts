import { defineShape } from '../core/define.ts';

export const dawnLandscape = defineShape({
  name: 'dawn-landscape',
  about: 'A sloped meadow with a low sun and fir silhouettes projected along its rays.',
  params: {
    layer: 0, phase: .5, trees: 4, height: .34, reach: .92, travel: .52,
    day: 0, sunSize: .25, slope: .09, ridge: .15, only: -1, offX: 0, offY: 0,
  },
  glsl: `float crest(float x) {
  return .22 + x * p_slope + .054 * cos(4.9*x + p_phase*2.);
}
vec4 shape(vec2 uv) {
  // Offset the whole drawing inside its quad so a part can stand on a card placed in space.
  vec2 p = uv - vec2(p_offX, p_offY);
  float x = p.x;
  float y = p.y;
  float hill = crest(x);
  float sx = (2.*p_day-1.)*p_travel*(1.06-.58*p_sunSize);
  float sy = .32 + .28*p_day;
  if (p_layer < .5) {
    vec2 q = p - vec2(sx,sy);
    float r = length(q);
    float d = r - p_sunSize;
    float haze = abs(q.y + .065) - .012;
    haze = min(haze, abs(q.y + .133) - .018);
    d = max(d,-haze);
    vec3 sun = mix(c0,c2,smoothstep(-.12,.15,q.y));
    float rim = abs(r - p_sunSize - .049) - .008;
    d = min(d, rim);
    return vec4(mix(sun,c0,step(p_sunSize,r)), fillw(d,.08));
  }
  // Broken edges follow the grain of the grass.
  float grain = vnoise(vec2(x*9.,y*63.));
  float border = max(y-hill, length(vec2(x*.94,(y-.04)*1.04))-.87 + .06*(grain-.5));
  float depth = hill-y;
  if (p_layer < 1.5) {
    float light = exp(-2.6*abs(x-sx)) * (1.-.56*depth);
    vec3 grass = mix(c2,c1,smoothstep(.12,.98,depth)*.82);
    grass = mix(grass,c0,.18+.64*light);
    grass += (grain-.5)*grass*.34;
    float tuft = hash21(floor(p*vec2(17.,38.)));
    grass = mix(grass,c0,step(.88,tuft)*.53);
    grass = mix(grass,c0,fillw(depth-.025,.06));
    return vec4(inked(grass,border*3.),fillw(border,.12));
  }
  bool projected = p_layer < 2.5;
  float mask = 2.;
  float edge = 0.;
  // Use the same trunk, branch tiers and irregular height for both projections.
  for (int i=0; i<6; i++) {
    float f = float(i);
    float live = (p_only < -.5 || abs(f - p_only) < .5) ? 1. : 0.;
    float jitter = hash21(vec2(f+1.,p_phase));
    float root = (f/(p_trees-1.)-.5)*1.13 + .09*(jitter-.5);
    float base = crest(root)-.054;
    float scale = .76+.34*jitter;
    float h = scale*(projected ? p_reach*(1.-.33*p_day) : p_height);
    float t = (projected ? base-y : y-base)/h;
    float axis = root + (projected ? t*h*(.34*root-.96*sx) : 0.);
    float dx = x-axis;
    float breadth = min(p_height*scale,1.85/p_trees)*(projected ? 1.24 : 1.)*(1.-.69*t);
    float branch = fract((t-.19)*4.93);
    float w = breadth*(.39-.19*branch)*smoothstep(0.,.18,1.-t);
    float crown = max(abs(dx)-w,max(.19-t,t-1.)*h);
    float trunk = max(abs(dx)-max(.022,PIXEL*.61),max(-t,t-.25)*h);
    float tree = mix(min(trunk,crown),2.,max(step(p_trees,f),1.-live));
    if (tree < mask) edge = dx*sign(sx-root)/max(.01,w);
    mask = min(mask,tree);
  }
  if (projected) {
    float bank = p_ridge*(1.67-1.64*p_day) - .96 - .65*depth + .065*sin(12.*y);
    vec3 shade = mix(c1,c2,.21*grain+.12*depth)*.46;
    vec3 shadowGrass = mix(c1,c2,.24+.18*grain)*(.72+.18*grain);
    shade = mix(shade,shadowGrass,fillw(-mask,.11));
    mask = max(border,min(mask,x-bank));
    return vec4(shade,fillw(mask,.14));
  }
  vec3 needles = mix(c1,c2,.35)*.53;
  needles = mix(needles,c0,.87*smoothstep(.25,.83,edge));
  return vec4(inked(needles,mask*5.),fillw(mask,.06));
}`,
});
