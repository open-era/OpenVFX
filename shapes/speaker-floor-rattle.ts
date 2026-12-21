import { defineShape } from '../core/define.ts';

export const timberRun = defineShape({
  name: 'speaker-timber-run',
  about: 'Staggered floorboards with sawn ends and grain curling around knots.',
  params: { boards: 5, cut: 0.5, contact: 0, foot: 0.3 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x/0.87 + 0.11*uv.y, uv.y);
  float row = (q.y+0.92)*p_boards/1.84;
  float n = floor(row);
  float f = fract(row)-0.5;
  float seed = hash21(vec2(n+1.0,p_cut));
  float x = q.x/(1.0-0.09*q.y);
  float span = 0.91-0.055*abs(2.0*(n+0.5)/p_boards-1.0);
  float end = abs(x+0.04*(seed-0.5))-span+0.07*seed;
  float seam = abs(fract(1.28*x+seed+0.5)-0.5)-0.491;
  float d = max(max(end,seam),max(abs(q.y)-0.92,(abs(f)-0.46)*1.84/p_boards));
  float board = floor(1.28*x+seed+0.5);
  float shade = hash21(vec2(board+3.0,seed));
  vec2 knot = vec2((x-1.24*seed+0.62)*3.7, f-0.23*sin(n*4.0));
  float grain = f+0.043*sin(14.0*x+seed*13.0)+0.23*knot.y/(0.09+dot(knot,knot));
  float streak = smoothstep(0.64,0.98,sin(24.0*grain+3.0*sin(5.0*x+n)));
  vec3 wood = mix(c1,c0,0.17+0.5*shade+0.09*f);
  vec3 col = mix(wood,c2,0.12+0.38*shade+0.18*streak);
  col *= 0.66+0.24*seed-0.21*streak-0.35*fillw(length(knot)-0.115,0.06);
  col += c2*0.32*fillw(abs(f-0.39)-0.028,0.02);
  vec2 delta = (uv-vec2(p_contact,0.05))/vec2(max(0.01,p_foot),0.48);
  col *= 1.0-0.72*(1.0-smoothstep(0.5,1.23,length(delta)));
  return vec4(inked(col,4.0*d),fillw(d,0.06));
}`,
});

export const bassBox = defineShape({
  name: 'speaker-bass-box',
  about: 'Bevelled speaker enclosure with a recessed tweeter and a piston-driven bass cone.',
  params: { piston: 0.4, cone: 0.415 },
  glsl: `float cabinetEdge(vec2 q) {
  vec2 v = abs(q)-vec2(0.48,0.74);
  return length(max(v,0.0))+min(max(v.x,v.y),0.0)-0.068;
}
vec4 shape(vec2 uv) {
  vec2 q = uv+vec2(0.11,0.075);
  vec2 depth = vec2(0.225,0.144);
  float z = clamp(min((q.x+0.48)/depth.x,(q.y+0.74)/depth.y),0.0,1.0);
  float face = cabinetEdge(q);
  float shell = min(face,cabinetEdge(q-depth*z));
  vec3 side = mix(c1*0.23,c0*0.61,smoothstep(-0.04,0.04,q.y-0.808-0.64*(q.x-0.548)));
  side *= 0.82+0.16*q.y;
  vec3 panel = mix(c0,c1,0.48-0.24*q.y)*0.21;
  panel = mix(panel,c0*0.72,fillw(abs(face+0.052)-0.013,0.035));
  vec2 bolt = abs(q)-vec2(0.433,0.687);
  panel = mix(panel,c2,fillw(length(bolt)-0.024,0.04));
  vec2 tweeter = q-vec2(0.0,0.46);
  float t = length(tweeter);
  panel = mix(panel,c1*0.12,fillw(t-0.229,0.12));
  panel = mix(panel,c0,fillw(abs(t-0.188)-0.019,0.05));
  panel = mix(panel,c2*(0.72+1.8*tweeter.y),fillw(t-0.102,0.08));
  vec2 speaker = q+vec2(0.0,0.212);
  float r = length(speaker)/p_cone;
  float tilt = dot(speaker,vec2(-0.8,1.4));
  float pump = 0.69+0.13*p_piston;
  vec3 rubber = mix(c1*0.08,c0*0.56,0.48+tilt);
  panel = mix(panel,rubber,fillw(r-1.0,0.12));
  panel = mix(panel,c0,fillw(abs(r-0.94)-0.047,0.07));
  vec3 cone = mix(c2,c0,clamp(0.95-r-tilt,0.0,1.0))*(0.37+0.47*r);
  panel = mix(panel,cone,fillw(r-pump,0.12));
  panel = mix(panel,c2*0.85,fillw(abs(r-pump)-0.034,0.05));
  vec2 cap = speaker/p_cone+vec2(0.065,0.025)*p_piston;
  float capR = length(cap)-0.266-0.08*p_piston;
  panel = mix(panel,c1*0.12,fillw(capR-0.056,0.07));
  panel = mix(panel,mix(c0,c2,clamp(0.58+cap.y-cap.x,0.0,1.0)),fillw(capR,0.08));
  vec3 col = mix(side,panel,fillw(face,0.12));
  return vec4(inked(col,shell),fillw(shell,0.17));
}`,
});
