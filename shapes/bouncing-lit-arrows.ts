import { defineShape } from '../core/define.ts';

// A chunky downward-pointing lit arrow with a round glow pool behind it: rim c0, band c1, hot core c2.
// `zoom` is the quad's half-size over the arrow's own size, so the quad can hold the pool and still fit the glyph.
export const litArrow = defineShape({
  name: 'bouncing-lit-arrow',
  about: 'A chunky downward arrow with a layered lit face, a hot core and a soft glow pool; animate shine on each landing.',
  params: { shine: 0.35, aura: 1, zoom: 1.15 },
  glsl: `vec4 shape(vec2 uv) {
  float ruv = length(uv);
  vec2 q = uv * p_zoom;
  float ax = abs(q.x);
  // Shaft: a straight bar down into the head.
  float shaft = max(ax - 0.36, abs(q.y - 0.36) - 0.50);
  // Head: a wide triangle whose tip points down at -0.90.
  float hw = 0.84 * clamp((q.y + 0.90) / 1.04, 0.0, 1.0);
  float head = max(max((ax - hw) * 0.778, q.y - 0.14), -0.90 - q.y);
  float d = min(shaft, head) - 0.025;
  float shine = clamp(p_shine, 0.0, 1.0);
  float body = fillw(d, 0.24);
  // Three lit layers of roughly equal share; the hot core swells as shine rises.
  vec3 paint = c0;
  paint = mix(paint, c1, fillw(d + 0.09 - 0.015 * shine, 0.20));
  paint = mix(paint, c2, fillw(d + 0.19 - 0.09 * shine, 0.18));
  // A bright glint runs down the middle of the arrow and flares when it lands.
  float glint = (1.0 - smoothstep(0.0, 0.15, abs(q.x + 0.10))) * smoothstep(-0.92, 0.72, q.y);
  paint = mix(paint, c2, glint * (0.10 + 0.25 * shine) * body);
  float soft = smoothstep(0.08, 0.2, EDGE);
  // Glow pool behind the arrow, fading to nothing before the quad border.
  float gx = clamp(1.0 - ruv / 0.82, 0.0, 1.0);
  float pool = soft * pow(gx, 1.7) * (0.18 + 0.62 * shine);
  float aura = soft * (0.36 + 0.46 * shine) * p_aura * halo(max(d, 0.0), 0.18);
  aura *= 1.0 - smoothstep(0.86, 0.99, ruv);
  float glowA = max(pool, aura);
  vec3 glowCol = mix(mix(c0, c2, 0.35), c2, gx);
  vec3 arrowCol = inked(paint, d * 2.0);
  float a = max(body, min(glowA, 0.9));
  vec3 col = mix(glowCol, arrowCol, clamp(body, 0.0, 1.0));
  return vec4(col, a);
}`,
});

// Every arrow's floor rings in one shape across the row: a big ring at the first landing and a smaller one at the
// first rebound. Each ring runs on its own age from T, so one layer draws the whole ripple chase.
export const litRipple = defineShape({
  name: 'bouncing-lit-ripple',
  about: 'Elliptical light rings that roll out across the floor under each landing in a sequence.',
  params: {
    count: 4,
    spacing: 1.1,
    startDelay: 0.28,
    startStep: 0.16,
    durA: 0.34,
    durB: 0.26,
    offsetB: 0.33,
    bandA: 0.34,
    bandB: 0.28,
    sizeR: 0.55,
    bloom: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  vec2 w = uv * SIZE;
  float soft = smoothstep(0.08, 0.2, EDGE);
  float accA = 0.0;
  vec3 accC = vec3(0.0);
  for (int i = 0; i < 5; i++) {
    if (float(i) < p_count) {
      float cx = (float(i) - (p_count - 1.0) * 0.5) * p_spacing;
      float t0 = float(i) * p_startStep + p_startDelay;
      // First landing ring.
      {
        float age = T - t0;
        float ok = step(0.0, age) * (1.0 - step(p_durA, age));
        float u = clamp(age / max(p_durA, 0.0001), 0.0, 1.0);
        float e = 1.0 - (1.0 - u) * (1.0 - u) * (1.0 - u);
        float rx = p_sizeR * (0.34 + 0.56 * e);
        float ry = rx * 0.42;
        float band = p_bandA * (1.0 - 0.4 * u) * (1.0 - smoothstep(0.7, 1.0, u));
        float d = abs(length(vec2((w.x - cx) / rx, w.y / ry)) - 1.0) - band * 0.5;
        float body = fillw(d, max(band * 1.4, 0.16)) * ok;
        vec3 paint = mix(c1, c0, clamp(0.5 + d / max(band, 0.001), 0.0, 1.0));
        float aura = ok * soft * 0.55 * p_bloom * halo(max(d, 0.0), band * 1.2 + 0.03);
        float a = max(body, min(aura, 0.85)) * mix(1.0, 1.0 - smoothstep(0.55, 1.0, u), step(0.5, soft));
        float take = a * (1.0 - accA);
        accC += paint * take;
        accA += take;
      }
      // First rebound ring, smaller and shorter.
      {
        float age = T - t0 - p_offsetB;
        float ok = step(0.0, age) * (1.0 - step(p_durB, age));
        float u = clamp(age / max(p_durB, 0.0001), 0.0, 1.0);
        float e = 1.0 - (1.0 - u) * (1.0 - u) * (1.0 - u);
        float rx = p_sizeR * 0.72 * (0.34 + 0.56 * e);
        float ry = rx * 0.42;
        float band = p_bandB * (1.0 - 0.4 * u) * (1.0 - smoothstep(0.7, 1.0, u));
        float d = abs(length(vec2((w.x - cx) / rx, w.y / ry)) - 1.0) - band * 0.5;
        float body = fillw(d, max(band * 1.4, 0.16)) * ok;
        vec3 paint = mix(c1, c0, clamp(0.5 + d / max(band, 0.001), 0.0, 1.0));
        float aura = ok * soft * 0.45 * p_bloom * halo(max(d, 0.0), band * 1.2 + 0.03);
        float a = max(body, min(aura, 0.8)) * mix(1.0, 1.0 - smoothstep(0.55, 1.0, u), step(0.5, soft));
        float take = a * (1.0 - accA);
        accC += paint * take;
        accA += take;
      }
    }
  }
  return vec4(accC / max(accA, 0.0001), accA);
}`,
});
