import { defineShape } from '../core/define.ts';

/** A ragged round bank of mist sitting on a telescope lens that swirls and thins from its rim. */
export const lensFog = defineShape({
  name: 'lens-fog',
  about: 'A ragged round bank of mist on a lens, with billowing swirls and a soft lit crest.',
  params: { folds: 4.5, drift: 0.8, phase: 0.25, radius: 0.84, ragged: 0.18, density: 1, flat: 0 },
  glsl: `float lensFogMix(vec2 uv, float t) {
  vec2 q = rot2(0.55 * sin(t * 1.1 + 0.7)) * uv * p_folds;
  float a = fbm(q + vec2(p_phase * 7.3, t));
  float b = fbm(q * 2.05 - vec2(t * 0.65, -p_phase * 5.1) + 4.7);
  return a * 0.66 + b * 0.34;
}
vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float t = U * p_drift;
  float billow = lensFogMix(uv, t);
  float rim = p_radius + (billow - 0.5) * p_ragged
    + 0.035 * sin(ang * 3.0 + p_phase * 6.2831853 + t * 1.4);
  rim -= (1.0 - p_density) * 0.11;
  float d = r - rim;
  if (p_flat > 0.5) {
    float cover = fillw(d * 1.2, 0.32) * step(0.16, p_density);
    float crest = smoothstep(0.44, 0.76, billow + (0.24 - 0.5 * uv.y) * 0.55 + (p_density - 1.0) * 0.16);
    float belly = 1.0 - smoothstep(0.22, 0.46, billow + (0.32 - 0.5 * uv.y) * 0.5);
    vec3 col = mix(c1, c2, clamp(0.3 + crest * 0.7 + (0.24 - 0.5 * uv.y) * 0.35, 0.0, 1.0));
    col = mix(col, c0, belly * 0.32);
    return vec4(inked(col, d * 1.25), cover);
  }
  float body = 1.0 - smoothstep(-0.34, 0.03, d);
  float thick = 0.5 + 0.5 * smoothstep(0.14, 0.72, billow);
  float light = billow * 0.7 + (0.5 - 0.5 * uv.y) * 0.34 + (0.25 - 0.25 * uv.x) * 0.2 + 0.14;
  vec3 col = mix(c0, c1, smoothstep(0.2, 0.48, light));
  col = mix(col, c2, smoothstep(0.5, 0.82, light) * 0.92);
  return vec4(col, clamp(body * thick * p_density * 0.66, 0.0, 0.76));
}`,
});

/** A tight ragged ring of light riding the clearing front as the fog retreats from the rim inward. */
export const clearRim = defineShape({
  name: 'clear-rim',
  about: 'A ragged ring of light at the edge of clearing mist, wiping the fog from a lens rim inward.',
  thin: 'width',
  params: { radius: 0.84, width: 0.075, ragged: 0.12, phase: 0.2, twist: 0.8 },
  glsl: `vec4 shape(vec2 uv) {
  float alive = step(0.0008, p_width) * step(0.0008, p_radius);
  float r = length(uv);
  vec2 dir = uv / max(r, 1e-4);
  float t = U * p_twist;
  float w1 = vnoise(dir * 1.65 + vec2(p_phase * 5.3, t * 0.8));
  float w2 = vnoise(dir * 3.4 - vec2(t * 1.1, p_phase * 2.7) + 6.1);
  float wob = (w1 * 0.65 + w2 * 0.35 - 0.5) * 2.0;
  float front = p_radius + wob * p_ragged;
  float line = r - front;
  float halfW = p_width * (0.72 + 0.56 * w1) * (0.86 + 0.28 * w2) * 0.5;
  float band = abs(line) - halfW;
  float soft = step(0.2, EDGE);
  float cover = stroke(line, halfW);
  float glow = soft * halo(abs(line), p_width * 2.4 + 0.03) * 0.55;
  float core = 1.0 - smoothstep(0.0, max(halfW * 1.05, 0.004), abs(line));
  vec3 col = mix(c0, c1, core * 0.85);
  float a = max(cover, glow) * alive;
  if (EDGE <= 0.2) {
    float inkD = band * max(1.0, 0.085 / max(p_width, 0.012));
    col = inked(mix(c0, c1, core), inkD);
    a = fillw(band, 0.22) * alive;
  }
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});

/** A slanted glass reflection and rim glint, revealed only where the fog has already cleared. */
export const glassShine = defineShape({
  name: 'glass-shine',
  about: 'A slanted window reflection and rim glint on lens glass, shown only in the cleared part.',
  params: { front: 0.85, glass: 0.83, phase: 0.2, sheen: 1, flat: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float s = uv.x * 0.82 + uv.y * 0.57;
  float gx = -0.34 + (p_phase - 0.5) * 0.1;
  float d1 = abs(s - 0.1) - 0.055;
  float d2 = abs(s + 0.32) - 0.02;
  float dg = length(uv - vec2(gx, 0.36)) - 0.085;
  if (p_flat > 0.5) {
    float inside = step(r, p_glass);
    float cleared = step(p_front, r);
    float cover = fillw(d1, 0.26) + fillw(d2, 0.2) + fillw(dg, 0.22);
    cover = clamp(cover, 0.0, 1.0) * inside * cleared * clamp(p_sheen, 0.0, 1.5);
    vec3 col = mix(c1, c0, clamp(fillw(d1, 0.26) + fillw(dg, 0.22), 0.0, 1.0));
    return vec4(col, clamp(cover, 0.0, 1.0));
  }
  float inside = 1.0 - smoothstep(p_glass - 0.05, p_glass, r);
  float cleared = smoothstep(p_front - 0.03, p_front + 0.045, r);
  float band1 = 1.0 - smoothstep(0.015, 0.095, abs(s - 0.1));
  float band2 = 1.0 - smoothstep(0.008, 0.05, abs(s + 0.32));
  float glint = pow(clamp(1.0 - length(uv - vec2(gx, 0.36)) * 1.85, 0.0, 1.0), 2.4);
  float rim = (1.0 - smoothstep(0.02, 0.07, abs(r - p_glass + 0.05))) * 0.3;
  float light = clamp(band1 * 0.5 + band2 * 0.28 + glint * 0.82 + rim, 0.0, 1.0);
  vec3 col = mix(c2, c1, clamp(band2 + rim, 0.0, 1.0) * 0.6);
  col = mix(col, c0, clamp(band1 * 0.8 + glint, 0.0, 1.0));
  float a = light * inside * cleared * clamp(p_sheen, 0.0, 1.5);
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});

/** A soft contact shadow oval under a standing eyepiece lens. */
export const contactShadow = defineShape({
  name: 'lens-contact-shadow',
  about: 'A soft contact shadow oval lying on the floor under a standing lens.',
  params: { flat: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  if (p_flat > 0.5) {
    float d = r - 0.84;
    vec3 col = mix(c0, c1, smoothstep(0.1, 0.85, r));
    return vec4(inked(col, d * 1.1), fillw(d, 0.35));
  }
  float fade = 1.0 - smoothstep(0.12, 0.98, r);
  vec3 col = mix(c0, c1, smoothstep(0.12, 0.86, r));
  return vec4(col, fade * fade * 0.9);
}`,
});
