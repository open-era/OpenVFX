// Shapes for a pan of beans roasted over coals: the pan, and the heap of beans lying in it.
import { defineShape } from '../core/define.ts';

/**
 * A shallow pan seen a little from above: an oval rim, a dark inside, a rounded body under it and a short handle on
 * the left. Everything is measured in the quad's half-size: the rim's oval is 0.72 wide and 0.2 high round the
 * centre, so beans laid on y = 0 sit inside it. c0 is the body, c1 the lit rim, c2 the inside (drawn darker).
 */
export const roastPan = defineShape({
  name: 'roast-pan',
  about: 'A shallow round pan with a lit rim, a dark inside and a handle to the left.',
  params: { width: 0.72, depth: 0.42, bloom: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float rimH = 0.2;
  float dRim = (length(uv / vec2(p_width, rimH)) - 1.0) * rimH;
  float dBowl = max((length(uv / vec2(p_width, p_depth)) - 1.0) * p_depth, uv.y + 0.01);
  // The handle: a short bar running out and slightly up from the left of the rim.
  vec2 a = vec2(-p_width + 0.03, -0.01);
  vec2 b = vec2(-0.93, 0.07);
  vec2 pa = uv - a;
  vec2 ba = b - a;
  float t = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  float dHandle = length(pa - ba * t) - mix(0.04, 0.03, t);
  float dBody = min(min(dRim, dBowl), dHandle);
  float inside = fillw(dRim + 0.03, 0.3);
  float lip = 1.0 - smoothstep(0.0, 0.05, abs(dRim + 0.012));
  // Light along the near side of the bowl, shade toward its bottom.
  float low = smoothstep(-0.02, -p_depth, uv.y);
  vec3 body = mix(c0, c2, low * 0.55);
  body = mix(body, c1, lip * 0.7);
  vec3 inner = c2 * 0.45;
  vec3 rgb = mix(body, inner, inside * (1.0 - lip * 0.6));
  float keep = 1.0 - smoothstep(0.82, 0.98, max(abs(uv.x), abs(uv.y)));
  float a0 = max(fillw(dBody, 0.3), EDGE * 0.4 * p_bloom * halo(max(dBody, 0.0), 0.06) * keep);
  return vec4(inked(rgb, dBody), a0);
}`,
});

/**
 * A heap of coffee beans: four staggered rows of ovals under a rounded mound, each turned a little and rocking as the
 * pan turns (`rate` rocks every layer period, a whole number so a loop closes). `stage` runs from 0 (green, c0)
 * through 1/2 (gold, c1) to 1 (brown, c2); `spread` lets each bean be a little ahead or behind the others.
 */
export const beanHeap = defineShape({
  name: 'bean-heap',
  about: 'A mound of beans that go from c0 (green) through c1 (gold) to c2 (brown) as stage runs 0 to 1.',
  params: { stage: 0, spread: 0.3, rate: 12, mound: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float best = 1e3;
  vec3 nearest = c0;
  vec3 front = c0;
  float inFront = 0.0;
  vec2 rr = vec2(0.084, 0.055);
  float cw = 0.15;
  for (int ri = 0; ri < 4; ri++) {
    float fr = float(3 - ri);
    float cy0 = -0.1 + 0.072 * fr;
    float off = 0.5 * mod(fr, 2.0);
    float k0 = floor(uv.x / cw - off);
    for (int n = 0; n < 3; n++) {
      float k = k0 + float(n) - 1.0;
      float h = hash21(vec2(k + 11.0, fr + 3.0));
      float cx = (k + off + 0.5) * cw;
      float reach = 0.64 * sqrt(max(0.0, 1.0 - pow(abs((cy0 + 0.06) / (0.3 * p_mound)), 2.0)));
      float live = step(abs(cx), reach) * step(0.0, 0.3 * p_mound - abs(cy0 + 0.06));
      float w = sin(6.2831853 * (U * p_rate + h * 3.0));
      vec2 c = vec2(cx + 0.008 * w, cy0 + 0.01 * (h - 0.5) + 0.006 * w);
      vec2 q = rot2((h - 0.5) * 1.3 + 0.3 * w) * (uv - c);
      vec2 s = q / rr;
      float db = (length(s) - 1.0) * rr.y;
      float st = clamp(p_stage + (h - 0.5) * p_spread * 2.0, 0.0, 1.0);
      vec3 col = st < 0.5 ? mix(c0, c1, st * 2.0) : mix(c1, c2, (st - 0.5) * 2.0);
      // A bean's seam, and a darker edge so lying beans stay apart.
      float seam = (1.0 - smoothstep(0.004, 0.012, abs(q.y))) * step(abs(q.x), rr.x * 0.72);
      col *= 1.0 - 0.3 * seam;
      col *= 0.7 + 0.3 * smoothstep(0.0, 0.016, -db);
      db = mix(1e3, db, live);
      if (db < best) { best = db; nearest = col; }
      if (db < 0.0) { front = col; inFront = 1.0; }
    }
  }
  vec3 rgb = inFront > 0.5 ? front : nearest;
  return vec4(rgb, fillw(best, 0.07));
}`,
});
