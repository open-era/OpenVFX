import { defineShape } from '../core/define.ts';

/** Oval egg-shaped abdomen shell shared with the effect file's ribbon surface: half-height 0.84, half-width 0.60. */
export const beeAbdomen = defineShape({
  name: 'bee-abdomen',
  about: 'An oval bee abdomen shell with a warm fuzzy rim, glossy highlight and short tapered stinger.',
  params: { fuzz: 0.65 },
  glsl: `vec4 shape(vec2 uv) {
  float H = 0.84;
  float t = clamp(uv.y / H, -1.0, 1.0);
  float ax = 0.60 * (1.0 + 0.20 * t);
  vec2 q = vec2(uv.x / ax, uv.y / H);
  float f = dot(q, q) - 1.0;
  float g = 2.0 * length(vec2(uv.x / (ax * ax), uv.y / (H * H)));
  float d = f / max(g, 1e-3);
  // Short tapered stinger below the abdomen.
  vec2 sa = vec2(0.0, -0.70);
  vec2 sb = vec2(0.018, -0.985);
  vec2 sab = sb - sa;
  float sh = clamp(dot(uv - sa, sab) / dot(sab, sab), 0.0, 1.0);
  float ds = length(uv - sa - sab * sh) - mix(0.042, 0.004, sh);
  // Fine hair fringe around the rim: angular noise varies its reach.
  float ang = atan(uv.y, uv.x);
  float h1 = vnoise(vec2(ang * 15.0, 2.3));
  float h2 = vnoise(vec2(ang * 43.0, 8.1));
  float hair = 0.62 * h1 + 0.38 * h2;
  float fd = d - p_fuzz * (0.018 + 0.098 * hair);
  float da = min(fd, ds);
  // Soft upper-left key light, darker lower-right shell, glossy patch and a fine shell grain.
  float key = clamp(0.58 - 0.44 * q.x + 0.14 * q.y, 0.0, 1.0);
  vec3 col = mix(c1, c0, key);
  float gloss = 1.0 - smoothstep(0.05, 0.40, length(uv - vec2(-0.30, 0.42)));
  col = mix(col, c2, 0.42 * gloss);
  float streak = 1.0 - smoothstep(0.0, 0.07, abs(uv.x + 0.18 + uv.y * 0.22));
  col = mix(col, c2, 0.16 * streak * smoothstep(-0.55, 0.35, uv.y));
  col *= 0.90 + 0.17 * vnoise(uv * vec2(17.0, 8.0) + 3.7);
  col = mix(col, c1, 0.42 * smoothstep(-0.11, 0.0, d));
  vec3 fuzzCol = mix(c0, c2, 0.5 * hair);
  col = mix(col, fuzzCol, smoothstep(-0.03, 0.04, d));
  float sting = 1.0 - smoothstep(-0.02, 0.014, ds);
  col = mix(col, mix(c1, c2, 0.30), sting);
  return vec4(inked(col, da * 2.4), fillw(da, 0.13));
}`,
});

/** Iridescent halo ring hugging the body, drawn behind the shell in space. */
export const beeStripeAura = defineShape({
  name: 'bee-stripe-aura',
  about: 'A soft oval halo ring around the striped abdomen, warm on the outside and green inside.',
  params: { width: 0.085, bloom: 1, grow: 0.03 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv * 1.14;
  float H = 0.84;
  float t = clamp(p.y / H, -1.0, 1.0);
  float ax = 0.60 * (1.0 + 0.20 * t);
  vec2 q = vec2(p.x / ax, p.y / H);
  float f = dot(q, q) - 1.0;
  float g = 2.0 * length(vec2(p.x / (ax * ax), p.y / (H * H)));
  float d = f / max(g, 1e-3) - p_grow;
  float w = p_width;
  float dd = abs(d) - w * 0.5;
  float a = max(fill(dd), EDGE * 0.55 * p_bloom * halo(max(dd, 0.0), w * 0.8 + 0.02));
  float k = clamp(d / max(w, 0.01) + 0.5, 0.0, 1.0);
  vec3 col = mix(c1, c0, k * k);
  return vec4(col, a);
}`,
});
