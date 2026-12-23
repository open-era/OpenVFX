import { defineShape } from '../core/define.ts';

/**
 * A single curved feather that curls and turns into a five-pointed star.
 * `morph` (0 feather, 1 star) blends the silhouettes; `flare` adds a bright turn streak and halo.
 */
export const featherStar = defineShape({
  name: 'feather-star',
  about: 'A curved feather that curls into a glowing five-pointed star, with a soft halo.',
  params: { morph: 0, glow: 0.7, bend: 0.55, flare: 0 },
  glsl: `float fstarCover(float d) {
  if (PIXEL > 0.0) return step(d, 0.0);
  float w = min(fwidth(d) * 0.75, 0.08) + 0.002;
  return 1.0 - smoothstep(-2.0 * w, 0.0, d);
}
vec4 shape(vec2 uv) {
  float m = clamp(p_morph, 0.0, 1.0);
  float ms = smoothstep(0.08, 0.86, m);

  // Feather: a long curved vane on a pale quill.
  float fy = clamp((uv.y + 0.4) / 1.16, 0.0, 1.0);
  float xc = p_bend * 0.32 * fy * fy;
  float w = 0.26 * pow(max(sin(3.14159265 * clamp(0.05 + 0.95 * fy, 0.0, 1.0)), 0.0), 0.55) * (1.0 - 0.3 * fy);
  float px = uv.x - xc;
  float dx = abs(px) - w;
  float dy = max(-0.4 - uv.y, uv.y - 0.76);
  float dVane = length(max(vec2(dx, dy), 0.0)) + min(max(dx, dy), 0.0);
  float sy = clamp((uv.y + 0.4) / 1.16, 0.0, 1.0);
  float sx = p_bend * 0.32 * sy * sy;
  float dsx = abs(uv.x - sx) - 0.042;
  float dsy = max(-0.74 - uv.y, uv.y + 0.16);
  float dStem = length(max(vec2(dsx, dsy), 0.0)) + min(max(dsx, dsy), 0.0);
  float shrink = 0.16 * m;
  float dFeather = min(dVane, dStem) + shrink;
  float dFeatherInk = min(dVane, dStem * 2.2) + shrink;

  // Star: a five-pointed star with a bright core.
  float r = length(uv);
  float a = atan(uv.x, uv.y);
  float s = 0.5 + 0.5 * cos(a * 5.0);
  float rEdge = mix(0.26, 0.74, pow(s, 1.7));
  float dStar = (r - rEdge) * 0.9;

  float d = mix(dFeather, dStar, ms);
  float qe = 1.0 - smoothstep(0.8, 0.96, max(abs(uv.x), abs(uv.y)));
  float body = fstarCover(d) * qe;
  float inkD = mix(dFeatherInk, dStar, ms);

  // Feather shading: themed body, barb texture and a pale shaft and tip.
  float vaneM = (1.0 - smoothstep(-0.015, 0.015, dVane));
  float stemM = (1.0 - smoothstep(-0.012, 0.012, dStem));
  float barb = 0.5 + 0.5 * sin(uv.y * 40.0 - abs(px) * 30.0);
  vec3 fcol = mix(c0, c1, (0.16 + 0.55 * barb) * vaneM);
  fcol = mix(fcol, c2, 0.68 * stemM);
  fcol = mix(fcol, c2, 0.45 * smoothstep(0.25, 0.95, uv.y) * vaneM);

  // Star shading: hot core, themed points, slightly deeper tips.
  float sr = clamp(r / max(rEdge, 1e-3), 0.0, 1.2);
  vec3 scol = mix(c2, c1, smoothstep(0.08, 0.72, sr));
  scol = mix(scol, c0, 0.45 * smoothstep(0.55, 1.0, s) * smoothstep(0.7, 1.0, sr));

  vec3 rgb = inked(mix(fcol, scol, ms), inkD);

  // Soft halo and turn flare.
  float hr = clamp(1.0 - r / 0.86, 0.0, 1.0);
  float haloA = pow(hr, 2.4) * p_glow * (0.25 + 0.75 * ms) * EDGE * 1.25;
  float flare = clamp(p_flare, 0.0, 1.5);
  float ray = pow(abs(cos(2.0 * a)), 18.0) * clamp(1.0 - r, 0.0, 1.0) * flare * EDGE * 1.8;
  vec3 haloCol = mix(c0, c2, hr);
  vec3 outRgb = mix(haloCol, rgb, clamp(body, 0.0, 1.0));
  outRgb = mix(outRgb, c2, clamp(ray * 2.5, 0.0, 0.5));
  float aOut = clamp(max(body, max(haloA, ray) * qe), 0.0, 1.0);
  return vec4(outRgb, aOut);
}`,
});
