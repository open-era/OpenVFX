import { defineShape } from '../core/define.ts';

/** One silhouette keeps the sole, face and cap registered even as the stalk bends. */
export const bootcap = defineShape({
  name: 'bootcap',
  about: 'A spotted mushroom with a springy stalk, little mitts and one foot swinging out.',
  params: { kick: 0, tuck: 0, lean: 0, brim: 1, spots: 1, light: 0, blink: 0 },
  glsl: `float oval(vec2 q, vec2 r) {
  return (length(q / r) - 1.0) * min(r.x, r.y);
}
float linkDist(vec2 q, vec2 a, vec2 b, float r) {
  vec2 v = b - a;
  return length(q - a - v * clamp(dot(q - a,v) / dot(v,v),0.0,1.0)) - r;
}
vec4 shape(vec2 uv) {
  float k = p_kick;
  float t = p_tuck;
  vec2 hip = vec2(-0.035 - 0.044*k, -0.37 - 0.07*t + 0.035*k);
  vec2 heel = vec2(-0.167, -0.58);
  vec2 toe = vec2(0.145 + 0.48*k - 0.17*t, -0.58 + 0.305*k*k + 0.055*t);
  float rear = min(linkDist(uv, hip, heel, 0.067), oval(uv-heel,vec2(0.137,0.081)));
  vec2 boot = rot2(0.76*k)*(uv-toe);
  float foot = oval(boot, vec2(0.148,0.087));
  float leg = min(linkDist(uv, hip, toe, 0.069), foot);
  vec2 q = rot2(p_lean)*(uv-hip);
  vec2 hand = vec2(0.377 + 0.066*k, 0.075 + 0.14*k - 0.085*t);
  vec2 mirror = vec2(abs(q.x), q.y);
  float arms = min(linkDist(mirror,vec2(0.11,0.125),hand,0.052),length(mirror-hand)-0.081);
  float d = min(min(rear,leg),arms);
  vec3 paint = mix(c1,c0,0.32+0.58*fillw(arms,0.11));
  paint = mix(paint,mix(c0,c2,0.32),fillw(leg,0.15));
  paint = mix(paint,c1,fillw(max(foot,boot.y+0.041),0.065));
  // The wide belly narrows just under the gills.
  float stalk = oval(q-vec2(0.0,0.17),vec2(0.273-0.105*q.y,0.321));
  vec3 skin = mix(c0,c2,0.44+0.53*fillw(oval(q-vec2(0.04,0.23),vec2(0.239,0.32)),0.15));
  vec2 face = q - vec2(0.045,0.132);
  vec2 eye = vec2(abs(face.x)-0.105,face.y);
  float eyes = oval(eye,vec2(0.034,0.067-0.052*p_blink));
  float smile = abs(length(face-vec2(0.0,-0.026))-0.054)-0.012;
  float marks = min(eyes,max(smile,face.y+0.054));
  skin = mix(skin,c1*0.26,fillw(marks,0.046));
  skin = mix(skin,c2,fillw(length(eye-vec2(0.008,0.021))-0.012,0.022)*(1.0-p_blink));
  skin = mix(skin,c0,fillw(oval(vec2(abs(face.x)-0.163,face.y+0.058),vec2(0.039,0.019)),0.04));
  paint = mix(paint,inked(skin,stalk*2.6),fillw(stalk,0.32));
  d = min(d,stalk);
  // A rolled, luminous lip above a fan of gills, with a flattened crown.
  vec2 cap = (q-vec2(0.0,0.446))/vec2(p_brim,1.0);
  float under = oval(cap,vec2(0.593,0.135));
  float gills = 0.5+0.5*cos(21.0*atan(cap.x,0.28-cap.y));
  vec3 gill = mix(c1,c2,0.21+0.36*gills+0.31*p_light);
  paint = mix(paint,gill,fillw(under,0.18));
  d = min(d,under);
  float edge = 0.014 - 0.19*cap.x*cap.x + 0.012*sin(12.0*cap.x);
  float dome = max(oval(cap-vec2(0.0,0.035),vec2(0.628,0.508)),edge-cap.y);
  float spots = oval(cap-vec2(-0.25,0.33),vec2(0.114,0.087)*p_spots);
  spots = min(spots,oval(cap-vec2(0.153,0.235),vec2(0.128,0.113)*p_spots));
  spots = min(spots,oval(cap-vec2(0.395,0.336),vec2(0.054,0.06)*p_spots));
  spots = min(spots,oval(cap-vec2(-0.478,0.125),vec2(0.067,0.092)*p_spots));
  spots = min(spots,length(cap-vec2(-0.097,0.12))-0.047*p_spots);
  spots = min(spots,oval(cap-vec2(0.51,0.09),vec2(0.06,0.083)*p_spots));
  float lit = smoothstep(0.02,0.53,cap.y-0.21*cap.x);
  vec3 hood = mix(c1,c0,0.21+0.79*lit);
  hood = mix(hood,c2,fillw(min(spots,cap.y-edge-0.041),0.075)*(0.83+0.17*p_light));
  hood = mix(hood,c2,fillw(oval(cap-vec2(0.014,0.448),vec2(0.102,0.025)),0.045));
  paint = mix(paint,hood,fillw(dome,0.26));
  d = min(d,dome);
  return vec4(inked(paint,d*2.2),fillw(d,0.23));
}`,
});
