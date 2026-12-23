import { defineShape } from '../core/index.ts';

// The cradle bowl in its own local units (x right -0.66..0.66, y up -0.44..0.46), the same silhouette as the solid
// body: a deep woven bowl with a rolled rim. Drawn in place of the solid in flat views.
export const cradleBody = defineShape({
  name: 'cradle-body',
  about: 'A deep woven cradle bowl with a rolled rim, warm wicker rows and accent cross-bands.',
  params: { weave: 0.55, glow: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = uv.y;
  float ax = abs(x);
  float u = clamp(ax / 0.66, 0.0, 1.2);
  float top = 0.46;
  float bot = -0.44 + 0.70 * pow(u, 2.2);
  float d = max(max(ax - 0.66, bot - y), y - top);
  // The body shades from the lit front (c0) down to the shaded fleet (c1).
  vec3 col = mix(c1, c0, clamp(0.3 + 0.6 * smoothstep(-0.44, 0.44, y), 0.0, 1.0));
  // Woven rows of wicker, darkened toward the secondary shade.
  float rows = 0.5 + 0.5 * sin(y * 34.0 + 0.6 * sin(x * 8.0 + 1.1) + 0.4 * p_weave);
  col = mix(col, c1, 0.4 * rows * (0.5 + 0.5 * p_weave));
  // Upright warp ribs catch a lighter highlight in c0.
  float warp = 0.5 + 0.5 * sin(x * 25.0 - 0.5 * sin(y * 7.0) + 0.7);
  col = mix(col, c0, 0.3 * smoothstep(0.62, 0.95, warp));
  // Accent cross-bands, a rolled rim and a foot in the third colour.
  float rim = smoothstep(0.36, 0.45, y);
  float band = smoothstep(0.3, 0.62, sin(y * 14.0 + 0.4 * sin(x * 6.0)));
  col = mix(col, c2, 0.72 * max(rim, 0.82 * band * (0.45 + 0.55 * p_weave)));
  col = mix(col, c2, 0.62 * (1.0 - smoothstep(-0.38, -0.14, y)));
  // Darker base and a flash glint along the rim.
  col = mix(col, c1, 0.3 * (1.0 - smoothstep(-0.42, -0.12, y)));
  col = mix(col, c2, 0.5 * p_glow * (0.4 + 0.6 * rim));
  return vec4(inked(col, d), fill(d));
}`,
});
