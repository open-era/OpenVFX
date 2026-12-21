import { defineShape } from '../core/define.ts';

/** Right-facing profile. The neck leads each shake; the belly and planted flippers lag behind. */
export const seaLion = defineShape({
  name: 'sea-lion-profile',
  about: 'A sea lion braced on long foreflippers, with a raised muzzle and a rippling coat.',
  params: { lean: 0, roll: 0, coat: 1 },
  glsl: `float slOval(vec2 q, vec2 r) {
  return (length(q / r) - 1.0) * min(r.x, r.y);
}
float slFin(vec2 q, vec2 a, vec2 b, float ra, float rb) {
  vec2 v = b - a;
  float h = clamp(dot(q - a, v) / dot(v, v), 0.0, 1.0);
  return length(q - a - h * v) - mix(ra, rb, h);
}
float slJoin(float a, float b, float k) {
  float t = max(k - abs(a-b), 0.0) / k;
  return min(a,b) - 0.25 * k * t * t;
}
vec4 shape(vec2 uv) {
  vec2 q = uv;
  float high = smoothstep(-0.32, 0.4, q.y);
  q.x -= p_lean * high;
  q.y -= p_roll * smoothstep(-0.4, 0.04, q.y) * (0.4 - q.x);
  vec2 trunk = q - vec2(-0.13,-0.165);
  trunk.y -= 0.14 * trunk.x;
  float body = slOval(trunk, vec2(0.585,0.235 + 0.11 * trunk.x));
  float chest = slFin(q, vec2(0.195,-0.112),vec2(0.417,0.374),0.273,0.146);
  float hide = slJoin(body, chest, 0.18);
  vec2 h = q - vec2(0.469,0.419);
  h.y -= 0.24*h.x + p_lean*h.x*2.2;
  float skull = slOval(h,vec2(0.196,0.177));
  float chin = slOval(h-vec2(0.153,-0.056),vec2(0.144,0.079));
  float snout = slOval(h-vec2(0.193,0.006),vec2(0.142,0.086));
  float nose = slOval(h-vec2(0.298,0.051),vec2(0.048,0.034));
  float head = slJoin(skull,slJoin(chin,snout,0.035),0.055);
  hide = slJoin(hide,min(head,nose),0.067);
  float ear = slFin(h,vec2(-0.128,-0.021),vec2(-0.19,-0.066),0.028,0.016);
  hide = min(hide,ear);
  float tail = slFin(q,vec2(-0.55,-0.226),vec2(-0.864,-0.125),0.093,0.039);
  tail = min(tail,slFin(q,vec2(-0.583,-0.245),vec2(-0.899,-0.278),0.065,0.034));
  float farFin = slFin(q,vec2(0.325,-0.194),vec2(0.649,-0.401),0.109,0.039);
  float nearFin = slFin(q,vec2(0.144,-0.116),vec2(-0.078,-0.433),0.106,0.046);
  nearFin = slJoin(nearFin,slFin(q,vec2(0.005,-0.339),vec2(-0.189,-0.466),0.067,0.025),0.04);
  float outline = min(min(tail,farFin),min(hide,nearFin));
  float bib = slFin(q,vec2(0.481,0.3),vec2(0.455,-0.185),0.121,0.209);
  vec3 coat = mix(c1,c0,smoothstep(-0.115,0.1,trunk.y));
  coat = mix(coat,c2,0.72 * fillw(bib,0.11));
  coat = mix(coat,c0,fillw(head,0.15));
  coat = mix(coat,c2,0.52 * fillw(snout,0.08));
  coat = mix(coat,c1*0.52,fillw(ear,0.02));
  float eye = length(h - vec2(0.059,0.043));
  float smile = slFin(h,vec2(0.133,-0.044),vec2(0.274,-0.066),0.009,0.006);
  coat = mix(coat,c1*0.19,fillw(min(smile,min(nose,eye-0.034)),0.03));
  coat = mix(coat,c2,fillw(length(h-vec2(0.068,0.055))-0.011,0.01));
  for(int i=0;i<3;i++) {
    float f = float(i);
    float whisker = slFin(h,vec2(0.19,0.003-0.018*f),vec2(0.392-0.019*f,0.005-0.067*f),0.006,0.003);
    outline = min(outline,whisker);
    coat = mix(coat,c2,fillw(whisker,0.01));
  }
  vec2 grainCell = vec2(q.x*22.0,trunk.y*23.0);
  float grit = length(fract(grainCell)-0.5) - 0.29*p_coat;
  float flecks = step(hash21(floor(grainCell)+PLAY),p_coat*0.68) * smoothstep(-0.04,0.14,trunk.y) * (1.0-smoothstep(0.17,0.38,q.x));
  coat = mix(coat,c2,flecks*fillw(grit/22.0,0.018));
  coat = mix(c1*0.62,coat,fillw(hide,0.12));
  coat = mix(coat,mix(c1*0.48,c1,smoothstep(-0.47,-0.12,q.y)),fillw(nearFin,0.06));
  return vec4(inked(coat,outline*2.6),fillw(outline,0.15));
}`,
});
