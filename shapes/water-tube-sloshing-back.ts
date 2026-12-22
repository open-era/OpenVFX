import { defineShape } from '../core/define.ts';

/** The round end face of a water column: deep rim, bright middle and a light crescent near the top. */
export const meniscus = defineShape({
  name: 'water-tube-meniscus',
  about: 'The round end face of a water column, shaded deep to bright with a surface crescent.',
  params: { radius: 0.84, rim: 0.11 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d = r - p_radius;
  float a = fill(d);
  vec3 rgb = mix(c1, c0, smoothstep(0.0, p_radius, r));
  float band = smoothstep(p_radius - p_rim * 2.2, p_radius - p_rim * 0.4, r)
    * (1.0 - smoothstep(p_radius - 0.04, p_radius + 0.01, r));
  float cres = band * smoothstep(-0.25, 0.8, uv.y * 0.72 - uv.x * 0.52 + 0.12);
  rgb = mix(rgb, c2, cres * 0.95);
  float whirl = fillw(abs(r - p_radius * 0.52) - 0.05, 0.14)
    * smoothstep(-0.3, 0.75, uv.y - uv.x * 0.5);
  rgb = mix(rgb, c2, whirl * 0.32);
  return vec4(inked(rgb, d), a);
}`,
});

/** A clear horizontal tube seen side-on for the flat themes: wall outline, end rims and a glass sheen. */
export const glassTube = defineShape({
  name: 'water-tube-glass-wall',
  about: 'A clear horizontal tube outline with rounded end rims and a light sheen along its upper wall.',
  params: { span: 3.38, radius: 0.86 },
  glsl: `vec4 shape(vec2 uv) {
  float X = uv.x * ASPECT;
  float Y = uv.y;
  float r = p_radius;
  float ex = max(abs(X) - (p_span - r), 0.0);
  float d = length(vec2(ex, Y)) - r;
  float wall = stroke(d, 0.05);
  float inner = stroke(d + 0.14, 0.024);
  float endRim = stroke(abs(X) - (p_span - 0.2), 0.045) * step(abs(Y), r * 0.95);
  float topWin = 1.0 - smoothstep(p_span * 0.52, p_span * 0.84, abs(X));
  float top = fillw(abs(Y - r * 0.58) - 0.045, 0.14) * topWin;
  float botWin = 1.0 - smoothstep(p_span * 0.28, p_span * 0.62, abs(X));
  float bot = fillw(abs(Y + r * 0.64) - 0.032, 0.1) * botWin;
  vec3 rgb = mix(c1, c0, smoothstep(-r, r, Y));
  rgb = mix(rgb, c2, top * 0.82);
  rgb = mix(rgb, c2, max(inner, bot) * 0.34);
  float a = max(max(wall, endRim * 0.92), max(inner * 0.55, max(top, bot) * 0.86));
  return vec4(inked(rgb, d), a);
}`,
});

/** A soft oval highlight streak whose light falls to nothing well inside its quad. */
export const sheen = defineShape({
  name: 'water-tube-sheen',
  about: 'An elongated soft highlight, bright in the middle and fading to nothing inside its quad.',
  params: { stretch: 0.85, thick: 0.55 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x / p_stretch, uv.y / p_thick);
  float r = length(q);
  float d = r - 0.8;
  vec3 rgb = mix(c1, c0, smoothstep(0.0, 0.8, r));
  return vec4(rgb, fill(d) * 0.92);
}`,
});
