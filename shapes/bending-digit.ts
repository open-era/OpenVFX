import { defineShape } from '../core/define.ts';

// A single piece of type. Each bit selects one crossbar or upright; the
// inverse bend is evaluated before measuring the distance to the strokes.
export const bendingDigit = defineShape({
  name: 'bending-digit',
  about: 'A bowed numeral with a soft focal plane and a cut bevel.',
  params: { mask: 127, bend: 0, blur: 0, weight: 0.115, depth: 0.06, sweep: 0 },
  glsl: `float digitLine(vec2 p, vec2 a, vec2 b) {
  vec2 v = b - a;
  vec2 q = p - a - v * clamp(dot(p - a, v) / dot(v, v), 0.0, 1.0);
  vec2 t = abs(q);
  return max(max(t.x, t.y), 0.76 * (t.x + t.y));
}
float digitBody(vec2 p) {
  float m = p_mask;
  if (m == 6.0) {
    float stem = digitLine(p, vec2(0.025,-0.54), vec2(0.025,0.54));
    float flag = digitLine(p, vec2(-0.19,0.405), vec2(0.025,0.54));
    return min(min(stem,flag),digitLine(p,vec2(-0.20,-0.54),vec2(0.24,-0.54)));
  }
  if (m == 128.0) return length(p - vec2(0.0,-0.54));
  if (m == 192.0) return min(abs(p.x) + max(0.0,abs(p.y)-0.26),abs(p.y) + max(0.0,abs(p.x)-0.26));
  float d = 2.0;
  vec2 ab = vec2(0.304,0.54);
  vec2 mid = vec2(0.304,0.0);
  if (mod(m,2.0) > 0.5) d = min(d,digitLine(p,-ab * vec2(1.0,-1.0),ab));
  if (mod(floor(m/2.0),2.0) > 0.5) d = min(d,digitLine(p,mid,ab));
  if (mod(floor(m/4.0),2.0) > 0.5) d = min(d,digitLine(p,mid,vec2(ab.x,-ab.y)));
  if (mod(floor(m/8.0),2.0) > 0.5) d = min(d,digitLine(p,-ab,vec2(ab.x,-ab.y)));
  if (mod(floor(m/16.0),2.0) > 0.5) d = min(d,digitLine(p,-mid,-ab));
  if (mod(floor(m/32.0),2.0) > 0.5) d = min(d,digitLine(p,-mid,vec2(-ab.x,ab.y)));
  if (mod(floor(m/64.0),2.0) > 0.5) d = min(d,digitLine(p,-mid,mid));
  return d;
}
vec4 shape(vec2 uv) {
  vec2 p = uv;
  p.x -= p_bend * (0.58 - 2.9 * p.y * p.y);
  float d = digitBody(p) - p_weight;
  float under = digitBody(p + vec2(-0.48,1.0) * p_depth) - p_weight;
  float edge = min(d,under) - 0.022;
  float glint = 1.0 - smoothstep(0.0,0.15,abs(p.y - p.x * 0.32 - p_sweep));
  vec3 rim = mix(c2,c1,smoothstep(-0.55,0.33,p.y));
  vec3 face = mix(c0,c1,0.13 * (1.0 - glint) * (1.0 - smoothstep(-0.56,-0.05,p.y)));
  vec3 col = mix(rim,face,fillw(d + 0.012,0.26));
  float a = fillw(edge,0.32);
  if (EDGE > 0.2) {
    float haze = 1.0 - smoothstep(-p_blur,0.001 + p_blur,edge);
    a = mix(a,haze,clamp(p_blur * 12.0,0.0,1.0));
    col = mix(col,face,clamp(p_blur * 4.0,0.0,0.7));
  }
  return vec4(inked(col,edge * 1.4),a);
}`,
});
