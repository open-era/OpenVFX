import { defineShape } from '../core/define.ts';

export const simmerPot = defineShape({
  name: 'simmer-pot',
  about: 'A deep cooking pot with two loop ears, a rolled lip and a shadowed opening.',
  params: { depth: 0.72 },
  glsl: `vec4 shape(vec2 uv) {
  float x = abs(uv.x);
  float t = clamp(-uv.y / p_depth, 0.0, 1.0);
  float side = 0.675 - 0.055*t - 0.19*pow(t, 5.0);
  float wall = max(x-side, max(uv.y, -uv.y-p_depth+0.105*x*x));
  vec2 h = vec2((x-0.752)*0.7, (uv.y+0.17)-0.28*(x-0.752));
  float ear = abs(length(h)-0.097)-0.037;
  float rim = (length(vec2(uv.x, uv.y*3.85))-0.735)*0.46;
  float lip = (length(vec2(uv.x, (uv.y+0.065)*3.85))-0.723)*0.46;
  float d = min(min(ear,wall), min(rim,lip));
  float shine = exp(-55.0*(uv.x+0.38)*(uv.x+0.38));
  vec3 body = mix(c1,c0,0.26+0.36*shine+0.19*(1.0-t));
  body *= 0.93-0.48*t*t-0.26*smoothstep(0.45,0.68,x);
  float belt = uv.y + 0.41*p_depth - 0.21*x*x;
  body = mix(body, c2*0.86, stroke(belt,0.022));
  body = mix(body, c0, stroke(belt+0.046,0.012));
  vec3 metal = mix(c1,c2,0.29+0.5*smoothstep(-0.1,0.12,h.y));
  vec3 col = mix(metal,body,fillw(wall,0.14));
  col = mix(col,c1*0.48,fillw(lip,0.16));
  vec3 roll = mix(c0,c2,0.25+0.58*shine);
  col = mix(col,roll,fillw(rim,0.15));
  float bowl = (length(vec2(uv.x, uv.y*4.4))-0.636)*0.38;
  col = mix(col,c1*0.25,fillw(bowl,0.12));
  return vec4(inked(col,d*1.8),fillw(d,0.25));
}`,
});

export const plankCover = defineShape({
  name: 'plank-cover',
  about: 'A thick round plank lid with bowed wood fibres, a knot and a bridge grip.',
  params: { phase: 0, grip: 0.19 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 board = vec2(uv.x,(uv.y-0.098)*3.92);
  float top = (length(board)-0.7)*0.39;
  float base = (length(vec2(uv.x,uv.y*3.92))-0.7)*0.39;
  float d = min(top,base);
  vec2 p = mat2(0.94,0.342,-0.342,0.94)*board;
  vec2 knot = (p-vec2(0.325,-0.22))*vec2(0.64,1.0);
  float radius = length(knot);
  float fibres = p.y + 0.034*sin(5.0*p.x+p_phase+3.0*p.y) + 0.19*knot.y/(0.07+radius)*exp(-6.0*radius);
  float streak = sin(38.0*fibres+1.2*sin(13.0*fibres+p_phase));
  float plank = floor((p.y+0.105)/0.27);
  float cut = abs(fract((p.y+0.105)/0.27)-0.5)*0.27-0.121;
  float seam = smoothstep(-0.006,0.009,cut);
  vec3 wood = mix(c0,c2,0.53+0.2*sin(plank*3.7)+0.14*streak);
  wood *= 0.92-0.17*board.x+0.08*streak;
  wood = mix(wood,c1*0.42,0.82*seam);
  wood = mix(wood,c1*0.34,0.75*stroke(radius-0.064,0.021)+0.83*fillw(radius-0.029,0.08));
  vec3 edge = mix(c1,c0,0.36+0.13*sin(70.0*p.x+4.0*p.y));
  vec3 col = mix(edge*0.75,wood,fillw(top,0.1));
  col = mix(col,c2,0.71*stroke(top+0.014,0.015));
  float x = abs(uv.x);
  float leg = max(abs(x-0.173)-0.04,abs(uv.y-0.094-p_grip*0.5)-p_grip*0.5);
  float bar = max(x-0.265,abs(uv.y-0.096-p_grip)-0.047);
  float handle = min(leg,bar);
  col = mix(col,c1*0.4,fillw(handle-0.017,0.08));
  col = mix(col,mix(c0,c2,0.48+0.3*sin(uv.x*18.0)),fillw(handle,0.08));
  col = mix(col,c2,fillw(max(bar,0.12+p_grip-uv.y),0.05));
  d = min(d,handle-0.017);
  return vec4(inked(col,d*2.25),fillw(d,0.19));
}`,
});
