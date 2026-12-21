import { defineShape } from '../core/define.ts';

// Orthographic view of the reel. The near rim at depth z projects to y - z * pitch.
export const reelEnd = defineShape({
  name: 'sewing-reel-end',
  about: 'Bevelled bobbin end with a recessed spindle hole and a turning radial slot.',
  params: { side: 1, pitch: 0.34, phase: 0, lip: 0.6 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv - vec2(0.0, 0.61 * p_side);
  float r = p_lip;
  float z = sqrt(max(0.0, r*r-q.x*q.x));
  float wall = max(abs(q.x)-r, abs(q.y)-0.072-z*p_pitch);
  vec2 top = vec2(q.x, (q.y-0.072)/p_pitch);
  float radial = length(top);
  float face = (radial-r)*p_pitch;
  float d = min(wall,face);
  float shade = clamp(0.28 + 0.62*z/r - 0.42*q.x/r,0.0,1.0);
  vec3 paint = mix(c1,c0,shade*0.79);
  float edge = abs(q.y + z*p_pitch - 0.037) - 0.012;
  paint = mix(paint,c2,0.72*fillw(edge,0.025));
  vec2 axis = vec2(cos(p_phase),sin(p_phase));
  float slot = max(abs(dot(top,vec2(-axis.y,axis.x)))-0.061,0.47*r-dot(top,axis));
  float line = abs(radial-r*0.78)-0.016;
  vec3 cap = mix(c0,c2,0.28+0.23*shade);
  cap = mix(cap,c1,0.64*fillw(line,0.03));
  cap = mix(cap,0.37*c1,fillw(slot,0.04));
  cap = mix(cap,c2,fillw(radial-0.32*r,0.12));
  cap = mix(cap,0.31*c1,fillw(radial-0.24*r,0.1));
  paint = mix(paint,cap,fillw(face,0.16));
  return vec4(inked(paint,d*1.8),fillw(d,0.22));
}`,
});

export const woundSilk = defineShape({
  name: 'wound-sewing-silk',
  about: 'Cylinder of crossed silk windings with highlights integrated over the shutter angle.',
  params: { radius: 0.45, pitch: 0.34, phase: 0, wraps: 11, shutter: 1.5 },
  glsl: `vec4 shape(vec2 uv) {
  float x = clamp(uv.x/p_radius,-1.0,1.0);
  float z = sqrt(max(0.0,1.0-x*x));
  float a = asin(x);
  float h = uv.y+p_radius*z*p_pitch;
  float d = max(abs(uv.x)-p_radius, max(-0.56-h,uv.y-0.61));
  float row = (h+0.56)*p_wraps/1.12;
  float ridge = cos(6.283185*row + 0.5*a);
  float silk = 0.0;
  float crossLay = 0.0;
  for(int i=0;i<6;i++) {
    float lag = (float(i)+0.5)/6.0;
    float angle = a-p_phase+lag*p_shutter;
    float glint = max(0.0,cos(angle+0.64*sin(1.73*floor(row)+0.9)+h*2.4));
    silk += glint*glint*glint*glint*(1.5-lag)/6.0;
    crossLay += smoothstep(0.72,1.0,cos(17.0*h+2.0*angle))/6.0;
  }
  float body = clamp(0.16+0.7*z-0.22*x+0.105*ridge,0.0,1.0);
  vec3 yarn = mix(c1,c0,body);
  yarn = mix(yarn,c2,clamp(0.13*crossLay+silk*(0.52+0.28*ridge),0.0,1.0));
  yarn *= 0.76+0.24*smoothstep(-0.98,-0.65,ridge);
  // A moving bundle spills past the tangent at the ends of the exposure.
  // Keep the edge of each projected row distinct in stepped styles.
  float sweep = abs(p_shutter);
  float wave = sin(p_phase + 2.4*floor(row) + 0.44*row);
  float reach = sweep * (0.114 + 0.082 * wave * sign(x));
  float outside = max(0.0,abs(uv.x)-p_radius);
  float smear = clamp(1.0-outside/max(0.001,reach),0.0,1.0);
  float band = 0.5 + 0.5*cos(6.283185*row + 0.5*a);
  vec3 fringe = mix(c0,c2,0.64*band*smear);
  float cover = fillw(d,0.14);
  float strip = max(abs(h)-0.42, outside-reach*(0.52+0.48*band));
  float trail = fillw(strip,0.06)*smear*(0.19+0.66*band);
  if (EDGE < 0.2) trail = fillw(max(strip,0.59-band*smear),0.04);
  return vec4(mix(fringe,inked(yarn,d*1.7),cover),max(cover,trail));
}`,
});
