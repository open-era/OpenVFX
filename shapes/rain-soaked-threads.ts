import { defineShape } from '../core/define.ts';

// The wet pass follows exactly the same twists as the yarn beneath it.
export const spunThread = defineShape({
  name: 'rain-spun-thread',
  about: 'A twisted hanging strand, or the wet section between two uneven capillary fronts.',
  params: { phase: 0, bend: 0.3, width: 0.28, wet: 0, hit: 0, reach: 0, shade: 0.42 },
  glsl: `vec4 shape(vec2 uv) {
  float y = uv.y;
  float t = (1.0-y)*0.5;
  float x = uv.x - p_bend*t*sin(5.0*t+p_phase);
  float spin = 38.0*y+p_phase;
  float strand = x / max(p_width,0.001);
  float twist = sin(spin + 2.7*strand);
  float end = smoothstep(0.76,0.97,-y);
  float radius = p_width*(0.94+0.06*sin(spin)-0.28*end);
  float fringe = abs(abs(x)-0.68*p_width*end)-radius*(1.0-0.72*end);
  float tip = -y - 0.956 + 0.026*smoothstep(-0.4,0.35,strand);
  float d = max(fringe, max(y-0.965,tip)*5.0);
  float front = y-p_hit + 0.016*twist + 0.009*sin(strand*8.0);
  float limit = max(front*1.85,-front)-p_reach;
  if (p_wet > 0.5) d = max(d,limit*3.0);
  float lightSide = 1.0-smoothstep(0.0,1.2,abs(strand+0.32));
  vec3 dye = mix(c1,c0,0.22+0.70*lightSide);
  dye = mix(dye,c2,lightSide*(0.25+0.24*twist));
  dye *= 0.90+0.10*twist;
  if (p_wet > 0.5) {
    dye *= p_shade + 0.21*smoothstep(-0.09,0.0,limit);
    float sheen = 1.0-smoothstep(0.01,0.36,abs(strand+0.43+0.08*twist));
    dye = mix(dye,c2,sheen*(0.34+0.12*twist));
  }
  return vec4(inked(dye,d),fillw(d,0.18));
}`,
});

export const threadBead = defineShape({
  name: 'rain-thread-bead',
  about: 'A pointed drop with a bright rim, a shaded belly and a small reflected window.',
  params: { point: 0.4 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x*(1.2+p_point*uv.y),uv.y+0.025);
  float d = length(q)-0.66;
  vec3 water = mix(c1,c0,smoothstep(-0.7,0.58,-q.y-0.38*q.x));
  float gleam = length((q-vec2(-0.26,0.24))*vec2(1.4,0.85))-0.22;
  water = mix(water,c2,max(fillw(gleam,0.18),0.76*smoothstep(-0.19,-0.07,d)));
  return vec4(inked(water,d),fillw(d,0.55));
}`,
});
