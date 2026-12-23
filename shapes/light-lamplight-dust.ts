// Volumetric cone of lamplight for illuminated dust: soft atmospheric shafts in soft styles,
// crisp graphic light rays without heavy dark outlines in flat toon and pixel styles.
import { defineShape } from '../core/define.ts';

export const lampCone = defineShape({
  name: 'light-lamplight-dust-cone',
  about: 'A downward cone of lamplight that sways and wavers, with volumetric shafts in soft themes and crisp graphic rays in flat themes.',
  params: { topW: 0.08, baseW: 0.78, tilt: 0, strength: 0.85, phase: 0, rays: 1 },
  thin: 'strength',
  glsl: `vec4 shape(vec2 uv) {
  float h = clamp((0.92 - uv.y) / 1.84, 0.0, 1.0);
  float cx = p_tilt * h;
  float lx = uv.x - cx;
  float halfW = mix(p_topW, p_baseW, h);
  float dVert = max(uv.y - 0.92, -0.92 - uv.y);

  if (EDGE > 0.2) {
    float rFrac = abs(lx) / max(halfW, 0.01);
    float radial = (1.0 - smoothstep(0.2, 1.06, rFrac));
    float rim = (1.0 - smoothstep(0.86, 1.04, rFrac)) * smoothstep(0.62, 0.88, rFrac) * 0.2;
    float topSoft = (1.0 - smoothstep(0.82, 0.96, uv.y));
    float botSoft = smoothstep(-0.96, -0.62, uv.y);
    float vert = topSoft * botSoft * mix(1.0, 0.56, h * h);
    float ang = lx / max(halfW, 0.05);
    float s1 = 0.5 + 0.5 * sin(ang * 6.8 + sin(p_phase) * 0.35 + PLAY * 6.2831);
    float s2 = 0.5 + 0.5 * sin(ang * 12.2 - cos(p_phase) * 0.28 + PLAY * 11.4);
    float rayBand = mix(1.0, 0.68 + 0.32 * s1 * (0.68 + 0.32 * s2), p_rays);
    vec2 nPos = vec2(ang * 1.8 + 0.22 * cos(p_phase), h * 2.2 - 0.22 * sin(p_phase))
      + vec2(fract(PLAY * 3.7) * 4.0, fract(PLAY * 5.3) * 4.0);
    float haze = 0.82 + 0.18 * vnoise(nPos * 2.0);
    float a = clamp((radial * rayBand * haze + rim) * vert * p_strength, 0.0, 0.94);
    vec3 col = mix(c0, c2, clamp(0.16 + 0.44 * rFrac + 0.26 * h - 0.18 * rayBand, 0.0, 1.0));
    col = mix(col, c1, clamp((1.0 - h * 1.1) * (1.0 - rFrac * 0.65) * 0.85, 0.0, 1.0));
    return vec4(col, a);
  }

  // Flat themes (toon, pixel): staggered solid graphic shafts of lamplight fanning cleanly down the cone.
  // Drawn without heavy black ink outlines so they read as bright light shafts rather than solid poles.
  float taperC = sin(clamp(h * 0.94 + 0.03, 0.0, 1.0) * 3.14159265);
  float taperL = sin(clamp((h - 0.06) / 0.84, 0.0, 1.0) * 3.14159265);
  float taperR = sin(clamp((h - 0.04) / 0.88, 0.0, 1.0) * 3.14159265);
  float amp = clamp(p_strength, 0.0, 1.4);
  float minPx = PIXEL > 0.0 ? PIXEL * 1.15 : 0.022;
  float wC = max(0.0, max(0.24 * halfW * pow(taperC, 0.36), minPx) * amp);
  float wL = max(0.0, max(0.14 * halfW * pow(taperL, 0.44), minPx) * amp);
  float wR = max(0.0, max(0.14 * halfW * pow(taperR, 0.44), minPx) * amp);
  float dC = max(abs(lx) - wC, dVert);
  float dL = max(abs(lx + halfW * 0.52) - wL, max(uv.y - 0.82, -0.78 - uv.y));
  float dR = max(abs(lx - halfW * 0.52) - wR, max(uv.y - 0.85, -0.84 - uv.y));
  float dSide = min(dL, dR);
  float dAll = min(dC, dSide);
  float a = fill(dAll);
  vec3 colC = mix(c1, c0, smoothstep(0.08, 0.62, h));
  vec3 col = dC < dSide ? colC : c2;
  return vec4(col, a);
}`,
});
