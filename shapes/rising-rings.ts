import { defineShape } from '../core/index.ts';

const water = { fit: 1, radius: 0.65, level: -0.4, phase: 0, wave: 0.03, cycles: 2 };
const surface = `
  float x = uv.x / p_radius;
  float t = U * p_cycles * 6.283185 + p_phase;
  float y = uv.y - p_level - p_wave * (sin(4.2*x+t) + 0.36*sin(8.0*x-1.4*t));
  float depth = 0.22 * p_radius;
  float r = length(vec2(x, y/depth));`;

export const risingPool = defineShape({
  name: 'rising-pool', about: 'Rounded column with a moving meniscus, caustics and trapped bubbles.',
  params: water,
  glsl: `vec4 shape(vec2 uv) {
  uv = uv*p_fit + vec2(0.0, 0.91*(p_fit-1.0));${surface}
  float bottom = -0.64 - depth * sqrt(max(0.0,1.0-x*x));
  float wall = max(abs(uv.x)-p_radius, bottom-uv.y);
  float d = min(max(wall,y), (r-1.0)*depth);
  float curl = sin(7.0*x+uv.y*4.0+t*0.6) + 0.55*sin(13.0*x-uv.y*7.0-t);
  float side = 0.18 + 0.53*smoothstep(-0.68,p_level,uv.y) + 0.14*curl;
  vec3 body = mix(c1,c0,clamp(side,0.0,1.0));
  float reflection = abs(x+0.73+0.035*curl);
  body = mix(body,c2,0.7*fillw(reflection-0.057,0.06));
  vec2 cell = vec2(x*4.1, (uv.y+0.7)*4.8 - t*0.29);
  cell.y += hash21(vec2(floor(cell.x),p_phase))*3.0;
  vec2 bead = fract(cell)-0.5 - (hash21(floor(cell)+1.7)-0.5)*vec2(0.48,0.34);
  float bubble = length(bead) - 0.18*hash21(floor(cell)+3.1);
  body = mix(body,c2,0.85*stroke(bubble*0.18,0.012)*smoothstep(0.92,1.15,r));
  vec3 top = mix(c0,c2,0.33+0.23*curl);
  return vec4(inked(mix(body,top,fillw((r-1.0)*depth,0.18)),d), fillw(d,0.2));
}`,
});

export const surfaceWaves = defineShape({
  name: 'rising-surface-waves', about: 'Eccentric ripples propagate across the liquid surface and catch the rim.',
  params: water,
  glsl: `vec4 shape(vec2 uv) {
  uv = uv*p_fit + vec2(0.0, 0.91*(p_fit-1.0));${surface}
  float dist = length(vec2(x+0.13,y/depth));
  float wave = abs(fract(dist*2.0-U*p_cycles)-0.5)*0.5;
  float a = stroke(wave*depth,0.021)*(1.0-smoothstep(0.67,0.97,r));
  float rim = stroke((r-0.96)*depth,0.023)*fillw(abs(uv.x)-p_radius,0.06);
  float streak = smoothstep(0.1,0.85,sin(6.0*x-t*0.62));
  return vec4(mix(c1,c0,0.27+0.73*streak),max(a,rim));
}`,
});

export const liftedWater = defineShape({
  name: 'lifted-water', about: 'A wobbling wet hoop with a rounded lower edge and drops pulling away.',
  params: { ...water, thickness: 0.04 },
  glsl: `vec4 shape(vec2 uv) {
  uv = uv*p_fit + vec2(0.0, 0.91*(p_fit-1.0));
  if (p_thickness < 0.001) return vec4(c0,0.0);
  float t = U * p_cycles * 6.283185 + p_phase;
  float x = uv.x / max(0.01,p_radius);
  float y = uv.y - p_level - p_wave * (0.62*sin(3.2*x+t)+0.23*sin(7.0*x-t));
  vec2 q = vec2(uv.x,y/0.235);
  vec2 n = q/max(length(q),0.001);
  float sd = (length(q)-p_radius)/max(1.0,length(n*vec2(1.0,4.25)));
  float w = p_thickness * (1.0+0.21*sin(11.0*x+t)+0.11*cos(20.0*x-t));
  float d = abs(sd)-w;
  float drip = 1.0;
  for (int i=0; i<3; i++) {
    float j = float(i);
    float bx = -0.65 + j*0.63 + 0.12*cos(t+j*2.0);
    float by = -0.235*p_radius*sqrt(1.0-bx*bx);
    float age = fract(U*p_cycles+0.37*j+p_phase);
    vec2 drop = vec2(uv.x-bx*p_radius,y-by+age*age*0.19);
    drip = min(drip,length(drop*vec2(1.0,0.72))-w*(1.0-age*age));
  }
  d = min(d,drip);
  float shine = smoothstep(0.18,0.95,cos(8.0*x-t+n.y));
  vec3 col = mix(c1,c0,smoothstep(-0.95,0.22,n.y*sd/w));
  col = mix(col,c2,shine*fillw(abs(sd-0.35*w*n.y)-0.3*w,0.045));
  float a = fillw(d,0.08);
  if (EDGE > 0.2) a = max(a,0.46*halo(max(0.0,d),w*2.3));
  return vec4(col,a);
}`,
});

export const vessel = defineShape({
  name: 'rising-vessel', about: 'A glass container with a thick foot, curved shoulders and a rolled lip.',
  params: { fit: 1, radius: 0.5, height: 1.0 },
  glsl: `vec4 shape(vec2 uv) {
  uv = uv*p_fit + vec2(0.0, 0.91*(p_fit-1.0));
  float tall = smoothstep(0.32,0.8,p_height);
  float top = p_height - 0.55 + mix(0.045,0.25,tall);
  float x = abs(uv.x);
  float neck = tall*smoothstep(top-0.2,top-0.08,uv.y);
  float side = p_radius + 0.026 - neck*p_radius*0.19;
  float base = -0.68 - 0.22*p_radius*sqrt(max(0.0,1.0-pow(abs(min(1.0,x/side)),2.0)));
  float wall = max(abs(max(x-side,base-uv.y))-0.017,uv.y-top);
  float rim = abs(length(vec2(uv.x,(uv.y-top)*5.8))-(mix(1.0,0.86,tall)*p_radius+0.025))*0.24-0.018;
  float d = min(wall,rim);
  float glint = max(abs(x-side+0.042)-0.011,abs(uv.y+0.62-0.46*p_height)-0.25*p_height);
  vec3 color = mix(c0,c1,0.4+0.4*sin(uv.y*8.0+uv.x));
  color = mix(color,c2,max(fillw(glint,0.05),smoothstep(0.35,0.82,cos(uv.x*9.0-uv.y*3.0))));
  return vec4(color,fillw(min(glint,d),0.08));
}`,
});
