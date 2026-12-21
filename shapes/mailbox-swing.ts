import { defineShape } from '../core/define.ts';

export const mailboxSwing = defineShape({
  name: 'mailbox-swing',
  about: 'A roadside mailbox and its projected profile on a tufted patch of grass.',
  params: { layer: 0, angle: 0, seed: 1, reach: 0.45, box: 1, flag: 0.16, tufts: 8, shade: 0.85, aperture: 1.04, daylight: 1 },
  glsl: `float board(vec2 q, vec2 halfSize) {
  vec2 d = abs(q) - halfSize;
  return max(d.x, d.y);
}
float arch(vec2 q, float halfWidth) {
  vec2 e = vec2(max(0.0, abs(q.x) - halfWidth + 0.095), max(0.0, q.y - 0.14));
  return max(length(e) - 0.095, -q.y);
}
float blade(vec2 q, float lean, float h) {
  float t = clamp(q.y/h, 0.0, 1.0);
  return max(abs(q.x-lean*t*t)-0.14*(1.0-t*t), max(-q.y,q.y-h));
}
vec4 shape(vec2 uv) {
  float edge = length(uv) - p_aperture;
  vec2 field = uv*p_tufts + p_seed;
  field.x += 0.42*sin(field.y*0.86) + 0.37*floor(field.y);
  vec2 cell = floor(field);
  float r = hash21(cell);
  vec2 tuft = fract(field) - vec2(0.34+0.32*hash21(cell+1.0), 0.05+0.32*hash21(cell+3.0));
  tuft.y /= 0.54 + 0.56*hash21(cell+4.0);
  float blades = min(blade(tuft,-0.27,0.42), min(blade(tuft,0.06,0.53+0.1*r),blade(tuft,0.29,0.36)))/p_tufts;
  float tips = fillw(blades, 0.015);
  if (p_layer < 0.5) {
    float lawn = length(uv*vec2(1.0,1.025)) - 0.9 + 0.083*(vnoise(uv*5.0+p_seed)-0.5);
    lawn = max(edge,lawn-0.024*tips);
    float mottling = vnoise(uv*3.5+p_seed);
    vec3 turf = mix(c0,c1,0.12+0.42*mottling);
    turf = mix(turf,c2,0.18+0.16*uv.y);
    vec3 grass = mix(turf, mix(c1*0.54,c2,step(0.56,r)),0.92*tips);
    return vec4(inked(grass*p_daylight,lawn*2.5),fillw(lawn,0.17));
  }
  // Transform the ground into the same local coordinates as the upright post.
  bool projected = p_layer < 1.5;
  vec2 q = uv;
  if (projected) {
    vec2 ray = vec2(sin(p_angle),-cos(p_angle));
    q = vec2(dot(uv,vec2(-ray.y,ray.x)),dot(uv,ray));
    float span = p_reach + (0.235+p_flag)*p_box;
    q.y /= min(0.94 + 0.045*abs(ray.x), 0.807/span);
  }
  float height = projected ? p_reach : 0.43;
  vec2 box = (q-vec2(0.0,height))/p_box;
  float casing = arch(box,0.255)*p_box;
  float door = arch(box-vec2(0.16,0.0),0.095)*p_box;
  float slotD = board(box-vec2(0.16,0.121),vec2(0.059,0.016))*p_box;
  float rail = board(box-vec2(0.0,-0.018),vec2(0.275,0.022))*p_box;
  float post = board(q-vec2(0.0,0.5*height),vec2(0.043,0.5*height+0.012));
  float brace = max(abs(box.x-box.y-0.204)*0.71-0.022, max(-box.x,box.y))*p_box;
  float top = 0.235+p_flag;
  float staff = board(box-vec2(-0.105,0.5*(top+0.091)),vec2(max(0.021,0.62*PIXEL/p_box),0.5*(top-0.091)));
  float pennant = board(box-vec2(-0.045,top-0.036),vec2(0.078,0.036));
  float signalD = min(min(staff,pennant),length(box-vec2(-0.105,0.095))-0.038)*p_box;
  float d = max(edge,min(min(post,brace),min(rail,min(casing,signalD))));
  if (projected) {
    float shadeD = d - 0.009*tips;
    vec3 shadow = mix(c1,c0,0.09+0.16*tips);
    float opacity = EDGE > 0.2 ? p_shade : 1.0;
    return vec4(shadow*(1.08-p_shade*0.68),opacity*fillw(shadeD,0.05+0.15*q.y));
  }
  vec3 timber = mix(c1,c2,0.3+0.5*step(0.009,q.x));
  vec3 paint = mix(c0,c2,0.45*smoothstep(0.13,0.24,box.y));
  vec3 rgb = mix(timber,paint,fillw(casing,0.06));
  rgb = mix(rgb,c1,fillw(door,0.04));
  rgb = mix(rgb,c0,fillw(door+0.019,0.04)*0.55);
  rgb = mix(rgb,c1*0.35,fillw(slotD,0.02));
  rgb = mix(rgb,c2,fillw(signalD,0.035));
  return vec4(inked(rgb,3.8*d),fillw(d,0.055));
}`,
});
