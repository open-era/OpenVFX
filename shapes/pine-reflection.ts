import { defineShape } from '../core/define.ts';

export const pineMirror = defineShape({
  name: 'pine-mirror',
  about: 'Tiered conifers sampled upright or through the moving slopes of a lake surface.',
  params: { trees: 5, height: 0.84, spread: 0.86, depth: 0.94, seed: 0, waves: 5, glints: 1, bend: 0.23, phase: 0, plate: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float z = -uv.y;
  float reach = p_height * p_depth;
  float v = z / reach;
  float stride = 1.76 / p_trees;
  float breeze = 1.4 * sin(4.7*x + v*3.0 + p_seed*6.28 - p_phase) + 0.8*sin(8.0*x - v*5.0 + p_phase);
  float wave = 6.283185 * p_waves * v - p_phase + breeze*0.45;
  float curl = sin(wave) + 0.32*sin(2.0*wave + 4.0*x + p_phase);
  float crest = cos(wave);
  float edge = abs(x) - (0.934 - 0.21*v*v + 0.023*curl + 0.016*sin(51.0*v + breeze + 2.0*x));
  float lake = max(max(-z, z - min(0.98, reach*(1.025-0.24*x*x)) + 0.008*breeze), edge);
  if (p_plate < 0.5) {
    vec3 water = mix(c0, c1, clamp(v*0.74 + 0.13*curl, 0.0, 1.0));
    water = mix(water, c2, 0.19 + 0.17*crest);
    return vec4(inked(water, lake*4.0), fillw(lake, 0.09));
  }
  if (p_plate > 2.5) {
    float shards = sin(14.0*x + 10.0*v + 0.6*breeze) + 0.6*sin(25.0*x - 17.0*v + p_phase);
    float thick = max(PIXEL*0.54, 0.014*p_glints);
    float glint = max(abs(fract(wave / 6.283185 + 0.5)-0.5)*reach/p_waves - thick, 0.048*(0.14-shards));
    float shore = max(abs(z) - max(0.013, PIXEL*0.55), abs(x) - 0.94);
    float d = min(shore, max(lake, glint));
    return vec4(mix(c0, c1, 0.16 + 0.13*shards), fillw(d, 0.027));
  }
  // Bend the sample point, not the pine: every fork has a counterpart above the shore.
  bool mirror = p_plate > 1.5;
  float sway = p_bend * smoothstep(0.0, 0.55, v) / (1.0 + 0.24*max(0.0, p_waves-3.8));
  float sampleX = mirror ? x - min(stride, 0.54*reach)*sway*curl : x;
  float y = mirror ? z/p_depth + sway*0.075*crest : uv.y;
  float index = clamp(floor(sampleX/stride + 0.5*p_trees), 0.0, p_trees-1.0);
  float seed = hash21(vec2(index + 1.0, p_seed * 13.0));
  float center = (index + 0.5 - 0.5*p_trees)*stride;
  float h = p_height*(0.65 + 0.21*seed + 0.14*cos(2.7*index+0.2))*(1.0-0.16*abs(center));
  float t = y/h;
  float axis = sampleX - center - (seed-0.5)*stride*0.08*t;
  float w = stride*0.5*p_spread;
  float trunk = max(abs(axis)-max(0.085*w, 0.011), max(-y, y-0.89*h));
  float tree = trunk;
  float tint = 0.0;
  for (int i=0; i<5; i++) {
    float tier = float(i);
    float foot = 0.14 + 0.145*tier;
    float width = w*(1.0-0.15*tier);
    float rise = (t-foot)/(0.295-0.004*tier);
    float tip = abs(axis)/width;
    float branch = max((tip+rise-1.0)*width, (0.06*(1.0-tip)-rise)*h*0.34);
    tree = min(tree, branch);
    if (branch < 0.0) tint = 0.16*tier + 0.18*rise;
  }
  float d = mirror ? max(tree, lake) : tree;
  vec3 needles = mix(c0, c1, tint*0.46 + 0.08*seed);
  if (axis < 0.0) needles = mix(needles,c2,0.19);
  if (mirror) needles = mix(needles, c1, 0.09 + 0.08*crest) * (0.39 + 0.12*crest + 0.09*v);
  return vec4(inked(needles, d*4.5), fillw(d, 0.06));
}`,
});
