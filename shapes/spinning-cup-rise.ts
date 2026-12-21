import { defineShape } from '../core/define.ts';

// Side elevation with a shallow view down the axis. The glass is clear between its bevels.
export const spinningTumbler = defineShape({
  name: 'spinning-tumbler',
  about: 'A rolled glass lip, turning flutes and a polished foot seen through clear walls.',
  params: { turn: 0, gauge: 0.05 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(1.27, 1.4);
  float x = abs(q.x);
  float g = p_gauge;
  float lip = (length(vec2(q.x, (q.y-1.0)/0.21))-1.0);
  float foot = (length(vec2(q.x, (q.y+1.0)/0.21))-1.0);
  float ld = lip / max(1.0, abs(q.y-1.0)*22.0);
  float fd = foot / max(1.0, abs(q.y+1.0)*22.0);
  float side = max(abs(x-1.0)-g*0.78, abs(q.y)-1.0);
  float rim = min(abs(ld)-g*0.85, abs(fd)-g*0.74);
  float z = sqrt(max(0.0, 1.0-q.x*q.x));
  float a = asin(clamp(q.x,-1.0,1.0))-p_turn;
  float flute = abs(sin(a*3.0));
  float etch = max(flute*0.22-g*0.45, abs(q.y+0.21*z-0.73)-0.11);
  float heel = max(flute*0.19-g*0.72, abs(q.y+0.21*z+0.90)-0.069);
  float tick = max(min(etch, heel), x-0.98);
  float glint = max(abs(q.x+0.87)-g*0.36, abs(q.y-0.14)-0.60);
  float d = min(min(side, rim), min(tick,glint));
  float shine = smoothstep(0.39,0.93,cos(7.0*q.x+q.y));
  vec3 edge = mix(c1,c0,0.38+0.62*shine);
  edge = mix(edge,c2,max(shine*0.65,1.0-smoothstep(0.0,0.012,min(glint,tick))));
  return vec4(inked(edge,d*5.0),fillw(d,0.13));
}`,
});

export const rotatingWater = defineShape({
  name: 'rotating-water',
  about: 'A cutaway through a rotating liquid with a paraboloid surface and a raised contact line.',
  params: { level: 0, rise: 0.55, turn: 0, radius: 0.93 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(1.27, 1.4);
  float x = q.x / p_radius;
  float z = sqrt(max(0.0, 1.0-x*x));
  float wall = p_level+p_rise;
  float bowl = p_level+p_rise*(2.0*x*x-1.0);
  float slope = length(vec2(1.0,4.0*p_rise*x));
  float bed = -0.91-0.19*z;
  float top = wall+0.19*z;
  float d = max(max(abs(q.x)-p_radius,bed-q.y),q.y-top);
  // Invert the projected back half y = bowl + 2*rise*z*z + 0.19*z.
  float h = max(0.0,q.y-bowl);
  float depth = 2.0*h/(0.19+sqrt(0.0361+8.0*p_rise*h));
  float r = min(1.0,length(vec2(x,depth)));
  float flow = atan(depth+0.0001,x)-p_turn+3.6*r;
  float curl = smoothstep(0.55,0.98,cos(3.0*flow))*smoothstep(0.13,0.50,r);
  float edge = (q.y-bowl)/slope;
  float line = stroke(edge,0.033);
  float crest = stroke(q.y-top,0.049);
  float glare = smoothstep(0.62,0.98,cos(4.0*asin(clamp(x,-1.0,1.0))-p_turn*2.0+q.y*2.2));
  vec3 pool = mix(c1,c0,0.12+0.46*smoothstep(0.0,0.85,q.y-bed)+0.18*glare);
  vec3 face = mix(c0,c2,0.12+0.48*r+0.32*curl);
  vec3 water = mix(pool,face,smoothstep(-0.012,0.012,edge));
  water = mix(water,c2,max(line,crest));
  return vec4(inked(water,d*2.4),fillw(d,0.20));
}`,
});
