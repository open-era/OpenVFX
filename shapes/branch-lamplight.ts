import { defineShape } from '../core/define.ts';

// The same fork mask is sampled at two depths: the wood itself and its wider
// penumbra, projected away from the wick onto the suspended droplets.
const forks = `
float limb(vec2 p, vec2 a, vec2 b, float base, float tip) {
  vec2 v = b - a;
  float s = clamp(dot(p - a, v) / dot(v, v), 0.0, 1.0);
  return length(p - a - s*v) - mix(base, tip, s) * p_girth;
}
float bough(vec2 p) {
  float d = limb(p, vec2(-0.98,-0.25), vec2(-0.62,0.10), 0.083,0.048);
  d = min(d, limb(p, vec2(-0.62,0.10), vec2(-0.49,0.37), 0.049,0.036));
  d = min(d, limb(p, vec2(-0.49,0.37), vec2(-0.18,0.54), 0.036,0.017));
  d = min(d, limb(p, vec2(-0.18,0.54), vec2(0.12,0.55), 0.018,0.003));
  d = min(d, limb(p, vec2(-0.18,0.54), vec2(-0.02,0.79), 0.016,0.002));
  d = min(d, limb(p, vec2(-0.49,0.37), vec2(-0.54,0.62), 0.027,0.014));
  d = min(d, limb(p, vec2(-0.54,0.62), vec2(-0.38,0.86), 0.014,0.002));
  d = min(d, limb(p, vec2(-0.62,0.10), vec2(-0.35,0.15), 0.028,0.014));
  d = min(d, limb(p, vec2(-0.35,0.15), vec2(-0.19,0.30), 0.015,0.002));
  d = min(d, limb(p, vec2(-0.35,0.15), vec2(-0.18,0.11), 0.009,0.002));
  return d;
}
float grove(vec2 p) {
  vec2 q = p + vec2(0.011*sin(24.0*p.y + p_seed), 0.009*sin(26.0*p.x + p_seed));
  return min(bough(q), bough(vec2(-q.x + 0.043, -q.y + 0.035 + q.x*0.34)));
}`;

export const fogSpill = defineShape({
  name: 'branch-lamp-fog', about: 'Light scattering outward through wind-streaked mist behind forked branches.',
  params: { front: 1, girth: 1, seed: 1, drift: 0, haze: 1 },
  glsl: forks + `
vec4 shape(vec2 uv) {
  float r = length(uv);
  vec2 m = uv * vec2(2.9,5.1) + vec2(p_seed - p_drift, p_seed);
  float billow = vnoise(m) * 0.62 + vnoise(m * 2.35 + vec2(0.0,p_drift)) * 0.38;
  float fog = (billow - 0.5) * p_haze;
  float d = r - p_front * (0.84 + 0.23*fog);
  float shadow = smoothstep(-0.018,0.062,grove(uv * 0.82));
  float beams = smoothstep(-0.03,0.085,grove(uv * 0.63));
  float light = clamp(1.0 - r + fog * 0.42 - 0.28*(1.0-shadow) - 0.18*(1.0-beams), 0.0, 1.0);
  if (EDGE < 0.2) {
    float edge = d + p_front * (0.17*(1.0-beams) + 0.08*(1.0-shadow) + 0.04*sin(37.0*uv.y + 4.0*billow));
    vec3 bands = mix(c1*0.73,mix(c1,c0,0.84),smoothstep(0.22,0.26,light));
    bands = mix(bands,c0,smoothstep(0.44,0.48,light));
    bands = mix(bands,c2,smoothstep(0.65,0.69,light));
    return vec4(inked(bands,edge*2.5), fill(edge));
  }
  vec3 tint = mix(c1,c0,smoothstep(0.04,0.59,light));
  tint = mix(tint,c2,smoothstep(0.5,1.0,light));
  float a = (1.0-smoothstep(-0.29,0.035,d)) * (0.28+0.72*light) * (0.48+0.52*shadow);
  return vec4(tint,a * smoothstep(0.0,0.2,p_front));
}`,
});

export const branchScreen = defineShape({
  name: 'branch-lamp-boughs', about: 'Tapered tree limbs revealed by the expanding pool, with a lit inner edge.',
  params: { front: 1, girth: 1, seed: 1 },
  glsl: forks + `
vec4 shape(vec2 uv) {
  float d = grove(uv);
  float rim = smoothstep(-0.004,0.014,grove(uv * 0.963));
  float cut = length(uv) - 0.85*p_front;
  vec3 wood = mix(c0 * 0.25,c1,0.56*rim);
  float a = fillw(d,0.09);
  if (EDGE < 0.2) a *= fillw(cut,0.22);
  else a *= 1.0 - smoothstep(-0.19,0.0,cut);
  return vec4(wood,a);
}`,
});

export const lampStem = defineShape({
  name: 'branch-lamp-stem', about: 'Dark lamp standard tapering into the fog below the glass.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  float w = 0.49 + 0.16*smoothstep(0.53,0.9,uv.y);
  float d = max(abs(uv.x) - w * smoothstep(-0.8,-0.41,uv.y), abs(uv.y)-0.8);
  return vec4(c0 * (0.22 + 0.47*smoothstep(0.12,0.43,uv.x)),fillw(d,0.22));
}`,
});

export const pathLamp = defineShape({
  name: 'branch-lamp-housing', about: 'A peaked lamp with a glowing tapered glass pane and a slender post.',
  params: { heat: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = vec2(abs(uv.x),uv.y);
  float pane = max(p.x - 0.39 - 0.13*p.y, abs(p.y)-0.42);
  float roof = max(p.x * 0.51 + p.y - 0.79, 0.47-p.y);
  float knob = length(p-vec2(0.0,0.815))-0.074;
  float base = max(p.x - 0.435, abs(p.y+0.49)-0.073);
  float neck = max(p.x - 0.23, abs(p.y+0.59)-0.075);
  float d = min(min(roof,knob),min(min(base,neck),pane-0.065));
  float glass = fillw(pane,0.35);
  vec3 metal = mix(c0*0.24,c0,0.65*smoothstep(0.48,0.8,p.y));
  float shine = 1.0-smoothstep(0.02,0.5,length(p*vec2(1.2,0.89))/p_heat);
  vec3 bulb = mix(c1,c2,0.3+0.7*shine);
  bulb = mix(bulb,metal,0.78*stroke(p.x-0.245-0.095*p.y,0.038));
  return vec4(inked(mix(metal,bulb,glass),d*1.9),fillw(d,0.3));
}`,
});
