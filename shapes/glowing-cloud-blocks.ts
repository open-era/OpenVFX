import { defineShape } from '../core/define.ts';

/** The same terraced outline seen in the sky and flattened onto the ground. */
export const cloudSteps = defineShape({
  name: 'cloud-steps',
  about: 'A bank of luminous rectangular cloud lobes with a sloping sunlit cap and a projected silhouette.',
  params: { pass: 2, crown: 1, flare: 0.15, phase: 0, lean: 0 },
  glsl: `
float cloudBox(vec2 pt, vec2 halfSize) {
  vec2 b = abs(pt) - halfSize + 0.026;
  return length(max(b, 0.0)) + min(max(b.x, b.y), 0.0) - 0.026;
}
float terrace(vec2 q) {
  float h = p_crown;
  float d = cloudBox(q - vec2(0.0,-0.096), vec2(0.76,0.121));
  d = min(d, cloudBox(q - vec2(-0.036,-0.158), vec2(0.51,0.132)));
  d = min(d, cloudBox(q - vec2(-0.13,0.135*h), vec2(0.236,0.245*h)));
  d = min(d, cloudBox(q - vec2(0.248,0.049*h), vec2(0.238,0.166*h)));
  d = min(d, cloudBox(q - vec2(-0.43,0.025*h), vec2(0.132,0.127*h)));
  return d;
}
vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * (1.0 - 2.0*p_lean), uv.y);
  vec2 depth = vec2(-0.092, 0.104);
  float front = terrace(q);
  float back = terrace(q-depth);
  float d = min(front, back);
  if (p_pass < 0.5) {
    float shade = fillw(d, 0.42);
    float penumbra = halo(max(0.0,d),0.115);
    vec3 tone = mix(c1,c0,0.79 + 0.21*smoothstep(-0.04,0.14,-d));
    tone *= 1.0 / (1.0 + 2.2*max(tone.r,max(tone.g,tone.b)));
    if (EDGE < 0.2) return vec4(tone,shade);
    return vec4(tone,0.68*shade + 0.24*penumbra);
  }
  if (p_pass < 0.9) {
    float pool = halo(max(0.0,d),0.16);
    if (EDGE < 0.2) return vec4(c0*0.53,fillw(d,0.35));
    return vec4(mix(c0,c1,pool*0.38),pool*0.46);
  }
  if (p_pass < 1.5) {
    float ray = halo(max(0.0,d),p_flare);
    float light = 0.77 + 0.19*cos(p_phase + 3.4*q.x);
    if (EDGE < 0.2) return vec4(c1,fill(d + 0.01 - p_flare*0.32));
    return vec4(mix(c0,c1,ray),ray*light);
  }
  float high = fillw(back,0.35)*(1.0-fillw(front,0.32));
  float side = fillw(terrace(q + vec2(0.0,-depth.y)),0.24);
  float foot = fillw(q.y+0.118+0.018*cos(4.0*q.x + p_phase),0.22);
  float stepFace = fillw(cloudBox(q - vec2(0.053,0.17),vec2(0.055,0.27)),0.18);
  vec3 paint = mix(c0,c1,max(0.4*stepFace,0.84*foot));
  paint = mix(paint,mix(c1,c2,0.22+0.78*side),high);
  float rim = fillw(0.026 + d,0.2);
  paint = mix(paint,c2,(1.0-rim)*0.55);
  return vec4(inked(paint,d),fillw(d,0.46));
}`,
});
