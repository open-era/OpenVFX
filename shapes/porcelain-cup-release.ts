import { defineShape } from '../core/define.ts';

/** Coordinates are in the same units as the vessel. The front edge of the socket
 * sits in front of the porcelain; its back and the hollow are drawn behind it. */
export const plasterDie = defineShape({
  name: 'cup-plaster-die',
  about: 'One keyed plaster half with a scooped seat, clamping grooves and a bevelled face.',
  params: { side: 1, front: 0, depth: 1.12, shade: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x * p_side * 0.72 + 0.65;
  float y = uv.y * 0.92 - 0.59;
  float lip = 0.23 * sqrt(max(0.0, 1.0 - x*x / 0.81));
  float corner = max(0.0, x - 1.12);
  float top = 0.30 - corner * 0.73;
  float bottom = -p_depth + corner * 0.62;
  float d = max(max(0.007 - x, x - 1.30), max(y - top, bottom - y));
  float face = -0.31 + corner * 0.68;
  float bevel = smoothstep(1.09,1.13,x);
  float seat = length(vec2(x / 0.9, y / 0.23)) - 1.0;
  float wall = smoothstep(-0.96,-0.18,y / p_depth);
  vec3 plaster = mix(c1, c0, 0.28 + 0.44 * wall);
  plaster *= 0.86 + 0.08 * p_side - 0.26 * bevel;
  float groove = abs(abs(y - (face + bottom) * 0.5) - (face - bottom) * 0.27);
  plaster *= 1.0 - 0.47 * fillw(groove - 0.026, 0.09);
  plaster = mix(plaster, c2, 0.59 * stroke(groove - 0.043, 0.012));
  plaster *= 0.63 + 0.37 * smoothstep(0.0, 0.065, x);
  vec3 plane = mix(c0,c2,0.47 + 0.14 * x);
  float recess = length(vec2(x/0.68,(y+0.095)/0.158))-1.0;
  vec3 socket = c1 * (0.22 + 0.32*p_shade - 0.54*y);
  socket = mix(socket, c0*0.51, 0.65*fillw(recess*0.16,0.11));
  socket = mix(socket, c0, 0.47*stroke(recess*0.16,0.019));
  plane = mix(plane, socket, fillw(seat*0.23,0.17));
  plane = mix(plane, c2, 0.85 * stroke(seat * 0.23 - 0.017, 0.019));
  float key = length(vec2(x-1.068, y*2.3));
  plane = mix(plane, c1 * 0.53, fillw(key-0.083,0.09));
  plane = mix(plane, c2, stroke(key-0.085,0.016));
  vec3 rgb = mix(plaster,plane,smoothstep(face-0.012,face+0.012,y));
  rgb = mix(rgb,c2,0.65*stroke(y-face+0.014,0.024));
  if (p_front > 0.5) d = max(d, y + lip);
  return vec4(inked(rgb, d*1.9), fillw(d,0.16));
}`,
});

export const slipCup = defineShape({
  name: 'porcelain-slip-cup',
  about: 'Hollow flared teacup with a rolled lip, swept handle, scalloped brushwork and raised foot ring.',
  params: { flare: 0.3, handle: 0.33, petals: 7, phase: 0, shine: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(1.36,0.87) + vec2(0.19,0.0);
  float x = q.x;
  float y = q.y;
  float t = clamp((0.55-y)/1.16,0.0,1.0);
  float radius = 0.82 - p_flare * (0.28*t + 0.72*t*t*t);
  float base = -0.61 + 0.36*x*x;
  float side = abs(x) - radius;
  float bowl = max(y-0.55, length(max(vec2(side,base-y)+0.15,0.0)) + min(max(side,base-y)+0.15,0.0) - 0.15);
  float foot = max(abs(x)-(0.66-p_flare*0.74), abs(y+0.622-0.29*x*x)-0.079);
  float rim = (length(vec2(x/0.824,(y-0.55)/0.20))-1.0)*0.20;
  float cup = min(min(bowl,foot),rim);
  vec2 h = vec2((x-0.815-0.28*y)/p_handle, (y-0.042)/0.359);
  float loopD = abs(length(h)-0.94)*0.34 - 0.076;
  float d = min(loopD,cup);
  float lit = clamp(0.89 - 0.42*x - 0.48*x*x - 0.28*t*t, 0.0,1.0);
  vec3 clay = mix(c1,c0,lit);
  clay = mix(clay,c2,0.55 * smoothstep(0.6,0.84,x));
  float band = y - 0.17*x*x;
  float trim = min(abs(band-0.257)-0.025,abs(band+0.435)-0.017);
  float angle = asin(clamp(x/radius,-1.0,1.0)) * p_petals + p_phase;
  float scallop = abs(band-0.125 + 0.065*cos(angle*2.0));
  float leaf = length(vec2(0.116*sin(angle),band+0.12+0.07*cos(angle)));
  float paint = max(fillw(trim,0.08),max(stroke(scallop,0.043),fillw(leaf-0.081,0.09)));
  vec3 pigment = c2 * (0.35 + 0.38 * smoothstep(0.55,1.15,length(c0)));
  clay = mix(clay,pigment,paint);
  clay = mix(clay,c0,0.78*fillw(abs(x+0.49-0.13*t-p_shine)-0.039,0.06)*smoothstep(-0.32,0.1,y));
  clay = mix(clay,mix(c1,c0,0.67-0.42*x),fillw(foot,0.13));
  float well = (length(vec2(x/0.745,(y-0.55)/0.145))-1.0)*0.145;
  vec3 china = mix(c1,c0,0.92-0.25*x);
  vec3 inside = mix(c2*0.46,c1,clamp(0.42-2.6*(y-0.55)+0.46*x,0.0,1.0));
  china = mix(china,inside,fillw(well,0.11));
  float lipLight = stroke(well-0.021,0.019) * (1.0-smoothstep(-0.4,0.42,x));
  china += 0.54 * lipLight * (c0+c1);
  clay = mix(clay,china,fillw(rim,0.12));
  vec3 grip = mix(c1,c0,0.46 + 0.32*h.y + 0.21*cos(length(h)*14.0));
  vec3 rgb = mix(grip,clay,fillw(cup,0.12));
  return vec4(inked(rgb, d*1.75),fillw(d,0.12));
}`,
});

export const chinaGleam = defineShape({
  name: 'porcelain-rim-gleam',
  about: 'A short four-point reflection on polished china.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  vec2 a = sqrt(abs(uv));
  float d = a.x + a.y - 0.94;
  return vec4(inked(c0,d*2.0),fill(d));
}`,
});
