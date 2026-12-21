import { defineShape } from '../core/define.ts';

export const dateHamper = defineShape({
  name: 'date-hamper',
  about: 'A flared palm basket with alternating plaits, a rolled edge and an arched bail.',
  params: { reeds: 11, lip: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = uv.y;
  float bowl = y - 0.14*x*x;
  float w = 0.74 + 0.20*bowl - 0.13*bowl*bowl;
  float wall = max(abs(x)-w, max(-0.76-bowl, bowl-0.21));
  vec2 mouth = vec2(x, (y-0.35)*3.6);
  float oval = (length(mouth)-0.80)*0.32;
  float edge = abs(oval)-0.052;
  float hoop = abs(length(vec2(x, (y-0.26)*1.07))-0.69)-0.045;
  hoop = max(hoop, 0.31-y);
  float s = x/max(w,0.34);
  float row = (bowl+0.76)*6.3;
  float col = (s+1.0)*0.5*p_reeds;
  float over = mod(floor(col)+floor(row),2.0);
  vec2 cane = abs(fract(vec2(col,row))-0.5);
  float rib = mix(cane.x,cane.y,over);
  float groove = smoothstep(0.34,0.48,rib);
  vec3 plait = mix(c0,c2,0.18 + 0.32*over);
  plait = mix(plait,c1,0.65*groove);
  plait *= (0.80+0.20*cos(5.4*rib))*(1.0-0.37*s*s);
  float seam = abs(bowl+0.675)-0.044;
  plait = mix(plait,c1,fillw(seam,0.08));
  float d = min(wall,min(oval,hoop));
  vec3 paint = mix(plait,0.35*c1,fillw(oval,0.23));
  float twist = sin(30.0*atan(mouth.y,mouth.x)+35.0*oval);
  vec3 braid = mix(c0,c2,0.54+0.40*twist)*(0.92-0.23*abs(oval)/0.052);
  paint = mix(paint,mix(c0,c1,0.43+0.25*sin(38.0*x)),fillw(hoop,0.09));
  if (p_lip > 0.5) {
    d = max(edge,y-0.35);
    paint = braid;
  } else {
    paint = mix(paint,braid,fillw(edge,0.1));
    d = min(d,edge);
  }
  return vec4(inked(paint,d*1.9),fillw(d,0.24));
}`,
});
