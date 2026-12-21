import { defineShape } from '../core/define.ts';

/**
 * Turned water body inside the bottle, in the drawing's own units: a rounded-bottom drum rising to just
 * under the wavy waterline. Its flat two-dimensional silhouette lies wholly inside the opaque water painting.
 */
export function waterSolid(girth: number): [number, number][] {
  const R = girth - 0.22;
  return [
    [0.42 * R, -0.70],
    [0.66 * R, -0.67],
    [0.85 * R, -0.57],
    [0.96 * R, -0.40],
    [R, -0.20],
    [R, 0.06],
    [0.97 * R, 0.16],
    [0.86 * R, 0.21],
    [0.70 * R, 0.22],
  ];
}

// All layers share the same bottle coordinates, even while closing.
export const flaskShell = defineShape({
  name: 'diver-flask-shell',
  about: 'Heavy rolled lip, stopper, curved glass walls and a thick reflecting foot.',
  params: { girth: 0.57, glint: 0 },
  glsl: `float roundBox(vec2 q, vec2 b, float r) {
  vec2 d = abs(q) - b + r;
  return length(max(d, vec2(0.0))) + min(max(d.x,d.y),0.0) - r;
}
vec4 shape(vec2 uv) {
  float x = abs(uv.x);
  float jar = roundBox(uv + vec2(0.0,0.15), vec2(p_girth,0.75),0.20);
  float neck = roundBox(uv - vec2(0.0,0.63),vec2(0.192,0.175),0.035);
  float h = max(0.12 - abs(jar-neck),0.0);
  float glass = min(jar,neck) - h*h/0.48;
  float rim = roundBox(uv - vec2(0.0,0.79),vec2(0.245,0.058),0.03);
  float plug = roundBox(vec2(uv.x*(1.0-0.58*(uv.y-0.83)),uv.y-0.86),vec2(0.15,0.086),0.024);
  float d = min(glass,min(plug,rim));
  float edge = abs(glass + 0.037);
  vec3 col = mix(c1,c0,0.22 + 0.56*smoothstep(-p_girth,p_girth,-uv.x));
  col = mix(col,c2,0.82*fillw(edge-0.013,0.025));
  float foot = roundBox(uv+vec2(0.0,0.848),vec2(p_girth-0.145,0.018),0.017);
  col = mix(col,c2,0.78*fillw(foot,0.04));
  float reflection = max(abs(glass+0.074)-0.015,abs(uv.y-0.20-p_glint)-0.235);
  col = mix(col,c2,fillw(max(reflection,uv.x+0.28),0.04));
  col = mix(col,mix(c1,c0,0.54+0.18*sin(92.0*uv.x)),fillw(plug,0.12));
  col = mix(col,mix(c0,c2,0.78*fillw(abs(uv.y-0.806)-0.012,0.025)),fillw(rim,0.1));
  float wall = min(min(rim,plug),min(max(glass,-glass-0.095),foot));
  return vec4(inked(col,d*2.6),max(fillw(wall,0.075),fillw(d,0.1)*(EDGE>0.2 ? 0.16 : 0.0)));
}`,
});

export const flaskWater = defineShape({
  name: 'diver-flask-water',
  about: 'Curved waterline, shifting shafts of light and ripples across the bottom.',
  params: { girth: 0.57, phase: 0, swell: 0.024 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv + vec2(0.0,0.16))-vec2(p_girth-0.215,0.53);
  float inside = length(max(q,vec2(0.0)))+min(max(q.x,q.y),0.0)-0.15;
  float wave = uv.y-0.398-p_swell*sin(7.0*uv.x+p_phase)-0.09*uv.x*uv.x;
  float d = max(inside,wave);
  float ray = uv.x-0.38*uv.y+0.035*sin(5.0*uv.y+p_phase);
  float shaft = smoothstep(0.42,0.96,cos(22.0*ray+0.55*sin(p_phase)));
  float depth = smoothstep(-0.88,0.64,uv.y);
  vec3 water = mix(c1,c0,0.08+0.65*depth+0.2*shaft*depth);
  float pool = uv.y+0.73-0.028*cos(10.0*uv.x+p_phase)-0.025*sin(16.0*uv.x-p_phase);
  water = mix(water,c0,0.38*fillw(pool,0.06));
  water = mix(water,c2,0.86*fillw(abs(wave+0.016)-0.015,0.03));
  return vec4(water,fillw(d,0.09));
}`,
});

export const helmetDiver = defineShape({
  name: 'diver-brass-helmet',
  about: 'A little deep sea suit with a round faceplate, breathing pack, jointed limbs and long fins.',
  params: { depth: -0.16, span: 0.48, kick: 0, lean: 0 },
  glsl: `float limb(vec2 q, vec2 a, vec2 b, float r) {
  vec2 v = b-a;
  return length(q-a-v*clamp(dot(q-a,v)/dot(v,v),0.0,1.0))-r;
}
vec4 shape(vec2 uv) {
  vec2 p = (uv-vec2(0.02,p_depth))/p_span;
  p = vec2(p.x-p_lean*p.y,p.y+p_lean*p.x);
  vec2 head = p-vec2(0.13,0.36);
  float helmet = length(head)-0.316;
  float lens = length((head-vec2(0.085,0.008))*vec2(1.16,1.0));
  float collar = limb(p,vec2(-0.115,0.092),vec2(0.31,0.092),0.046);
  float valve = limb(head,vec2(-0.32,0.0),vec2(-0.32,0.085),0.047);
  float pack = limb(p,vec2(-0.238,0.027),vec2(-0.157,-0.106),0.11);
  float tank = limb(p,vec2(-0.27,0.116),vec2(-0.349,-0.155),0.10);
  float suit = limb(p,vec2(0.016,0.012),vec2(-0.093,-0.205),0.184);
  float arm = min(limb(p,vec2(0.14,-0.012),vec2(0.356,-0.152),0.073),
                  limb(p,vec2(0.356,-0.152),vec2(0.555,-0.032),0.061));
  float glove = length(p-vec2(0.588,-0.008))-0.089;
  vec2 knee = vec2(-0.32,-0.386+0.073*p_kick);
  vec2 ankle = vec2(-0.565,-0.285+0.142*p_kick);
  vec2 boot = vec2(-0.102,-0.539-0.065*p_kick);
  float legs = min(min(limb(p,vec2(-0.14,-0.22),knee,0.099),limb(p,knee,ankle,0.072)),
                   min(limb(p,vec2(-0.035,-0.20),vec2(0.186,-0.323),0.088),limb(p,vec2(0.186,-0.323),boot,0.068)));
  float fins = min(limb(p,ankle,ankle+vec2(-0.133,-0.139),0.082),limb(p,boot,boot+vec2(-0.238,-0.106),0.093));
  float body = min(min(arm,legs),min(pack,suit));
  float brass = min(min(helmet,collar),min(valve,min(glove,fins)));
  float d = min(tank,min(brass,body));
  vec3 rubber = c0*0.34;
  vec3 paint = mix(rubber,c0,0.48*fillw(body+0.046,0.08));
  paint = mix(paint,c2,fillw(max(tank,abs(p.y+0.018)-0.104),0.08));
  paint = mix(paint,c1,fillw(max(suit,abs(p.y+0.17)-0.034),0.065));
  paint = mix(paint,mix(c1,c2,0.30*smoothstep(-0.22,0.26,head.y)),fillw(brass,0.07));
  paint = mix(paint,rubber,fillw(lens-0.239,0.06));
  paint = mix(paint,c2,fillw(lens-0.207,0.05));
  paint = mix(paint,mix(rubber,c0,0.55*smoothstep(-0.12,0.16,-head.y)),fillw(lens-0.175,0.045));
  float shine = limb(head,vec2(0.008,0.038),vec2(0.073,0.119),0.028);
  paint = mix(paint,c2,fillw(shine,0.045));
  paint = mix(rubber,paint,fillw(d+0.034,0.055));
  return vec4(inked(paint,d*1.8),fillw(d,0.065));
}`,
});

export const exhale = defineShape({
  name: 'diver-air-beads',
  about: 'A wavering chain of hollow air beads from the helmet valve to the meniscus.',
  params: { depth: -0.16, span: 0.48, phase: 0, count: 5, drift: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float d = 1.0;
  float shine = 1.0;
  for (int i=0; i<8; i++) {
    if (float(i)<p_count) {
      float f = fract((float(i)+p_phase)/p_count);
      float a = f*11.0+p_drift;
      float start = p_depth+0.44*p_span;
      vec2 center = vec2(0.02-0.19*p_span-0.149*smoothstep(0.0,0.46,f)+0.038*sin(a),mix(start,0.39,f));
      float room = (0.39-start)/p_count;
      float r = min(0.031+0.013*sin(a*1.8),room*0.39)*smoothstep(0.0,0.17,f)*(1.0-smoothstep(0.85,1.0,f));
      vec2 q = uv-center;
      d = min(d,abs(length(q)-r)-0.35*r);
      shine = min(shine,length(q+vec2(0.54,-0.68)*r)-0.53*r);
    }
  }
  return vec4(mix(c0,c1,fillw(shine,0.018)),fillw(min(d,shine),0.015));
}`,
});
