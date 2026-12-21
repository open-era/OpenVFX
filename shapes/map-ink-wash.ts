import { defineShape } from '../core/define.ts';

// The ink and the rinse share the same wet edge, even when drawn without the paper.
const chart = `
float deckle(vec2 q) {
  vec2 b = abs(q) - vec2(0.88, 0.59);
  float n = vnoise(q * 29.0 + PLAY * 8.0);
  return max(max(b.x, b.y), b.x + b.y + 0.055) + 0.035 * (n - 0.5)
    + 0.012 * sin(q.x * 14.0 + q.y * 8.0);
}
`;
const rinse = chart + `
float wetEdge(vec2 q) {
  float x = q.x + p_seed;
  float scallop = sin(6.0*x + p_front*2.0) * 0.065 + 0.04*sin(14.0*x - p_front*3.0);
  float fingers = vnoise(vec2(x*p_streams*0.64, p_front*1.7));
  return q.y - p_front + p_ripple * (scallop + 0.135 * (fingers-0.5));
}
`;
const waterParams = { seed: 0, front: 0, ripple: 1, streams: 12, bleed: 0.25 };

export const chartPaper = defineShape({
  name: 'chart-paper', about: 'Deckled chart with a thin ruled margin, fold shadows and a fibrous edge.',
  params: { fold: 0.12, underside: 0 },
  glsl: chart + `
vec4 shape(vec2 uv) {
  float d = deckle(uv);
  if (p_underside > 0.0) return vec4(mix(c1, c2, 0.34 + 0.5*p_underside), fillw(d,0.10));
  float fibre = vnoise(uv * vec2(65.0, 103.0) + PLAY * 5.0);
  float patina = vnoise(uv * 4.8 + PLAY * 3.0);
  float edge = 1.0 - smoothstep(0.0, 0.15, -d);
  float f = fract(uv.x * 1.7 + 0.5);
  float fold = abs(f - 0.5) * 2.0;
  vec3 paper = mix(c0, c1, 0.23 + 0.17 * patina + 0.23 * edge);
  float shade = 0.12 + 0.27 * fold + 0.16 * edge + p_fold * 0.55 * exp(-40.0*f);
  paper = mix(paper, c2, shade) * (0.94 + 0.06 * fibre - p_fold * fold);
  float border = max(abs(uv.x) - 0.81, abs(uv.y) - 0.52);
  float rule = fillw(abs(border) - 0.005, 0.017);
  paper = mix(paper, c2 * 0.52, max(0.55 * rule, 0.72 * smoothstep(-0.034,-0.018,d)));
  return vec4(inked(paper, d * 2.3), fillw(d,0.10));
}`,
});

export const chartInk = defineShape({
  name: 'chart-ink', about: 'Island contours, compass rose and a dotted course pulled into rivulets as the chart gets wet.',
  params: { ...waterParams, nib: 0.016 },
  glsl: rinse + `
float island(vec2 v, vec2 radii) {
  return (length(v / radii) - 1.0) * min(radii.x, radii.y);
}
vec4 shape(vec2 uv) {
  float wet = wetEdge(uv);
  float grain = vnoise(vec2(uv.x * p_streams * 2.8 + p_seed, uv.y * 4.0 + p_front));
  float run = smoothstep(-0.13, 0.07, wet);
  float drag = run * p_bleed * (0.13 + 0.87 * grain);
  vec2 q = uv + vec2(0.11 * drag * sin(uv.y * 19.0 + p_seed), drag);
  float w = max(p_nib, 0.52 * PIXEL) * (1.0 + 1.9 * run * grain);
  vec2 coast = q + vec2(0.045*sin(17.0*q.y + p_seed), 0.042*sin(14.0*q.x));
  float land = min(island(coast - vec2(-0.48,-0.18),vec2(0.295,0.225)),
                   island(coast - vec2(-0.22,-0.31),vec2(0.155,0.11)));
  land = min(land, island(coast - vec2(0.47,0.22),vec2(0.27,0.205)));
  land = min(land, island(coast - vec2(0.34,-0.24),vec2(0.095,0.075)));
  land += 0.085 * (vnoise(q*25.0 + PLAY*4.0)-0.5);
  float shore = min(abs(land) - w*1.03, abs(land-0.05) - w*0.4);
  float hatch = max(land+0.025, abs(fract((q.x-q.y)*17.0)-0.5)*0.042 - w*0.29);
  float ink = min(shore, hatch);
  vec2 compass = abs(q - vec2(-0.565,0.29));
  float r = length(compass);
  float star = min(compass.x,compass.y) + max(compass.x,compass.y)*0.24 - 0.043;
  ink = min(ink, min(star,abs(r-0.117)-w*0.65));
  float course = q.y - (0.41*q.x + 0.125*sin(7.0*q.x + 1.15));
  float dash = max(abs(course)*0.75 - w*1.15, abs(fract((q.x+0.6)*9.0)-0.5)*0.111 - 0.032);
  dash = max(dash, abs(q.x+0.05)-0.51);
  vec2 goal = abs(q - vec2(0.535,0.119));
  float crossMark = max(abs(goal.x-goal.y)*0.707 - 1.6*w, max(goal.x,goal.y)-0.097);
  float route = min(min(crossMark,dash),length(q-vec2(-0.60,-0.258))-w*2.8);
  float mask = max(deckle(uv)+0.023, wet - p_bleed * (0.22+0.72*grain));
  float pen = fillw(ink,0.033);
  vec3 pigment = mix(c2*0.74, c0*0.3, 0.35+0.65*pen);
  pigment = mix(pigment, c0*0.22, fillw(route-0.013,0.024));
  pigment = mix(pigment, c1, fillw(route,0.022));
  pigment = mix(pigment, c2*0.6, run*0.67);
  return vec4(pigment, fillw(max(min(min(ink,land),route-0.013),mask),0.033));
}`,
});

export const chartWater = defineShape({
  name: 'chart-water', about: 'Scalloped advancing wash with streaks of lifted pigment and a broken specular lip.',
  params: { ...waterParams, crest: 0 },
  glsl: rinse + `
vec4 shape(vec2 uv) {
  float wet = wetEdge(uv);
  float thread = vnoise(vec2((uv.x+p_seed)*p_streams*1.65, uv.y*3.0+p_front));
  float depth = wet / p_bleed;
  float band = max(-wet, wet - p_bleed * (0.78*thread + 0.24));
  float gleam = max(abs(wet-0.024)-0.017, (0.28-thread)*0.1);
  vec3 water = mix(c0, c1*0.46, smoothstep(0.24,0.91,thread));
  water = mix(water, c2, p_crest * p_crest * fillw(gleam,0.024));
  float ridge = abs(wet-0.024) - (0.017 + (1.0-p_crest)*p_bleed*0.22);
  float edge = max(deckle(uv),p_crest > 0.0 ? max(band,ridge) : band);
  float wash = EDGE > 0.2 ? 1.0 - 0.85*smoothstep(0.0,1.15,depth) : 1.0;
  return vec4(water, fillw(edge,0.045)*wash);
}`,
});
