import { defineShape } from '../core/define.ts';

// The lifting tapes follow the seams of the bladder into its narrow mouth.
export const liftBladder = defineShape({
  name: 'salvage-lift-bladder',
  about: 'Pear-shaped diving bag with sewn webbing, a reflective collar and a fill valve.',
  params: { turn: 0, tape: 0.09 },
  glsl: `vec4 shape(vec2 uv) {
  float y = (uv.y - 0.075) / 0.82;
  float breadth = 0.716 + 0.20 * y;
  float x = uv.x / breadth;
  float shell = (length(vec2(x,y)) - 1.0) * breadth;
  float neck = max(abs(uv.x) - 0.157, abs(uv.y + 0.72) - 0.105);
  float d = min(shell, neck);
  float line = x - p_turn * (1.0 - y*y);
  float seam = abs(abs(line) - (0.44 + 0.20*y - 0.26*y*y));
  float key = clamp(0.57 + 0.42*y - 0.37*x - 0.23*x*x, 0.0, 1.0);
  vec3 cloth = mix(c1, c0, smoothstep(0.0, 0.68, key));
  float belt = abs(y + 0.31 - 0.14*x*x) - 0.097;
  cloth = mix(cloth, c2, fillw(belt,0.16));
  cloth = mix(cloth, c1, fillw(seam - p_tape,0.13));
  float stitch = abs(seam - p_tape*0.66) - 0.013;
  cloth = mix(cloth, c2, 0.55 * fillw(stitch,0.04));
  float glint = length(vec2((x+0.27-0.5*(y-0.64))*1.8, y-0.64)) - 0.17;
  cloth = mix(cloth, c2, fillw(glint,0.20));
  float valve = length(uv - vec2(0.29,0.28));
  cloth = mix(cloth,c1,fillw(valve-0.095,0.15));
  cloth = mix(cloth,c2,fillw(valve-0.046,0.07));
  cloth = mix(cloth,c1,fillw(uv.y+0.655,0.1));
  return vec4(inked(cloth,d),fill(d));
}`,
});

export const salvageSling = defineShape({
  name: 'salvage-crate-sling',
  about: 'Twin slings meeting at a lifting eye over a battened salvage case.',
  params: {},
  glsl: `vec4 shape(vec2 point) {
  vec2 uv = point * 1.2;
  vec2 q = vec2(abs(uv.x),uv.y);
  vec2 b = abs(uv) - vec2(0.67,0.31);
  float box = length(max(b,vec2(0.0))) + min(max(b.x,b.y),0.0) - 0.052;
  vec2 a = q - vec2(0.49,0.29);
  vec2 v = vec2(-0.47,0.51);
  float rope = length(a - v * clamp(dot(a,v)/dot(v,v),0.0,1.0)) - max(0.064,PIXEL*0.58);
  float eye = abs(length(uv-vec2(0.0,0.85))-0.082)-0.055;
  float d = min(rope,eye);
  float rim = abs(q.y-0.18)-0.048;
  float web = abs(q.x-0.49)-0.064;
  float latch = max(q.x-0.095,abs(q.y-0.15)-0.115);
  vec3 caseColor = mix(c0,c1,0.34 + 0.32*uv.y);
  caseColor = mix(caseColor,c0,fillw(rim,0.1));
  caseColor = mix(caseColor,c2,fillw(min(web,latch),0.14));
  vec3 rgb = mix(c2,inked(caseColor,box),fillw(box,0.25));
  return vec4(rgb,max(fillw(d,0.09),fillw(box,0.44)));
}`,
});
