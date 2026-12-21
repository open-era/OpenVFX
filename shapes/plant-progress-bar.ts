import { defineShape } from '../core/define.ts';

/** The long axis is measured in cap radii so the ends stay round at any length. */
export const gardenRail = defineShape({
  name: 'garden-rail',
  about: 'A rimmed seed bed or its inset growing strip, with a bead of light at the tip.',
  params: { span: 8, progress: 1, steps: 5, inset: 0 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 q = uv * vec2(p_span + 1.65, 1.65);
    float endX = p_span * (2.0 * p_progress - 1.0);
    float r = length(vec2(q.x - clamp(q.x, -p_span, endX), q.y));
    float d = r - 0.91;
    vec3 paint = mix(c0 * 0.38, c0 * 0.72, 0.5 - q.y * 0.5);
    float tick = abs(fract((q.x / p_span + 1.0) * 0.5 * p_steps) - 0.5);
    float notch = (1.0 - smoothstep(0.016, 0.034, tick)) * smoothstep(0.33, 0.42, -q.y);
    paint = mix(paint, c1, smoothstep(0.69, 0.74, r));
    paint = mix(paint, c2, notch * 0.85);
    if (p_inset > 0.5) {
      d = r - 0.61;
      paint = mix(c1, c0, smoothstep(-0.6, 0.16, q.y));
      float shine = 1.0 - smoothstep(0.04, 0.14, abs(q.y - 0.32));
      paint = mix(paint, c2, 0.46 * shine);
      paint = mix(paint, c2, 0.85 * (1.0 - smoothstep(0.18, 1.1, abs(q.x - endX))));
    }
    return vec4(inked(paint, d), fillw(d, 0.45));
  }`,
});

export const seedlingPair = defineShape({
  name: 'seedling-pair',
  about: 'Two pointed leaves with folded faces, curved midribs and a shared bending stem.',
  params: { lean: 0, spread: 0.7, flip: 1 },
  glsl: `vec4 shape(vec2 uv) {
    float h = uv.y * 1.28 + 0.94;
    float x = uv.x * 1.28 * p_flip - p_lean * h * (1.1 - h);
    float stem = length(vec2(x, h - clamp(h, 0.0, 0.67))) - 0.104;
    float side = step(0.0, x);
    vec2 tip = mix(vec2(p_spread * 1.06, 0.67), vec2(p_spread * 0.88, 1.17), side);
    vec2 v = vec2(abs(x), h - mix(0.37, 0.5, side));
    float t = dot(v, tip) / dot(tip, tip);
    float arc = t * (1.0 - t);
    float across = dot(v, vec2(-tip.y, tip.x)) / length(tip) - 0.42 * arc;
    float blade = abs(across) - (1.64 - 0.49 * t) * arc;
    float d = min(stem, max(blade, max(-t, t - 1.0)));
    vec3 face = mix(c1 * 0.57, c0, smoothstep(-0.04, 0.02, across));
    float vein = (1.0 - smoothstep(0.012, 0.038, abs(across))) * (1.0 - smoothstep(0.42, 0.87, t));
    face = mix(face, c2, 0.7 * vein);
    if (stem < blade) face = mix(c1, c0, smoothstep(-0.06, 0.05, x));
    return vec4(inked(face, d), fillw(d, 0.27));
  }`,
});

export const harvestFlower = defineShape({
  name: 'harvest-flower',
  about: 'A round pollen button with five petals opening around it.',
  params: { open: 1 },
  glsl: `vec4 shape(vec2 uv) {
    float r = length(uv) * 1.25;
    float a = atan(uv.y, uv.x + 0.00001);
    float fold = mod(a + 0.628319, 1.256637) - 0.628319;
    vec2 petal = vec2(cos(fold), sin(fold)) * r;
    float d = length((petal - vec2(0.54 * p_open, 0.0)) * vec2(0.83, 1.0)) - 0.31 * p_open;
    vec3 paint = mix(c0, c1, smoothstep(0.29, 0.86, r));
    float heart = r - 0.35;
    paint = mix(paint, c2, 1.0 - smoothstep(-0.03, 0.02, heart));
    return vec4(inked(paint, min(d, heart)), fillw(min(d, heart), 0.4));
  }`,
});
