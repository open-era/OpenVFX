import { defineShape } from '../core/define.ts';

// Orthographic rays through a tapered pail or a short cylindrical lid. The
// local origin is the top face. Positive z points towards the viewer.
export const cooperage = defineShape({
  name: 'cooperage',
  about: 'Turned rim, tapered staves, riveted hoops and a planked lid with a raised grip.',
  params: { lid: 0, depth: 0.4, height: 1.5, taper: 0.21, boards: 16, phase: 0, hoop: 0.1, turn: 0, grip: 0.42, closed: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float sn = clamp(p_depth, 1e-4, 0.9999);
  float cs = sqrt(max(1.0 - sn*sn, 1e-4));
  float h = max(p_height, 1e-4);
  float k = p_taper / h;
  float r = 1.0 - p_taper;
  float halfH = h*cs*0.5;
  vec2 q = vec2(uv.x*1.09, uv.y*(halfH+sn+0.12)-halfH);
  // Solve x*x + z*z = (1 + k*y)^2, with y*cs - z*sn = q.y.
  float a = k*sn/cs;
  float b = 1.0 + k*q.y/cs;
  float den = max(1.0-a*a, 1e-4);
  float z = (a*b + sqrt(max(0.0,b*b-den*q.x*q.x)))/den;
  float y = clamp((q.y+sn*z)/cs, -h, 0.0);
  float x = clamp(q.x/(1.0+k*y), -1.0, 1.0);
  vec2 cap = vec2(q.x, -q.y/sn);
  float top = length(cap)-1.0;
  float foot = length(vec2(q.x, (q.y+h*cs)/sn))-r;
  float side = abs(q.x)*sqrt(den)-b;
  float d = q.y > -sn*a ? top*sn : (q.y < -h*cs-r*sn*a ? foot*sn : side);
  float theta = asin(x) + p_turn;
  float f = theta*p_boards/6.283185 + p_phase;
  float seam = abs(fract(f)-0.5);
  float lightSide = 0.48+0.46*cos(theta+0.67);
  float grain = sin(19.0*f + 1.8*sin(5.2*y+floor(f)) + 0.55*sin(13.0*y+f));
  float plank = 0.78+0.13*sin(floor(f)*4.5)+0.07*grain;
  vec3 wood = mix(c1,c0,0.24+0.68*lightSide)*plank;
  wood *= 0.43+0.57*smoothstep(0.0,0.045,0.5-seam);
  wood += c0*0.14*stroke(seam-0.417,0.032);
  float face = fillw(top*sn,0.11);
  vec3 rgb = wood;
  if (p_lid < 0.5) {
    float band = min(abs(y+0.19*h),abs(y+0.84*h))-0.5*p_hoop;
    vec3 iron = mix(c1*0.55,c2,0.32+0.53*lightSide);
    iron += c2*0.34*stroke(band+0.014,0.017);
    float rivet = length(vec2((fract(f*0.5)-0.5)*0.68,band+0.5*p_hoop));
    iron = mix(iron,c1*0.31,fillw(rivet-0.032,0.05));
    iron = mix(iron,c2,fillw(rivet-0.018,0.03));
    rgb = mix(rgb,iron,fillw(band,0.08));
    rgb *= 1.0-0.62*p_closed*smoothstep(-0.106,-0.03,y);
    vec3 lip = mix(c0,c2,0.42+0.26*cap.y);
    lip *= 0.63+0.37*smoothstep(0.0,0.052,0.5-seam);
    float inside = length(cap)-0.86;
    float innerZ = sqrt(max(0.0,0.86*0.86-q.x*q.x));
    float recess = max(0.0,(innerZ*sn-q.y)/cs);
    vec3 wall = mix(c1*0.16,wood*0.63,exp(-recess*5.0));
    rgb = mix(rgb,mix(lip,wall,fillw(inside*sn,0.06)),face);
  } else {
    // Board grain follows the cap, not the camera, during the settling twist.
    vec2 t = rot2(p_turn)*cap;
    float board = (t.x+1.0)*p_boards*0.5;
    float joint = abs(fract(board)-0.5);
    float knot = length((t-vec2(0.39,-0.35))*vec2(3.1,1.4));
    float fibres = sin(board*15.0+sin(t.y*7.0+floor(board))+2.6*exp(-knot*3.0));
    vec3 plane = mix(c0,c2,0.19+0.12*cos(floor(board)*3.7)+0.075*fibres);
    plane *= 0.92-0.10*t.x+0.055*t.y;
    plane = mix(plane,c1*0.55,smoothstep(0.456,0.491,joint));
    plane = mix(plane,c2*0.86,stroke(top+0.054,0.047));
    plane *= 1.0-0.32*fillw(max(abs(t.x)-p_grip,abs(t.y-0.08)-0.15),0.12);
    rgb = mix(wood*0.72,plane,face);
    // The pull is a separate rectangular extrusion, with two inset pins.
    vec2 pull = rot2(p_turn)*vec2(q.x,(0.15*cs-q.y)/sn);
    float handleTop = max(abs(pull.x)-p_grip, (abs(pull.y)-0.14)*sn);
    vec2 mid = rot2(p_turn)*vec2(q.x,(clamp(q.y,0.0,0.15*cs)-q.y)/sn);
    float handle = min(handleTop, max(abs(mid.x)-p_grip,(abs(mid.y)-0.14)*sn));
    vec3 bar = mix(c1*0.53,c2,fillw(handleTop,0.066));
    float pin = length(vec2(abs(pull.x)-p_grip*0.73,pull.y));
    bar = mix(bar,c1*0.44,fillw(pin-0.055,0.06));
    rgb = mix(rgb,bar,fillw(handle,0.10));
  }
  return vec4(inked(rgb,d*1.65),fillw(d,0.21));
}`,
});
