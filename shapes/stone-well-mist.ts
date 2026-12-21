import { defineShape } from '../core/define.ts';

// The joints on the cap turn down over its front edge. Each lower course is
// inset and staggered, so its mortar lines don't line up with the capstones.
export const mistCurb = defineShape({
  name: 'mist-curb',
  about: 'An open stone shaft with wedge-shaped capstones and two courses of chipped masonry.',
  params: { blocks: 14, mouth: 0.63, offset: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(1.0, 3.55);
  float r = length(q);
  float x = uv.x;
  float y = uv.y;
  float capArc = 0.282 * sqrt(max(0.0, 0.91 * 0.91 - x*x));
  float bodyArc = 0.282 * sqrt(max(0.0, 0.84 * 0.84 - x*x));
  float cap = max(abs(x) - 0.91, max(y - capArc, -y - capArc - 0.185));
  float body = max(abs(x) - 0.84, max(y + 0.13, -y - bodyArc - 0.62));
  float outer = min(cap, body);
  float grain = vnoise(uv * vec2(24.0, 32.0) + p_offset);
  outer += 0.019 * (grain - 0.5);
  float tier = (-y - bodyArc - 0.18) / 0.22;
  float row = clamp(floor(tier), 0.0, 1.0);
  bool lip = cap < 0.0;
  bool top = r < 0.91;
  float rad = lip ? 0.91 : 0.84;
  float a = top ? atan(q.y, q.x + 0.0001) : -acos(clamp(x / rad, -1.0, 1.0));
  float cell = a * p_blocks / 6.2831853 + p_offset + (lip ? 0.0 : 0.46 + row*0.5);
  float stone = hash21(vec2(mod(floor(cell),p_blocks), lip ? 4.0 : row));
  float along = min(fract(cell), 1.0-fract(cell)) * (5.5 / p_blocks);
  float across = lip ? min(-y - capArc, y + capArc + 0.185) : min(fract(tier),1.0-fract(tier))*0.22;
  if (top) across = min(0.91-r, r-p_mouth)*0.56;
  float bevel = min(along, across) - 0.014 + 0.016*(grain-0.5);
  float light = 0.66 - 0.22*x + 0.18*stone + 0.12*(grain-0.5);
  vec3 face = mix(c1, c0, (lip ? 0.46 : 0.09) + 0.26*stone) * light;
  if (!lip) face *= 0.81 + 0.16*row;
  if (top) face = mix(c0,c2,0.26+0.48*stone)*(0.88-0.18*x);
  float shine = (1.0-smoothstep(0.0,0.03,bevel)) * (top ? 0.52 : 0.24);
  face = mix(face,c2,shine);
  face = mix(c1*0.22,face,smoothstep(-0.008,0.009,bevel));
  if (r < p_mouth) {
    float depth = length(vec2(x, q.y+0.47));
    float reflection = 1.0 - smoothstep(0.02,0.09,abs(depth-p_mouth));
    face = c1*(0.14+0.34*smoothstep(-0.25,0.65,q.y)) + c0*reflection*0.19;
  }
  return vec4(inked(face,outer*1.9), fillw(outer,0.13));
}`,
});

// A ribbon of vapour viewed edge on. The two wave trains travel up the
// column at different speeds and pinch off islands near its ragged tip.
export const wellVeil = defineShape({
  name: 'well-veil',
  about: 'A folded tongue of well fog that unrolls from a low bank and breaks apart at the crest.',
  params: { phase: 0, curl: 1, cycles: 2, lean: 0, weight: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float h = 0.5*(uv.y+1.0);
  float t = 6.2831853*(p_phase+U*p_cycles);
  float wave = h*9.2 - t;
  float fold = sin(wave + 0.35*sin(5.0*h-t));
  float drift = h*p_lean + p_curl*(0.08+0.23*h)*fold;
  float x = uv.x - drift;
  float noise = vnoise(vec2(uv.x*4.0+cos(t), h*8.0+sin(t)) + p_phase*12.0);
  float hem = sin(17.0*h-t*2.0+1.2*x);
  float width = (0.45-0.19*h+0.11*hem+0.19*(noise-0.5)) * p_weight;
  float d = abs(x+0.046*sin(3.0*x+wave*2.0)) - width;
  d = max(d, (0.014-h)*4.0 + 0.68*x*x + 0.035*hem);
  float crest = 0.79 + 0.072*sin(t+1.8) + 0.06*(noise-0.5);
  float cap = length(vec2(x, max(h-crest,0.0)*3.4)) - width;
  d = max(d, cap);
  float gap = length(vec2(x + 0.24*cos(wave), (h-0.69-0.15*sin(t))*3.6));
  d = max(d, (0.15+0.08*hem)*p_weight - gap);
  float ridge = 1.0-smoothstep(0.0,0.25,abs(x-0.12*fold+0.1*hem));
  vec3 tint = mix(c2,c1,smoothstep(0.0,0.63,h));
  tint = mix(tint,c0,0.28+0.57*ridge);
  if (EDGE < 0.2) return vec4(inked(tint,d*2.6),fillw(d,0.24));
  float body = 1.0-smoothstep(-0.29,0.21,d);
  float haze = body*(0.34+0.38*ridge+0.23*noise)*(1.0-smoothstep(0.48,0.98,h));
  return vec4(tint,haze*smoothstep(0.0,0.08,h));
}`,
});
