import { defineShape } from '../core/index.ts';

// A quad handles every third strand. Its nearest matching strand can be found without a loop.
export const rainPendant = defineShape({
  name: 'rain-pendant',
  about: 'A hanging thread of pear-shaped water lenses with travelling pin lights.',
  params: { group: 0, strands: 7, spread: 0.69, reach: 1.5, bend: 0, phase: 0, beads: 4, radius: 0.07, gleam: 0, layer: 0, weight: 1, mask: 15 },
  glsl: `vec4 shape(vec2 uv) {
    float down = 0.83 - uv.y;
    float stepX = 2.0 * p_spread / (p_strands - 1.0);
    float first = -p_spread + p_group * stepX;
    float last = floor((p_strands - 1.0 - p_group) / 3.0);
    // Estimate the unswung x before selecting a strand, so the tips follow the same strand as its cord.
    float guess = uv.x - p_bend * sin(p_phase - 1.95 * uv.x) * clamp(1.3 * down / p_reach, 0.0, 1.0);
    float lane = clamp(floor((guess - first) / (3.0 * stepX) + 0.5), 0.0, last);
    // A depth plane draws only the lanes whose bit is set, so one strand can stand apart from its neighbours.
    if (mod(floor(p_mask / pow(2.0, lane) + 0.001), 2.0) < 0.5) return vec4(0.0);
    float anchor = first + lane * 3.0 * stepX;
    float x = anchor / p_spread;
    float bias = 0.12 * hash21(vec2(lane + 1.0, p_group + PLAY));
    float reach = p_reach * (1.0 - 0.22 * abs(x) - bias);
    float beads = max(2.0, floor(p_beads * reach / p_reach + 0.5));
    float pitch = reach / beads;
    float t = clamp(down / reach, 0.0, 1.0);
    float bend = p_bend * sin(p_phase - 1.95 * anchor + bias * 0.35);
    float line = uv.x - anchor - bend * t * (1.38 - 0.38 * t);
    float sweep = p_gleam - 0.37 * x + bias;
    if (p_layer < 0.5) {
      float cord = max(abs(line), max(-down, down - reach));
      float ripple = 0.5 + 0.5 * cos(6.283185 * (sweep - t));
      return vec4(mix(c0, c1, ripple), stroke(cord, 0.015 * p_weight));
    }
    float n = clamp(floor(down / pitch + 0.5), 1.0, beads);
    float s = n / beads;
    float endBead = step(beads - 0.5, n);
    float r = min(p_radius, pitch * 0.27) * (0.78 + 0.22 * endBead + 0.12 * sin(4.7 * n + 9.0 * anchor));
    float wave = 0.5 + 0.5 * cos(6.283185 * (sweep - 0.81 * s));
    float shine = wave * wave * wave * wave;
    vec2 q = vec2(line, n * pitch - down) / r;
    if (p_layer > 1.5) {
      vec2 star = abs(q - vec2(-0.49, 0.34));
      float ray = length(star * vec2(1.0, 0.84)) + 2.8 * sqrt(star.x * star.y);
      float d = (ray - 1.68 * shine * sqrt(p_weight)) * r;
      float gleam = fillw(d, r) * smoothstep(0.03, 0.16, shine);
      if (EDGE > 0.2) gleam = max(gleam, 0.48 * shine * halo(length(star) * r, r * 1.75));
      return vec4(mix(c0, c1, shine), gleam);
    }
    // The lower arc is round; its upper tangents meet in a point on the thread.
    q.y += 0.35;
    float sphere = length(q);
    float dist = q.y < 0.5 * sphere ? sphere - 1.0 : 0.866025 * abs(q.x) + 0.5 * q.y - 1.0;
    float lens = smoothstep(-0.96, -0.06, dist);
    vec3 glass = mix(c1, c0, 0.22 + 0.68 * lens + 0.1 * shine);
    float arc = length(q - vec2(-0.16, 0.26));
    float pool = smoothstep(0.78, 1.02, arc) * (1.0 - smoothstep(-0.24, -0.04, dist));
    glass = mix(glass, c2, pool * 0.94);
    vec2 spot = (q - vec2(-0.33, 0.44 + 0.17 * shine)) * vec2(1.0, 0.62);
    glass = mix(glass, c2, 1.0 - smoothstep(0.11, 0.23, length(spot)));
    return vec4(inked(glass, dist * 0.42), fillw(dist * r, r));
  }`,
});
