import { defineShape } from '../core/define.ts';

export const prismPane = defineShape({
  name: 'prism-pane',
  about: 'Clear glass with polished edges and a pair of sloping reflected highlights.',
  params: { bevel: 0.025, slide: 0, edgeOnly: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv) - vec2(0.89, 0.68);
  float d = length(max(q, 0.0)) + min(max(q.x,q.y), 0.0) - 0.055;
  float edge = abs(d + p_bevel * 0.5) - p_bevel * 0.5;
  float lip = abs(d + p_bevel * 1.85) - 0.005;
  float slope = uv.x - uv.y * 0.43 - p_slide;
  float bevel = max(stroke(d + p_bevel * 0.5, p_bevel), fillw(max(lip, 0.24 - abs(slope)), 0.025));
  float stripe = min(abs(slope + 0.59) - 0.045, abs(slope + 0.49) - 0.012);
  stripe = min(stripe, abs(slope - 0.73) - 0.024);
  float shine = fillw(max(stripe, d + 0.075), 0.07);
  float glint = smoothstep(0.24, 0.75, abs(slope));
  vec3 rim = mix(c0, c1, glint);
  rim = mix(rim, c2, smoothstep(0.63, 0.9, abs(slope)) * fillw(edge, 0.06));
  if (p_edgeOnly > 0.5) {
    float ea = EDGE < 0.2 ? stroke(d + p_bevel * 0.5, p_bevel) : stroke(d + p_bevel * 0.5, p_bevel) * 0.62;
    return vec4(rim, ea);
  }
  float a = EDGE < 0.2 ? max(bevel, shine * step(0.44,abs(uv.y))) : max(bevel * 0.72, shine * 0.17 + fill(d) * 0.055);
  return vec4(mix(rim, c1, shine), a);
}`,
});

export const prismFan = defineShape({
  name: 'prism-fan',
  about: 'A dispersing wedge of light with a curved caustic and a thinner secondary bow.',
  params: { x: 0, y: 0, angle: 0, spread: 1, reach: 1, ribs: 9, bend: 0.12, split: 1, phase: 0, bevel: 0.025 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 v = uv - vec2(p_x,p_y);
  vec2 axis = vec2(cos(p_angle), sin(p_angle));
  vec2 q = vec2(dot(v,axis), dot(v,vec2(-axis.y,axis.x)));
  float r = length(q);
  float t = atan(q.y, max(0.0001, q.x)) / p_spread + 0.5;
  float f = clamp(t,0.0,1.0);
  float rib = cos(6.2831853 * (f * p_ribs + p_phase));
  float end = p_reach * (1.0 - p_bend * (f - 0.5) * 2.0 + 0.012 * EDGE * rib);
  float along = r / end;
  float side = max(abs(q.y) * cos(p_spread * 0.5) - q.x * sin(p_spread * 0.5), 0.008 - q.x);
  float bow = abs(r - end * 0.985) - 0.015;
  float echo = abs(r - end * 1.065) - 0.008;
  float glass = max(abs(uv.x) - 0.935, abs(uv.y) - 0.725) + p_bevel;
  float mask = fillw(max(glass,side), 0.15);
  float stripe = 0.5 + 0.5 * rib;
  float a = fillw(r - end,0.15) * (0.31 + 0.39 * smoothstep(0.28,1.0,along) + 0.17 * stripe);
  a = max(a, 0.98 * halo(max(bow,0.0),0.052));
  a = max(a, 0.55 * fillw(echo,0.05));
  if (EDGE < 0.2) {
    float gap = min(0.94 - along, stripe - 0.065);
    a = max(fillw(-gap,0.02), max(fillw(bow,0.04),fillw(echo,0.03)));
    // A gap below one art pixel would punch noisy holes in the narrower end.
    if (PIXEL > 0.0) {
      a = fillw(r - end,0.08);
      stripe = floor(3.0 * stripe) / 3.0;
    }
  }
  // Rotate the incoming hue about the neutral axis. Explicit palettes instead span the wedge directly.
  vec3 roles = mix(mix(c1,c0,smoothstep(0.0,0.49,f)),c2,smoothstep(0.49,1.0,f));
  vec3 neutral = vec3((c0.r + c0.g + c0.b) / 3.0);
  vec3 chroma = c0 - neutral;
  float theta = (f - 0.56) * 5.45;
  vec3 spectrum = neutral + chroma * cos(theta) + cross(vec3(0.57735027),chroma) * sin(theta);
  vec3 col = mix(roles, max(spectrum,0.0), p_split);
  col *= 0.82 + 0.18 * stripe + 0.35 * fillw(bow,0.055);
  return vec4(col, mask * a);
}`,
});

export const prismCatch = defineShape({
  name: 'prism-catch',
  about: 'Point reflection drawn out into four narrow spurs on the glass.',
  params: { x: 0, y: 0, span: 0.14 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 v = abs(uv - vec2(p_x,p_y));
  vec2 q = sqrt(v / p_span);
  float d = (q.x + q.y * 0.83 - 1.0) * p_span;
  float a = max(fillw(d, 0.09), EDGE * 0.66 * halo(length(v),p_span * 0.53));
  return vec4(mix(c0, c1, smoothstep(0.0, p_span * 0.7, length(v))), a);
}`,
});
