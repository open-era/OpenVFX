import { defineShape } from '../core/define.ts';

// The same split envelope is sampled by the drifting rolls in the effect.
export const shrubStream = defineShape({
  name: 'shrub-stream',
  about: 'A cross section of low, curling smoke diverted around a patch of brush.',
  params: { phase: 1, front: 1, tail: -1, bend: 0.34, breadth: 0.14, drift: 0, side: 1, curl: 1 },
  glsl: `vec4 shape(vec2 uv) {
    float x = uv.x;
    float lane = x + 0.045 * p_side;
    float fork = 1.0 - smoothstep(0.025, lane < 0.0 ? 0.60 : 0.72, abs(lane));
    float y = uv.y * 0.67 * p_side - p_bend * fork;
    float run = x - p_drift * (1.0 + 0.045 * p_side);
    vec2 q = vec2(run * 5.3, y * 8.0) + p_phase;
    float roll = vnoise(q + vec2(0.0, p_drift));
    q += p_curl * vec2(0.55 * sin(q.y + 3.2 * roll), 1.4 * roll - 0.7);
    float cloud = fbm(q * 1.6);
    float flute = sin(21.0 * run + 3.4 * cloud + p_phase);
    float w = p_breadth * (1.0 - 0.22 * fork) * (0.72 + 0.58 * roll + 0.13 * flute);
    float axis = y + p_curl * (0.07 * (cloud - 0.5) + 0.018 * flute);
    float cap = max(max(x - p_front, p_tail - x), abs(x) - 0.77);
    float d = length(vec2(max(0.0, cap), axis)) - w + p_curl * 0.074 * (0.52 - cloud);
    float depth = clamp(-d / max(w, 0.001) + cloud - 0.4, 0.0, 1.0);
    float light = depth * 0.66 + 0.29 * cloud + 0.16 * axis / max(0.05, w);
    float soft = step(0.2, EDGE);
    float mid = mix(step(0.35, light), smoothstep(0.08, 0.65, light), soft);
    float crest = mix(step(0.78, light), smoothstep(0.5, 1.0, light), soft);
    vec3 tint = mix(mix(c2, c1, mid), c0, crest);
    float a = fillw(d, 0.12) * mix(1.0, 0.28 + 0.65 * depth, soft);
    return vec4(inked(tint, d * 3.0), a);
  }`,
});

export const brushLeaves = defineShape({
  name: 'shrub-wake-leaves',
  about: 'A low shrub with overlapping oval leaves and a midrib on each blade.',
  params: { phase: 0, lean: 0 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 v = uv - vec2(p_lean * (uv.y + 0.45), -0.43);
    float dist = 2.0;
    vec3 tint = c2;
    for (int i = 0; i < 7; i++) {
      float k = float(i);
      float h = hash21(vec2(k, p_phase));
      float angle = (k - 3.0) * 0.49 + 0.19 * (h - 0.5);
      vec2 dir = vec2(sin(angle), cos(angle));
      float len = 0.62 + 0.36 * h + 0.24 * dir.y;
      float t = dot(v, dir) / len;
      float b = dot(v, vec2(dir.y, -dir.x)) + 0.08 * sin(t * 3.14);
      float edge = length(vec2(b, (t - 0.5) * 0.52)) - 0.215 - 0.04 * h;
      dist = min(dist, edge);
      if (edge < 0.0) {
        vec3 face = mix(c2, c1, 0.14 + 0.29 * h + 0.33 * step(0.0, b));
        float rib = (1.0 - smoothstep(0.009, 0.032, abs(b))) * (1.0 - smoothstep(0.56, 0.86, t));
        tint = mix(face, c0, 0.26 * smoothstep(0.52, 0.91, t) + 0.39 * rib);
      }
    }
    return vec4(inked(tint, dist * 1.6), fillw(dist, 0.09));
  }`,
});

export const shrubEddy = defineShape({
  name: 'shrub-wake-eddy',
  about: 'A broken rolling lip of smoke peeling off the main bank.',
  params: { phase: 0, turn: 0 },
  glsl: `vec4 shape(vec2 uv) {
    float r = length(uv);
    float a = p_turn + 4.4 * r;
    vec2 v = vec2(uv.x * cos(a) - uv.y * sin(a), uv.y * cos(a) + uv.x * sin(a));
    float n = vnoise(v * 2.5 + p_phase);
    float d = min(r - 0.46, length(v - vec2(0.31, 0.0)) - 0.43) + 0.26 * (n - 0.5);
    float rim = smoothstep(-0.32, -0.09, d) * smoothstep(0.0, 0.55, v.x);
    vec3 tint = mix(mix(c2, c1, 0.44 + n * 0.55), c0, rim * 0.6);
    float aOut = fillw(d, 0.52) * mix(1.0, 0.43 + 0.21 * rim, step(0.2, EDGE));
    return vec4(inked(tint, d * 1.8), aOut);
  }`,
});
