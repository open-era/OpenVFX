import { defineShape } from '../core/define.ts';

export const skidMetal = defineShape({
  name: 'skid-metal',
  about: 'A milled metal counter with an inset diamond and slanting reflected light, or a tapered shaving.',
  params: { streak: 0, silver: 1, shine: 0, rim: 0.14 },
  glsl: `vec4 shape(vec2 uv) {
  if (p_streak > 0.5) {
    vec2 line = uv * vec2(1.32,2.6);
    float x = clamp(line.x * 0.5 + 0.5,0.0,1.0);
    float d = max(abs(line.y) - 0.86 * sqrt(x) * smoothstep(0.0, 0.08, 1.0-x), abs(line.x)-0.98);
    vec3 paint = mix(c1, c0, smoothstep(0.1,0.8,x));
    paint = mix(paint,c2,smoothstep(0.72,0.96,x));
    paint *= 0.65 + 0.35 * smoothstep(-0.2,0.15,uv.y);
    return vec4(mix(paint,vec3(dot(paint,vec3(0.33))),p_silver),fillw(d,0.6));
  }
  vec2 q = uv * vec2(1.15,1.334);
  float face = length(q-vec2(0.0,0.075));
  float d = min(face,length(q+vec2(0.0,0.075))) - 0.88;
  float angle = atan(q.y+0.0001,q.x);
  float shine = 1.0-smoothstep(0.06,0.32,abs(q.x-0.42*q.y-p_shine));
  float bevel = 0.5+0.5*cos(3.0*angle + 2.5*p_shine);
  vec3 rim = mix(c1*0.25,c2*1.3,bevel);
  vec3 paint = mix(c0,c1*0.38,0.54-0.46*q.y);
  paint *= 0.95+0.05*sin(48.0*q.y);
  float ins = 0.88-p_rim;
  float gem = abs(q.x)*1.23+abs(q.y-0.075)-0.55*ins;
  paint = mix(paint,c2,fillw(gem,0.3));
  paint = mix(paint,c1*0.5,stroke(gem,0.035));
  paint = mix(paint,rim,smoothstep(ins-0.01,ins+0.01,face));
  paint = mix(paint,c1*0.35,stroke(face-ins,0.04));
  paint = mix(paint,c2*1.38,0.9*shine);
  float knurl = 0.45+0.23*cos(q.x*48.0);
  paint = mix(paint,c1*knurl,smoothstep(0.87,0.89,face));
  paint = mix(paint,vec3(dot(paint,vec3(0.33))),p_silver);
  return vec4(inked(paint,d),fill(d));
}`,
});

/**
 * Two tapered shavings in one quad, for the top of the count range where two same-part shavings share a
 * draw item so the play stays inside the 16-item budget. Each keeps the exact shaving look of `skid-metal`
 * (its own centre, half-size, taper and silver finish) and the later one covers the earlier where they overlap.
 */
export const skidMetalPair = defineShape({
  name: 'skid-metal-pair',
  about: 'Two tapered metal shavings in one quad: each with its own place, size and finish, drawn overlap for overlap.',
  params: {
    streak: 1, silver: 1, halfW: 1, halfH: 1,
    ax: 0, ay: 0, aw: 0.5, ah: 0.5,
    bx: 0, by: 0, bw: 0.5, bh: 0.5,
  },
  glsl: `vec4 shaving(vec2 p, vec2 centre, vec2 ext) {
  if (ext.x <= 1e-6 || ext.y <= 1e-6) return vec4(0.0);
  vec2 uv = (p - centre) / ext;
  if (max(abs(uv.x), abs(uv.y)) > 1.6) return vec4(0.0);
  vec2 line = uv * vec2(1.32,2.6);
  float x = clamp(line.x * 0.5 + 0.5,0.0,1.0);
  float d = max(abs(line.y) - 0.86 * sqrt(x) * smoothstep(0.0, 0.08, 1.0-x), abs(line.x)-0.98);
  vec3 paint = mix(c1, c0, smoothstep(0.1,0.8,x));
  paint = mix(paint,c2,smoothstep(0.72,0.96,x));
  paint *= 0.65 + 0.35 * smoothstep(-0.2,0.15,uv.y);
  return vec4(mix(paint,vec3(dot(paint,vec3(0.33))),p_silver),fillw(d,0.6));
}
vec4 shape(vec2 uv) {
  vec2 p = uv * vec2(p_halfW, p_halfH);
  vec4 a = shaving(p, vec2(p_ax, p_ay), vec2(p_aw, p_ah));
  vec4 b = shaving(p, vec2(p_bx, p_by), vec2(p_bw, p_bh));
  float alpha = b.a + a.a * (1.0 - b.a);
  vec3 prem = b.rgb * b.a + a.rgb * a.a * (1.0 - b.a);
  return vec4(alpha > 1e-5 ? prem / alpha : vec3(0.0), alpha);
}`,
});
