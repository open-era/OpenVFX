import { defineShape } from '../core/define.ts';

// Both passes address the same key in the same local coordinates. The raised
// rank omits the two semitone gaps after E and B in each octave.
export const bellKeys = defineShape({
  name: 'marching-bell-keys',
  about: 'Pinned, bevelled glockenspiel keys or the narrow moving reflection on their faces.',
  params: { count: 8, length: 0.66, taper: 0.35, tilt: 0.1, rank: 0, shine: 0, sweep: 0, band: 0.15, grain: 0 },
  glsl: `vec4 shape(vec2 uv) {
    float pitch = 1.66 / p_count;
    float slotX = (uv.x + 0.83) / pitch - 0.5 * p_rank;
    float i = floor(slotX);
    float note = mod(i, 7.0);
    float exists = step(0.0, i) * (1.0 - step(p_count - p_rank, i));
    exists *= 1.0 - p_rank * (1.0 - step(0.5, min(abs(note - 2.0), abs(note - 6.0))));
    float fraction = (i + 0.5 * p_rank) / (p_count - 1.0);
    float h = 0.5 * p_length * (1.0 - p_taper * fraction) * (1.0 - 0.22 * p_rank);
    float w = pitch * (0.44 - 0.04 * p_rank);
    float x = (fract(slotX) - 0.5) * pitch;
    float y = (uv.y - p_tilt * uv.x + 0.065) * (2.0 * p_rank - 1.0) - h - 0.018;
    vec2 q = abs(vec2(x, y)) - vec2(w, h);
    float d = max(max(q.x, q.y), (q.x + q.y + 0.014) * 0.707);
    float face = exists * fillw(d, 0.065);
    float pin = length(vec2(x, abs(y) - 0.63 * h));
    float roll = 0.5 + 0.5 * sin(11.0 * fraction + p_grain + 2.0 * p_rank);
    float line = uv.x - 0.33 * uv.y - p_sweep + 0.025 * roll;
    if (p_shine > 0.5) {
      float stripe = abs(line) / p_band;
      float hot = 1.0 - smoothstep(0.05, 0.49, stripe);
      float tail = 1.0 - smoothstep(0.02, 0.12, abs(stripe - 0.78));
      float a = max(1.0 - smoothstep(0.22, 0.65, stripe), tail);
      if (EDGE < 0.2) a = step(0.5, a);
      return vec4(mix(c1, c0, hot), face * a * smoothstep(0.013, 0.022, pin));
    }
    float facet = y / max(h, 0.01) + 0.26 * x / w + 0.13 * roll;
    float brushed = 0.17 + 0.33 * smoothstep(-0.5, 0.52, facet) + 0.24 * step(0.32, facet);
    vec3 metal = mix(c0, c2, brushed);
    metal = mix(metal, c1, 0.56 * (1.0 - smoothstep(0.06, 0.21, abs(facet + 0.2))));
    metal = mix(metal, c1 * 0.54, smoothstep(-0.018, -0.01, max(x - w, y - h)));
    metal = mix(metal, c2, 1.0 - smoothstep(-0.013, -0.006, min(x + w, y + h) - 0.022));
    metal = mix(metal, c1 * 0.23, fillw(pin - max(0.012, w * 0.19), 0.04));
    return vec4(inked(metal, d * 5.0), face);
  }`,
});

export const bellRails = defineShape({
  name: 'marching-bell-rails',
  about: 'Two tapered supports beneath the rows of mounting pins, joined at the ends.',
  params: { length: 0.66, taper: 0.36, tilt: 0.09 },
  glsl: `vec4 shape(vec2 uv) {
    float y = uv.y - p_tilt * uv.x + 0.065;
    float h = p_length * (1.0 - p_taper * (uv.x / 1.66 + 0.5));
    float centre = -0.021 * h;
    float halfGap = 0.018 + 0.166 * h;
    vec2 q = abs(vec2(uv.x, y - centre)) - vec2(0.86, halfGap);
    float d = abs(max(q.x, q.y)) - 0.028;
    vec3 rail = mix(0.43 * c0, c1, 0.62 * smoothstep(0.003, 0.024, max(q.x, q.y)));
    return vec4(inked(rail, d * 5.0), fillw(d, 0.075));
  }`,
});

export const bellStar = defineShape({
  name: 'marching-bell-star',
  about: 'A polished key catches a four-point reflection with a short cross ray.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
    vec2 a = abs(uv) * vec2(1.24, 1.0);
    float d = a.x + a.y + 5.8 * a.x * a.y - 0.88;
    float mist = EDGE * 0.68 * halo(length(uv), 0.6);
    vec3 ray = mix(c1, c0, smoothstep(0.06, 0.29, length(uv)));
    return vec4(mix(ray, c2 * 0.46, smoothstep(-0.12, 0.06, d)), max(fillw(d - 0.09, 0.3), mist));
  }`,
});
