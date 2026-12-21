import { defineShape } from '../core/define.ts';

/** The projected lid changes sides of the hinge as the viewer sees past its edge. */
export const travelCase = defineShape({
  name: 'travel-case',
  about: 'A hinged travel case with edge piping, stitched lining, two clasps and a bowed grip.',
  params: { breadth: 0.78, lid: 0.52, depth: 0.26 },
  glsl: `float caseBox(vec2 q, vec2 halfSide, float r) {
  vec2 v = abs(q) - halfSide + r;
  return length(max(v, vec2(0.0))) + min(max(v.x, v.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  float x = abs(uv.x);
  float w = p_breadth;
  float y = uv.y + 0.52;
  float z = clamp(y / 0.37, 0.0, 1.0);
  float tray = caseBox(vec2(uv.x, y - 0.18), vec2(w - 0.09*z, 0.19), 0.055);
  float front = caseBox(vec2(uv.x, y + p_depth*0.5), vec2(w, p_depth*0.5 + 0.025), 0.052);
  float d = min(tray, front);
  vec3 paint = mix(c0 * 0.22, c0 * 0.55, z);
  paint = mix(paint, c1, fillw(tray + 0.042, 0.06) * 0.26);
  paint = mix(paint, c2, stroke(tray + 0.025, 0.014));
  float stripe = abs(x - 0.61*w);
  float band = fillw(stripe - 0.044, 0.07);
  vec3 face = mix(c0 * 0.52, c1 * 0.66, 0.38 + 0.36*y/p_depth);
  face = mix(face, c1, band * 0.74);
  face = mix(face, c2, stroke(front + 0.026, 0.012) * 0.78);
  float cap = length(vec2(x-w+0.012,y+p_depth)) - 0.104;
  face = mix(face, c2 * 0.85, fillw(cap, 0.1));
  face = mix(face, c0*0.3, fillw(length(vec2(x-w+0.054,y+p_depth-0.04))-0.012, 0.02));
  paint = mix(paint, face, fillw(front, 0.09));

  // At edge-on the shell is still a thick rail, never a vanishing plane.
  float h = p_lid;
  float t = clamp((uv.y+0.15)*sign(h)/max(abs(h),0.001), 0.0, 1.0);
  float lidW = w - 0.09 - 0.072*h*t/0.37;
  float lid = caseBox(vec2(uv.x, uv.y+0.15-h*0.5), vec2(lidW, abs(h)*0.5+0.034), 0.033);
  vec3 lining = mix(c0*0.63, c1*0.68, 0.16 + 0.31*t);
  float welt = abs(uv.y+0.15 - 0.42*h) - 0.012;
  lining = mix(lining, c1, 0.68*fillw(welt,0.04));
  lining = mix(lining, c0*0.46, 0.55*band);
  vec3 shell = mix(c0*0.76, c1*0.83, 0.4 + 0.34*t + 0.23*band);
  vec3 panel = mix(shell, lining, smoothstep(-0.025, 0.025, h));
  panel = mix(panel, c1, fillw(lid+0.062,0.08)*0.11);
  panel = mix(panel, c2, stroke(lid+0.025,0.016));
  panel = mix(panel, c1, stroke(lid+0.064,0.009)*step(0.13,abs(h)));
  paint = mix(paint, panel, fillw(lid,0.08));
  d = min(d,lid);

  float clasp = caseBox(vec2(stripe,y+0.057),vec2(0.071,0.079),0.018);
  float stud = caseBox(vec2(stripe,y+0.054),vec2(0.042,0.034),0.008);
  vec3 metal = mix(c2, c0*0.45, fillw(stud,0.05));
  metal = mix(metal,c1,fillw(stud+0.012,0.028));
  paint = mix(paint,metal,fillw(clasp,0.06));
  float gripY = y + p_depth*0.43;
  float handle = max(abs(caseBox(vec2(uv.x,gripY+0.067),vec2(0.194,0.09),0.066))-0.028,gripY);
  float socket = caseBox(vec2(x-0.194,gripY),vec2(0.038,0.032),0.014);
  paint = mix(paint,c0*0.23,fillw(handle-0.014,0.05));
  paint = mix(paint,c2,fillw(min(handle,socket),0.04));
  d = min(d,min(clasp,handle));
  return vec4(inked(paint,d*2.8),fillw(d,0.1));
}`,
});

export const fallingShaft = defineShape({
  name: 'falling-shaft',
  about: 'A fan of raking daylight advancing from the high end down to the receiving surface.',
  params: { slant: 0.68, fan: 0.36, reach: 1, shift: 0.04, panes: 4, phase: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  float v = (0.92-uv.y)/1.28;
  float a = clamp(v,0.0,1.0);
  float span = p_fan*(0.34+0.66*a);
  float dx = uv.x-p_shift+p_slant*(1.0-a);
  float lateral = dx/max(span,0.001);
  float along = fract((lateral*0.5+0.5)*p_panes+p_phase);
  float ray = 1.0-smoothstep(0.05,0.19,abs(along-0.26));
  float flash = 1.0-smoothstep(0.02,0.14,abs(v-p_reach));
  float wave = 1.0-smoothstep(0.01,0.12,abs(fract(v-2.1*U+0.08*lateral)-0.5));
  float end = min(1.0,p_reach);
  float d = max(abs(dx)-span, max(-v,v-end));
  float mask = fillw(d,0.13)*smoothstep(0.001,0.024,p_fan);
  vec3 light = mix(c0,c1,0.12+0.32*ray+0.24*wave);
  light = mix(light,c2,0.17*a+0.28*flash);
  float opacity = (0.38+0.32*ray+0.16*wave+0.12*flash)*(1.0-0.22*a);
  opacity *= smoothstep(0.0,0.19,v);
  if (EDGE >= 0.2) {
    light = mix(light, c2*1.35, 0.63*ray);
    light *= 1.24;
  }
  if (EDGE < 0.2) {
    float split = max(0.0,0.105-0.1*wave);
    mask *= step(split,along)*step(0.08+0.16*abs(lateral),v+0.12*ray);
    opacity = 1.0;
  }
  return vec4(light,mask*opacity);
}`,
});

export const litLining = defineShape({
  name: 'lit-lining',
  about: 'A slanted patch of reflected light spreading across the inside of the case.',
  params: { fan: 0.36, shift: 0.04, slant: 0.68 },
  glsl: `vec4 shape(vec2 uv) {
  float y = uv.y+0.365;
  float x = uv.x-p_shift+0.78*y*p_slant;
  float edge = abs(x) - p_fan*(1.0-y*1.6);
  float d = max(edge,abs(y)-0.115);
  float rim = stroke(y+0.095,0.026);
  vec3 paint = mix(c0,c1,clamp(0.31-1.65*y,0.0,1.0));
  paint = mix(paint,c2,rim*0.85) * (1.0 + 0.48*EDGE);
  float mask = max(fillw(d,0.13),EDGE*0.52*halo(max(d,0.0),0.055));
  return vec4(paint,mask*smoothstep(0.001,0.026,p_fan));
}`,
});
