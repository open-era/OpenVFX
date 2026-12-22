import { defineShape } from '../core/define.ts';

/** A low, polished granite torus seen just above ice level. */
export const curlingRock = defineShape({
  name: 'curling-rock',
  about: 'Turned granite shoulders, a rough striking band and an inset running foot.',
  params: { turn: 0, shade: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x, uv.y + 0.055);
  float x = q.x / 0.89;
  float bend = sqrt(max(0.0, 1.0 - x*x));
  vec2 v = abs(q / vec2(0.89, 0.445));
  float slab = (length(v*v) - 1.0) * 0.23;
  float foot = (length(vec2(q.x, (q.y+0.407)*7.4)) - 0.62) * 0.135;
  float d = min(slab, foot);
  float h = q.y + 0.145*bend;
  float az = asin(clamp(x, -1.0, 1.0)) + p_turn;
  vec2 grain = vec2(az, h) * vec2(23.0, 34.0);
  float flake = hash21(floor(grain));
  float grit = smoothstep(0.77, 1.0, flake) - 0.75 * smoothstep(0.72, 1.0, 1.0-flake);
  float key = clamp(0.51 + 0.37*bend - 0.37*x, 0.0, 1.0);
  float polish = smoothstep(-0.47, -0.19, h) * (0.44 + 0.56*key);
  vec3 granite = mix(c0, c1, clamp(0.39*polish + 0.26*grit, 0.0, 1.0));
  float stripe = fillw(abs(h-0.09)-0.078, 0.1);
  granite = mix(granite, mix(c0,c2,0.35+0.42*key+0.2*grit), stripe);
  float bevel = fillw(abs(h-0.183)-0.017, 0.06);
  granite = mix(granite, c1, bevel*key);
  float sheen = fillw(length((q-vec2(-0.49,0.22))*vec2(0.65,2.7))-0.095, 0.12);
  granite = mix(granite, c1, sheen);
  granite *= 0.43 + 0.57*smoothstep(-0.345,-0.06,h);
  granite *= 1.0 - 0.4*fillw(foot, 0.15);
  return vec4(inked(granite * p_shade, d), fillw(d,0.35));
}`,
});

/** A single curling grip: one post, a swept elbow and a free rounded end. */
export const curlingGrip = defineShape({
  name: 'curling-grip',
  about: 'A coloured cap and raised cantilever grip turning about the vertical spindle.',
  params: { turn: 0, height: 1, capOnly: 0, shade: 1 },
  glsl: `float gripLine(vec2 p, vec2 a, vec2 b) {
  vec2 ab = b-a;
  return length(p-a-ab*clamp(dot(p-a,ab)/max(0.0001,dot(ab,ab)),0.0,1.0));
}
vec4 shape(vec2 uv) {
  vec2 axis = vec2(cos(p_turn), 0.29*sin(p_turn));
  vec2 base = vec2(0.0,0.315);
  float cap = (length((uv-base)*vec2(1.0,3.15))-0.59)*0.32;
  float lip = (length((uv-base+vec2(0.0,0.052))*vec2(1.0,3.15))-0.60)*0.32;
  vec2 root = base + 0.295*axis;
  vec2 elbow = root + vec2(0.0,0.315*p_height);
  vec2 tip = elbow - 0.72*axis;
  float stem = gripLine(uv,root,elbow) - 0.099;
  float bar = gripLine(uv,elbow,tip) - 0.09;
  float grip = min(stem,bar);
  float showGrip = 1.0 - step(0.5, p_capOnly);
  float d = mix(min(cap,lip), min(min(cap,lip),grip), showGrip);
  vec3 rgb = mix(c0*0.53, c0, fillw(cap,0.16));
  float seat = (length((uv-base)*vec2(1.0,3.15))-0.46)*0.32;
  rgb = mix(rgb,c1,0.55*fillw(abs(seat)-0.013,0.045));
  float top = gripLine(uv,elbow+vec2(0.0,0.034),tip+vec2(0.0,0.034));
  vec3 enamel = mix(c0*0.62,c1,smoothstep(-0.04,0.035,uv.y-elbow.y+0.025));
  enamel = mix(enamel,c2,0.83*fillw(top-0.024,0.05));
  rgb = mix(rgb, inked(enamel,grip*1.5),fillw(grip,0.12) * showGrip);
  return vec4(inked(rgb * p_shade, d*1.6),fillw(d,0.15));
}`,
});
