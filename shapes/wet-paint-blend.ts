import { defineShape } from '../core/define.ts';

/** Both passes sample the same moving shore so the reflected streaks stay inside the paint. */
export const paintBlend = defineShape({
  name: 'wet-paint-blend',
  about: 'Two spreading dabs join at a soft neck, fold into ribbons and level into one glossy pool.',
  params: { spread: 0, stir: 0, settle: 0, swirl: 1, seed: 0, ripple: 1, gloss: 1, shine: 0, palette: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float a = p_spread;
  float b = p_stir;
  vec2 q = uv;
  q.y += 0.09*q.x;
  vec2 grain = vec2(p_seed, 1.7);
  vec2 ripple = vec2(vnoise(q*5.0 + grain), vnoise(q*5.0 - grain));
  q += p_ripple * (ripple-0.5) * (0.095 + 0.04*a);
  float shift = 0.52 - 0.21*a - 0.19*b;
  float rad = 0.16 + 0.29*a + 0.15*b;
  vec2 left = (q+vec2(shift, -0.048)) * vec2(1.0, 0.82);
  vec2 right = (q-vec2(shift, -0.048)) * vec2(1.0, 0.87);
  float dl = length(left)-rad;
  float dr = length(right)-rad*0.96;
  float neck = 0.065 + 0.23*a;
  float h = max(neck-abs(dl-dr), 0.0)/neck;
  float d = min(dl, dr) - neck*0.25*h*h;
  vec2 slope = mix(left, right, smoothstep(-neck, neck, dl-dr));
  slope = mix(slope, q, b);
  float key = dot(slope, vec2(-0.52, 0.85)) / max(0.065, length(slope));
  float wet = 1.0-smoothstep(0.0, 0.085, -d);

  // Advect the dividing line more strongly at the centre than along the pinned rim.
  float flow = b*p_swirl*exp(-4.9*dot(q,q));
  float x = q.x*cos(flow) - q.y*sin(flow);
  float waves = sin(31.0*x + 3.5*q.y + p_seed) + 0.38*sin(63.0*x - 4.0*q.y);
  float fold = x + 0.05*b*waves + 0.035*(ripple.x-0.5);
  float t = smoothstep(-0.016-b*0.13, 0.016+b*0.13, fold);
  float mixed = smoothstep(0.0, 0.16, b) * (1.0-smoothstep(0.02, 0.08+0.55*b, abs(fold)));
  mixed = mix(mixed, 1.0, p_settle);
  vec3 target = mix(mix(c0, c1, 0.49), c2, p_palette);
  vec3 pigment = mix(mix(c0,c1,t), target, mixed);
  float vein = b*(1.0-p_settle)*(1.0-smoothstep(0.0, 0.34, abs(x)));
  float relief = 0.95 + 0.09*dot(slope,vec2(-0.52,0.85)) + wet*(0.23*key-0.19) + 0.075*vein*waves;
  if (p_shine > 0.5) {
    float stripe = abs(d+0.079) - 0.029*p_gloss;
    float edge = fillw(stripe, 0.055)*smoothstep(0.58, 0.91, key+0.22*waves);
    float streak = abs(x-0.085) - max(0.019*p_gloss, 0.78*PIXEL);
    float trace = fillw(streak, 0.045)*vein*smoothstep(0.04, 0.15, -d);
    float glint = fillw(abs(d+0.055)-0.015*p_gloss, 0.04) * smoothstep(0.88, 0.99, -key);
    float shine = max(glint, max(edge, trace));
    if (EDGE < 0.2) { shine = step(0.42, shine); }
    float reflected = (0.38 + 0.32*key)*max(max(pigment.r, pigment.g), pigment.b);
    return vec4(pigment + vec3(reflected), shine*fillw(d+0.01,0.1));
  }
  return vec4(inked(pigment*relief, d*1.8), fillw(d, 0.24));
}`,
});
