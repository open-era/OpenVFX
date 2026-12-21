import { defineShape } from '../core/define.ts';

export const airborneDie = defineShape({
  name: 'airborne-die',
  about: 'A tumbling six-sided die with bevelled edges and recessed pips on opposite faces that sum to seven.',
  params: { yaw: 0.58, pitch: 0.48, pip: 0.18 },
  glsl: `
// The orthographic silhouette is bounded by a pair of lines parallel to each projected axis.
float dieSide(vec2 uv, vec3 axis, vec3 other, vec3 last) {
  vec2 n = vec2(-axis.y, axis.x) / max(0.0001,length(axis.xy));
  return abs(dot(n,uv)) - 0.49 * (abs(dot(n,other.xy)) + abs(dot(n,last.xy))) - 0.07;
}
vec4 shape(vec2 uv) {
  float a = cos(p_yaw), b = sin(p_yaw), c = cos(p_pitch), h = sin(p_pitch);
  vec3 ex = vec3(a,-b*h,b*c);
  vec3 ey = vec3(0.0,c,h);
  vec3 ez = vec3(-b,-a*h,a*c);
  float d = max(dieSide(uv,ex,ey,ez),max(dieSide(uv,ey,ez,ex),dieSide(uv,ez,ex,ey)));
  // Intersect the view ray with the three camera-facing planes in die space.
  vec3 o = vec3(dot(uv,ex.xy),dot(uv,ey.xy),dot(uv,ez.xy));
  vec3 ray = vec3(ex.z,ey.z,ez.z);
  vec3 t = (vec3(0.56)-sign(ray)*o)/max(abs(ray),vec3(0.00001));
  vec3 q = (o+ray*min(t.x,min(t.y,t.z)))/0.56;
  vec2 f = q.xy;
  float number = ray.z>0.0 ? 5.0 : 2.0;
  vec3 face = mix(c0,c2,0.72);
  if (t.x < min(t.y,t.z)) {
    f = q.zy;
    number = ray.x>0.0 ? 3.0 : 4.0;
    face = mix(c1,c0,0.22);
  } else if (t.y<t.z) {
    f = q.xz;
    number = ray.y>0.0 ? 1.0 : 6.0;
    face = c0;
  }
  vec2 g = abs(f);
  float rim = 1.0-max(g.x,g.y);
  float bevel = 1.0-smoothstep(0.025,0.14,rim);
  face = mix(face*(0.95+0.05*f.y),c2,bevel*0.86);
  float pip = 2.0;
  if (mod(number,2.0)>0.5) pip = length(f);
  if (number>=4.0) pip = min(pip,length(g-vec2(0.52)));
  else if (number>=2.0) pip = min(pip,min(length(f-vec2(0.52)),length(f+vec2(0.52))));
  if (number>5.5) pip = min(pip,length(g-vec2(0.52,0.0)));
  float r = p_pip*(number<1.5 ? 1.48 : 1.0);
  vec3 well = mix(c1*0.12,c1*0.48,smoothstep(0.45*r,r,pip));
  face = mix(face,c2,fillw(pip-r-0.038,0.14));
  face = mix(face,well,fillw(pip-r,0.12));
  return vec4(inked(face,d),fillw(d,0.26));
}`,
});
