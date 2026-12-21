import { defineShape } from '../core/define.ts';

// A soap film seen face on: a two-tone rim, an inner lower crescent, a curved window highlight and a catchlight.
// Soft themes add a faint iridescent film and a halo; flat themes draw only solid opaque parts, so no ghosts remain.
export const swellingFilm = defineShape({
  name: 'swelling-bubble-film',
  about: 'A round bubble film with a thick two-tone rim, a glossy window highlight and a catchlight.',
  params: { rim: 0.065, shine: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float R = 0.76;
  float r = length(uv);
  float rr = r / R;
  vec2 n = uv / max(r, 0.0001);
  float side = dot(n, vec2(-0.62, 0.78));
  float soft = smoothstep(0.15, 0.45, EDGE);
  // Rim band: thickness is a share of the bubble radius, never under a pixel in pixel art.
  float hw = max(R * p_rim, PIXEL * 0.55);
  float dRim = abs(r - R) - hw;
  float rim = stroke(r - R, hw);
  vec3 rimCol = mix(c1, c0, smoothstep(-0.72, 0.68, side));
  rimCol = inked(rimCol, dRim * 2.4);
  // Inner crescent hugging the lower-right inside the rim.
  float low = mix(step(0.0, -side), smoothstep(0.0, 0.88, -side), soft);
  float innerD = abs(r - (R - hw - 0.032)) - max(0.021, PIXEL * 0.5);
  float inner = fillw(innerD, 0.12) * low;
  vec3 innerCol = mix(c1, c0, 0.2);
  // Highlights: a curved window, an inner sliver and a round catchlight in the upper left.
  float a = atan(uv.y, uv.x);
  float win = length(vec2((a - 2.27) * 0.24, r - 0.52)) - 0.135 * p_shine;
  float sliver = length(vec2((a - 2.05) * 0.22, r - 0.70)) - 0.050 * p_shine;
  float pip = length(uv - vec2(-0.37, 0.42)) - 0.078 * p_shine;
  float highlight = fillw(min(win, min(sliver, pip)), 0.13);
  // Soft themes: a faint film tint with a moving interference band, and a halo around the rim.
  float band = 0.5 + 0.5 * sin(5.4 * rr + 2.2 * side + PLAY * 6.2831853);
  vec3 wash = mix(c0, c1, clamp(0.5 - 0.5 * side + 0.16 * band, 0.0, 1.0));
  wash = mix(wash, c2, 0.36 * band * smoothstep(0.15, 0.95, rr));
  float film = soft * (0.14 + 0.10 * rr * rr + 0.05 * band) * fillw(r - R, 0.7);
  float glow = soft * (0.30 * halo(max(dRim, 0.0), hw * 2.0 + 0.04) + 0.10 * halo(max(r - R, 0.0), 0.16));
  glow *= 1.0 - smoothstep(0.86, 0.97, r);
  film *= 1.0 - smoothstep(0.86, 0.97, r);
  float alpha = max(max(rim, highlight), max(inner, max(film, glow)));
  vec3 col = mix(rimCol, innerCol, inner);
  col = mix(col, c2, highlight);
  col = mix(col, wash, clamp(film * 3.0, 0.0, 1.0) * (1.0 - rim) * (1.0 - inner) * (1.0 - highlight));
  return vec4(col, alpha);
}`,
});
