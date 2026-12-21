import { defineShape } from '../core/define.ts';

// A pinched tip at the nozzle end, round shoulders and a wet, rolled leading edge.
export const sealant = defineShape({
  name: 'sealant-ridge',
  about: 'Glossy dab of caulk compressed against a curved wiping edge.',
  params: { press: 0, bend: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * 1.45;
  q.y -= p_bend * (q.x*q.x - 0.25);
  q.x += p_press * 0.52 * q.y*q.y;
  float tip = smoothstep(0.02, 0.92, q.x) * (1.0 - p_press);
  q.y += 0.16 * tip;
  q.y /= 1.0 - 0.66 * tip;
  float d = length(q * vec2(1.07, 1.22)) - 0.89;
  vec2 n = vec2(q.x, q.y * 1.18);
  float h = sqrt(max(0.0, 0.76 - dot(n,n)));
  float key = 0.73*h + dot(n, vec2(-0.32, 0.63));
  vec3 paint = mix(c1, c0, smoothstep(-0.1, 0.55, key));
  paint = mix(paint, c2, 0.38 * smoothstep(0.56, 0.86, key));
  float glint = length(vec2((q.x+0.24)*0.42, q.y-0.39+0.55*q.x*q.x)) - 0.093;
  float dotGlint = length(q - vec2(0.13, 0.38)) - 0.054;
  float lip = abs(d+0.10) - 0.026;
  paint = mix(paint, c2, max(fillw(min(glint, dotGlint), 0.08), 0.62*fillw(lip, 0.04)*smoothstep(0.25,0.65,-q.y)));
  return vec4(inked(paint, d), fillw(d, 0.35));
}`,
});

export const wipingCloth = defineShape({
  name: 'sealant-cloth',
  about: 'Folded cleaning cloth with a stitched hem and a bowed contact edge.',
  params: { flex: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  q.x += 0.17*q.y + (0.11 + 0.16*p_flex)*q.y*q.y;
  q.y -= 0.046*sin(q.x*4.0 + 0.4);
  vec2 b = abs(q) - vec2(0.52, 0.66);
  float d = length(max(b,vec2(0.0))) + min(max(b.x,b.y),0.0) - 0.15;
  float fold = q.y - 0.39 - 0.22*q.x;
  vec3 paint = mix(c0, c1, smoothstep(-0.55, 0.65, q.x) * 0.58);
  paint = mix(paint, c1, fillw(fold+0.86,0.08));
  paint = mix(paint, c2, 0.7*fillw(-fold,0.12));
  paint = mix(paint, c1, fillw(abs(fold+0.02)-0.035,0.04));
  paint = mix(paint, c1, fillw(0.46-q.x,0.07));
  float stitch = max(abs(q.x-0.32)-0.034, abs(fract(6.0*q.y)-0.5)*0.16-0.043);
  paint = mix(paint, c2, fillw(stitch,0.045));
  return vec4(inked(paint,d),fillw(d,0.26));
}`,
});
