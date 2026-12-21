import { defineShape } from '../core/define.ts';

/** A milky puddle of wet glue whose cloudy body drains clear from the middle out, leaving a glassy rim. */
export const glueFilm = defineShape({
  name: 'glue-film',
  about: 'A lobed puddle of wet glue: milky and opaque while wet, drying glassy clear, with a wet sheen that slides across it.',
  params: { mode: 0, clear: 0, lobes: 2.4, grain: 0, gloss: 1, sweep: -1.2, edge: 0.80, cloud: 1, flat: 0 },
  glsl: `float glueContour(vec2 q, float grain, float lobes) {
  vec2 seed = vec2(grain, PLAY * 4.0);
  float n1 = vnoise(q * 2.2 + seed);
  float n2 = vnoise(q * 4.8 - seed);
  float ripple = (n1 - 0.5) * 0.16 + (n2 - 0.5) * 0.07;
  return length(q) + ripple * (0.45 + 0.30 * lobes);
}

vec4 shape(vec2 uv) {
  vec2 q = uv;
  vec2 seed = vec2(p_grain, PLAY * 4.0);
  float contour = glueContour(q, p_grain, p_lobes);
  float edge = contour - p_edge;
  float cover = fillw(edge, 0.9);
  if (cover < 0.004) return vec4(0.0);
  float cloud = fbm(q * 2.4 + seed);
  float dryT = clamp(p_clear, 0.0, 1.0);
  if (p_mode < 0.5) {
    float swirl = 0.5 + 0.5 * sin(q.x * 4.6 - q.y * 3.1 + cloud * 5.2 + p_grain);
    // Thick middle clears first; the raised meniscus keeps its milk last.
    float localClear = clamp(dryT * 1.45 - 0.10 - (contour / p_edge) * 0.40 - (cloud - 0.5) * 0.30, 0.0, 1.0);
    float milk = 1.0 - smoothstep(0.08, 0.72, localClear);
    vec3 wet = mix(c1, c0, 0.24 + 0.54 * cloud);
    wet = mix(wet, c2, clamp((0.24 + 0.46 * swirl) * smoothstep(0.26, 0.78, cloud) * p_cloud, 0.0, 1.0));
    vec3 glassy = mix(c1, c0, 0.16 + 0.20 * cloud) * 0.88;
    if (p_flat > 0.5) glassy = mix(c0, c2, clamp(0.42 + 0.30 * cloud, 0.0, 1.0)) * 0.92;
    vec3 rgb = mix(glassy, wet, milk);
    float rim = smoothstep(-0.17, -0.02, edge);
    rgb = mix(rgb, mix(c0, c2, 0.5), rim * (0.34 + 0.36 * milk));
    float lip = stroke(edge + 0.05, max(0.028, PIXEL * 1.1));
    rgb = mix(rgb, c2, clamp(lip * (0.30 + 0.34 * (1.0 - milk)), 0.0, 1.0));
    float alpha = cover;
    if (p_flat < 0.5) {
      float bodyA = mix(0.05, 1.0, milk);
      float rimA = max(rim * 0.60, lip * 0.90);
      alpha = cover * clamp(max(bodyA, rimA), 0.0, 1.0);
    }
    return vec4(inked(rgb, edge), alpha);
  }
  // mode 1: the wet sheen — glossy reflection bands and cloudy glints that narrow away as the glue clears.
  float wetness = 1.0 - smoothstep(0.45, 0.98, dryT);
  if (wetness <= 0.002) return vec4(0.0);
  float bw = p_gloss;
  float wScale = smoothstep(0.0, 0.45, wetness);
  float wr = (vnoise(q * 2.9 + seed + vec2(p_sweep * 0.7, 0.0)) - 0.5) * 0.20;
  float ray = q.x * 0.74 + q.y * 0.46 + wr - p_sweep;
  float w1 = 0.10 * bw * wScale;
  if (w1 < 0.004) return vec4(0.0);
  float band = min(abs(ray) - w1, abs(ray - w1 * 1.65) - w1 * 0.24);
  float gleam = fillw(band, 0.10);
  float glint = fillw(-(cloud - 0.72) * 4.0 + (1.0 - wScale) * 1.1, 0.14);
  float mask = clamp(max(gleam, glint), 0.0, 1.0) * cover;
  if (mask < 0.004) return vec4(0.0);
  float hot = 1.0 - smoothstep(0.0, max(w1, 0.001), abs(ray));
  vec3 shine = mix(c1, c0, clamp(0.22 + 0.66 * hot, 0.0, 1.0));
  shine = mix(shine, c2, clamp(0.55 * smoothstep(0.60, 0.92, cloud) + 0.28 * smoothstep(0.45, 0.95, hot), 0.0, 1.0));
  return vec4(shine, mask);
}`,
});

/** A thick glossy bead of wet glue with a curved highlight that turns glassy as the patch clears. */
export const glueBead = defineShape({
  name: 'glue-bead',
  about: 'A thick glossy lens of wet glue with a curved pin highlight and a bright meniscus rim.',
  params: { clear: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float d = length(uv) - 0.80;
  float cover = fillw(d, 0.9);
  if (cover < 0.004) return vec4(0.0);
  float dryT = clamp(p_clear, 0.0, 1.0);
  float rr = length(uv);
  vec3 body = mix(c1, c0, 0.32 + 0.30 * uv.y + 0.28 * (1.0 - rr));
  body = mix(body, c2, 0.45 * smoothstep(0.30, 0.95, rr));
  body = mix(body, mix(c1, c2, 0.30) * 0.82, smoothstep(0.35, 0.95, dryT) * 0.60);
  float arc = fillw(length(uv + vec2(0.05, 0.06)) - 0.54, 0.15) * smoothstep(-0.02, 0.55, -uv.y);
  float dotLight = fillw(length(uv - vec2(-0.24, 0.26)) - 0.19, 0.2);
  float hot = clamp(0.55 * arc + 0.78 * dotLight, 0.0, 1.0);
  vec3 rgb = mix(body, c2, hot);
  float lip = stroke(d + 0.045, max(0.03, PIXEL * 1.1));
  rgb = mix(rgb, c0, lip * 0.40);
  return vec4(inked(rgb, d), cover);
}`,
});
