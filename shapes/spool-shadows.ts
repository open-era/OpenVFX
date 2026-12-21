import { defineShape } from '../core/define.ts';

export const workLight = defineShape({
  name: 'spool-work-light',
  about: 'An elliptical pool of task light with a cool band at the edge of the beam.',
  params: { lamp: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float key = length(uv + vec2(0.18*p_lamp,-0.08));
  vec3 surface = mix(c2,c0,smoothstep(0.12,0.78,key));
  surface = mix(surface,c1,smoothstep(0.72,0.93,r));
  float d = r-0.93;
  return vec4(inked(surface,d),fill(d));
}`,
});

export const threadReel = defineShape({
  name: 'thread-reel',
  about: 'An upright bobbin with a hollow spindle, bevelled flanges and cross-wound thread.',
  params: { height: 1, radius: 0.38, turns: 9, lamp: 0, phase: 0, fullness: 0.7 },
  glsl: `vec4 shape(vec2 uv) {
  // Orthographic projection of the front half of each circular section.
  vec2 q = uv * vec2(1.14*p_radius, 0.5*p_height + 0.53*p_radius);
  float r = p_radius;
  float cap = 0.5*p_height;
  float lip = 0.21*r;
  float slope = 0.38;
  float x = q.x / r;
  float rimZ = sqrt(max(0.0, 1.0-x*x));
  float nx = clamp(x/p_fullness,-1.0,1.0);
  float nz = sqrt(max(0.0, 1.0-nx*nx));
  float y = q.y + slope*r*p_fullness*nz;
  float winding = (y/p_height*p_turns + 0.23*nx + p_phase)*6.2831853;
  float fibre = 0.5+0.5*cos(winding);
  float silk = max(abs(q.x)-r*(p_fullness+0.018*fibre),abs(y)-cap+0.42*lip);
  float shine = max(0.0,nz*0.87-nx*p_lamp);
  float glint = 1.0-smoothstep(0.0,0.36,abs(nx+0.29+p_lamp*0.46));
  vec3 paint = mix(c1,c0,clamp(0.13+0.76*shine,0.0,1.0))*(0.63+0.36*fibre);
  paint = mix(paint,c2,glint*(0.17+0.48*fibre));
  float crossWind = abs(fract((y/r+0.39*nx)*1.38+p_phase)-0.5);
  paint = mix(paint,c0,0.55*fillw(crossWind-0.042,0.16));
  float d = silk;
  for (int i=0; i<2; i++) {
    float level = i == 0 ? -cap+lip : cap;
    float dy = q.y-level;
    float face = length(vec2(q.x,dy/slope))-r;
    float edge = max(abs(q.x)-r,abs(dy+slope*r*rimZ+0.5*lip)-0.5*lip);
    float flange = min(face*slope,edge);
    float visible = i == 0 ? 1.0-fillw(silk/r,0.22) : 1.0;
    vec3 trim = mix(c1,c0,0.23+0.43*rimZ)*0.72;
    trim = mix(trim,c2,0.55*stroke((dy+slope*r*rimZ)/r+0.055,0.056));
    float dist = face/r+1.0;
    vec3 top = mix(c0,c2,0.54+0.21*rimZ);
    top = mix(top,c1,0.75*stroke(dist-0.76,0.065));
    top = mix(top,c1*0.21,fillw(dist-0.31,0.22));
    top = mix(top,c2,0.78*stroke(dist-0.35,0.065));
    trim = mix(trim,top,fillw(face/r,0.42));
    paint = mix(paint,trim,visible*fillw(flange/r,0.25));
    d = min(d,flange);
  }
  return vec4(inked(paint,d/r),fillw(d/r,0.42));
}`,
});

export const reelCast = defineShape({
  name: 'reel-cast',
  about: 'Floor projection of three flanged reels with a deeper umbra at intersections.',
  params: { gap: 0.86, radius: 0.38, fullness: 0.7, hLeft: 1, hMiddle: 0.8, hRight: 0.9,
    angle: 0.65, length: 1.4, strength: 0.8, soft: 0.05 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 point = uv*vec2(2.54,1.64)+vec2(0.56,-0.79);
  float cover = 0.0;
  float nearest = 9.0;
  for (int i=0; i<3; i++) {
    float side = float(i)-1.0;
    float h = i == 0 ? p_hLeft : (i == 1 ? p_hMiddle : p_hRight);
    float r = p_radius*(i == 1 ? 0.88 : 1.0);
    vec2 v = point-vec2(side*p_gap,0.0);
    vec2 ray = vec2(sin(p_angle),-cos(p_angle));
    float along = dot(v,ray);
    float across = dot(v,vec2(-ray.y,ray.x));
    float len = h*p_length;
    float neck = clamp(along,0.13*r,len-0.13*r);
    float body = max(abs(across)-r*p_fullness,abs(along-neck)-0.13*r);
    float ends = length(vec2(across,2.58*min(abs(along),abs(along-len))))-r;
    float d = min(body,ends);
    float penumbra = p_soft*(0.18+clamp(along/max(len,0.01),0.0,1.0));
    cover += mix(fillw(d,0.22),1.0-smoothstep(-penumbra,penumbra,d),0.72);
    nearest = min(nearest,d);
  }
  vec3 shade = mix(c0,c1,0.24+0.23*uv.y);
  shade = mix(shade,c2,0.45*smoothstep(-0.11,0.01,nearest));
  shade *= 1.0-p_strength*(0.53+0.41*clamp(cover-1.0,0.0,1.0));
  return vec4(shade,min(1.0,cover));
}`,
});
