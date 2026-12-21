import { defineShape } from '../core/define.ts';

// A stone keeps the same centre and facets for the whole play. The two closest
// jittered sites give a chipped edge without a repeating tile silhouette.
export const gravelBed = defineShape({
  name: 'gravel-bed',
  about: 'Broken pebbles whose upper facets catch a passing band of light.',
  params: { grain: 8, seed: 0, front: 0.5, width: 1, band: 0.2, shine: 1 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 grid = uv * p_grain + p_seed;
    vec2 cell = floor(grid);
    vec2 local = fract(grid);
    vec2 facet = vec2(0.0);
    float best = 5.0;
    float nextBest = 5.0;
    float tint = 0.0;
    for (int j = -1; j <= 1; j++) {
      for (int i = -1; i <= 1; i++) {
        vec2 offset = vec2(float(i), float(j));
        float a = hash21(cell + offset);
        float b = hash21(cell + offset + vec2(5.2, 9.7));
        vec2 v = local - offset - (vec2(a,b) * 0.82 + 0.09);
        float d = dot(v, v);
        if (d < best) {
          nextBest = best;
          best = d;
          facet = v;
          tint = fract(a * 13.7 + b * 3.3);
        } else {
          nextBest = min(nextBest, d);
        }
      }
    }
    float reach = length(uv - facet / p_grain);
    float scatter = 1.0 - smoothstep(0.69, 0.96, reach + 0.13 * tint);
    float r = (0.39 + 0.29 * tint) * scatter * p_width;
    float edge = max(sqrt(best) - r, 0.038 + 0.16 * (1.0 - p_width) - (sqrt(nextBest) - sqrt(best)) * 0.5);
    float face = dot(facet, vec2(-0.65, 0.84)) + 0.12 * tint;
    float plane = smoothstep(-0.08, -0.055, face) + smoothstep(0.18, 0.21, face);
    vec3 stone = mix(c0, c1, tint);
    float grey = (stone.r + stone.g + stone.b) / 3.0;
    stone = mix(stone, vec3(grey), 0.72);
    stone *= (0.16 + 0.30 * plane + 0.19 * tint);
    stone *= 0.65 + 0.35 * smoothstep(0.0, 0.075, -edge);
    float wet = 1.0 - smoothstep(0.03, p_band, abs(reach - p_front));
    stone = mix(stone, c2, min(0.86, wet * p_shine * (0.12 + 0.37 * plane)));
    float cover = fillw(edge / p_grain, 0.08) * step(0.01, r);
    return vec4(inked(stone, edge * 0.45), cover);
  }`,
});

export const gravelPrism = defineShape({
  name: 'gravel-prism',
  about: 'A spectral wavefront with a broken reflection in its wake.',
  params: { front: 0.5, width: 0.2, seed: 0, grain: 8, prism: 1, roughness: 0.02, echo: 0 },
  glsl: `vec4 shape(vec2 uv) {
    float chip = vnoise(uv * p_grain * 1.8 + p_seed);
    float swell = vnoise(uv * 4.0 + p_seed);
    float dist = length(uv) + (chip + swell - 1.0) * p_roughness;
    float delta = p_front - dist;
    float t = clamp(delta / max(p_width, 0.001), 0.0, 1.0);
    float d = abs(delta - 0.5 * p_width) - 0.5 * p_width;
    vec3 paint = mix(mix(c0, c1, smoothstep(0.0, 0.5, t)), c2, smoothstep(0.5, 1.0, t));
    // Rotate the incident hue about the neutral axis. Explicit game palettes
    // instead map directly to the outer, middle and inner wavelengths.
    vec3 axis = normalize(vec3(1.0));
    float angle = 5.65 * t + 0.55 * swell;
    vec3 neutral = axis * dot(axis, c0);
    vec3 spectrum = neutral + (c0 - neutral) * cos(angle) + cross(axis, c0) * sin(angle);
    vec3 col = mix(paint, max(spectrum, vec3(0.0)), p_prism);
    float seam = 1.0 - smoothstep(0.0, 0.09, abs(t - 0.12));
    col = mix(col, c2, 0.62 * seam);
    float fleck = mix(0.68, 1.0, chip) * (1.0 - 0.23 * sin(t * 19.0));
    float cuts = mix(1.0, smoothstep(0.34, 0.52, chip), p_echo);
    // The thinnest film recedes into pockets between stones, rather than
    // leaving a dotted one-pixel circumference on stepped displays.
    float retreat = (1.0 - smoothstep(0.0, 0.065, p_width)) * (1.0 - p_echo * 0.55);
    cuts *= smoothstep(retreat - 0.09, retreat + 0.03, swell);
    float body = fillw(d, 0.11);
    float haze = halo(max(0.0, d), 0.28 * p_width + 0.001) * 0.32 * EDGE;
    return vec4(col * fleck, max(body, haze) * cuts);
  }`,
});
