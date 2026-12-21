import { defineShape } from '../core/define.ts';

// Evaluate the same wave crests in pond space even on the two little clods.
const current = `float waterPhase(vec2 q) {
  float t = 6.2831853 * U + p_phase;
  float sway = sin(t + 2.5*q.y) + 0.46*sin(2.0*t - 3.7*q.x + q.y);
  return q.y * p_waves * 3.3 + 0.58*sin(4.3*q.x + 3.1*q.y + p_phase) + p_motion * 2.5*sway;
}`;
const flow = { waves: 7, phase: 0, motion: 1 };

export const pondSkin = defineShape({
  name: 'clay-pond-skin', about: 'Shallow irregular pond with small travelling slivers of sky.',
  params: { ...flow, span: 2.15, reach: 2.24 },
  glsl: `${current}
vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(p_span, p_reach);
  float a = waterPhase(q);
  vec2 shore = vec2(uv.x, (uv.y + 0.2) * 1.29);
  float bank = vnoise(5.0*shore + p_phase) - 0.5;
  float d = length(shore) - 0.917 + 0.097*bank + 0.012*sin(a);
  float light = 0.39 + 0.18*uv.y + 0.19*sin(a) + 0.22*vnoise(q*vec2(2.5, 9.0) + p_phase);
  vec3 water = mix(c1, c0, light) * (0.66 + 0.18*uv.y);
  float glints = smoothstep(0.87, 1.0, cos(a)) * smoothstep(0.48, 0.74, vnoise(q*vec2(3.0, 6.0) + p_phase));
  water = mix(water, c2, glints * 0.72);
  water = mix(water, c0, 0.55 * smoothstep(-0.09,-0.025,d));
  return vec4(inked(water,d),fillw(d,0.22));
}`,
});

export const clayMirror = defineShape({
  name: 'pond-clay-mirror', about: 'A rounded, pitted clay bank and its wave-sheared inverted image.',
  params: { ...flow, bend: 0.1, depth: 1.92, mirror: 0, scale: 1, offset: 0 },
  glsl: `${current}
vec4 shape(vec2 uv) {
  vec2 local = uv * vec2(1.4, mix(1.13, p_depth + 0.18, p_mirror));
  float a = waterPhase(local*p_scale + vec2(0.0, p_offset));
  float crest = sin(a) + 0.4*sin(2.0*a + p_phase + local.x);
  vec2 q = local;
  if (p_mirror > 0.5) {
    q.y = -local.y / p_depth;
    q.y *= 0.54 + 0.46 * clamp(q.y,0.0,1.0);
    q.x += p_bend * crest * smoothstep(0.02, 0.83, q.y);
    q.y += 0.18 * p_bend * sin(a + 1.4);
  }
  float grain = vnoise(q*8.0 + p_phase);
  float mud = vnoise(q*vec2(5.0, 14.0) + p_phase) + 0.42*vnoise(q*28.0 - p_phase);
  float foot = -q.y - (1.0-q.x*q.x)*0.34*(1.0-p_mirror);
  float d = max(foot, length(vec2(q.x, max(q.y,0.0))) - 0.984 + 0.065*(grain-0.5));
  float z = sqrt(max(0.0, 1.0-dot(q,q)));
  float key = dot(vec3(q,z),vec3(-0.58,0.72,0.37)) + 0.44*(mud-0.76);
  vec3 clay = mix(c1,c0,0.18+0.81*smoothstep(-0.18,0.81,key));
  clay *= 0.52 + 0.31*smoothstep(-0.17,0.5,q.y) + 0.19*mud;
  float wet = smoothstep(0.79,0.98,key) * smoothstep(0.62,0.94,mud);
  clay = mix(clay,c2,0.68*wet);
  float split = smoothstep(0.77,0.99,cos(a)) * smoothstep(0.08,0.92,q.y);
  vec3 image = mix(clay, c2, 0.1 + 0.18*q.y + 0.35*split) * (0.74 + 0.16*sin(a));
  float cut = smoothstep(0.63,0.88,split + 0.16*sin(6.0*q.x + p_phase));
  return vec4(inked(mix(clay,image,p_mirror),d), fillw(d,0.3)*(1.0-p_mirror*cut));
}`,
});

export const wetEdge = defineShape({
  name: 'pond-wet-edge', about: 'Broken concentric wakes curving around the foot of the mud.',
  params: { ...flow, width: 0.026 },
  glsl: `${current}
vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(1.62,1.34);
  float t = U*6.2831853+p_phase;
  float a = waterPhase(q);
  float radial = length(vec2(q.x,q.y*1.28)) + 0.013*sin(a);
  float skirt = stroke(radial - 1.035 - 0.022*p_motion*sin(t), 2.0*p_width);
  float curl = stroke(radial - 1.34 - 0.08*p_motion*sin(t-1.1), 1.25*p_width);
  float gaps = smoothstep(-0.36,0.22,sin(q.x*8.0+p_phase+0.65*p_motion*sin(t)) - q.y*0.42);
  float cover = max(skirt*(0.7+0.3*gaps),curl*gaps) * (1.0-smoothstep(0.0,0.36,q.y));
  return vec4(mix(mix(c1,c2,0.32),c0,gaps),cover);
}`,
});
