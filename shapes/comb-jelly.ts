import { defineShape } from '../core/define.ts';

/**
 * A translucent egg-shaped comb-jelly body: a soft sac with a luminous rolled rim, an inner pharynx and faint
 * meridional canals that line up with the comb rows drawn by combRows. `flash` brightens the rim and sac in step
 * with a contraction; `flat` draws a solid inked body for themes with no see-through paint.
 */
export const combSac = defineShape({
  name: 'comb-sac',
  about: 'A translucent egg-shaped comb-jelly sac with a luminous rim, an inner pharynx and faint meridional canals.',
  params: { rows: 8, flash: 0, flat: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float yn = uv.y / 0.86;
  float prof = sqrt(max(0.0, 1.0 - yn * yn));
  float e = 0.82 * (1.0 - 0.12 * uv.y);
  float d = length(vec2(uv.x / e, uv.y / 0.86)) - 1.0;
  float body = fillw(d, 0.55);
  float rim = 1.0 - smoothstep(-0.24, 0.0, d);
  float flatM = clamp(p_flat, 0.0, 1.0);
  float soft = 1.0 - flatM;
  float innerD = length(vec2(uv.x / (e * 0.46), (uv.y - 0.10) / 0.46)) - 1.0;
  float inner = fillw(innerD, 0.30);
  float innerEdge = (1.0 - smoothstep(0.0, 0.22, abs(innerD))) * body;
  float apical = 1.0 - smoothstep(0.0, 0.10, length(uv - vec2(0.0, 0.72)));
  float f = clamp(uv.x / max(e * max(prof, 0.001), 0.001), -1.0, 1.0);
  float n = max(p_rows, 2.0);
  float k = floor((f + 1.0) * 0.5 * (n - 1.0) + 0.5);
  float fk = clamp(k / max(n - 1.0, 1.0) * 2.0 - 1.0, -1.0, 1.0);
  float cdx = abs(uv.x - fk * e * prof * 0.86);
  float canal = stroke(cdx, 0.018) * step(abs(uv.y), 0.80) * body;
  float hot = clamp(p_flash, 0.0, 1.0);
  vec3 skin = mix(c1, c0, clamp(0.10 + 0.20 * hot + 0.16 * inner + 0.12 * rim, 0.0, 1.0));
  skin = mix(skin, c2, 0.28 * inner + 0.42 * canal + 0.18 * rim + 0.55 * innerEdge + 0.85 * apical);
  skin = mix(skin, mix(c2, c0, 0.30 + 0.50 * hot), rim * (0.42 + 0.42 * hot));
  float insideA = body * (0.16 + 0.16 * hot) + rim * 0.55 + inner * 0.22 + canal * 0.22
    + innerEdge * 0.35 + apical * 0.9;
  float a = mix(insideA, body, flatM);
  a += soft * EDGE * 0.42 * halo(max(d, 0.0), 0.14) * (0.20 + 0.80 * hot);
  a = clamp(a, 0.0, 1.0);
  return vec4(inked(skin, d), a);
}`,
});

/**
 * Longitudinal comb rows across the body: each row a line of bright transverse comb plates, with a sheen that
 * travels along the rows and flares with the contraction (`bright`). Works for any row and plate count.
 */
export const combRows = defineShape({
  name: 'comb-rows',
  about: 'Longitudinal rows of bright transverse comb plates whose sheen travels and flares in time.',
  params: { rows: 8, plates: 8, bright: 0, wave: 0, flat: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float yn = uv.y / 0.86;
  float prof = sqrt(max(0.0, 1.0 - yn * yn));
  float e = 0.82 * (1.0 - 0.12 * uv.y);
  float f = clamp(uv.x / max(e * max(prof, 0.001), 0.001), -1.0, 1.0);
  float n = max(p_rows, 2.0);
  float kq = (f + 1.0) * 0.5 * (n - 1.0);
  float k = floor(kq + 0.5);
  float fk = clamp(k / max(n - 1.0, 1.0) * 2.0 - 1.0, -1.0, 1.0);
  float rowx = fk * e * prof * 0.86;
  float dx = uv.x - rowx;
  float inside = step(abs(uv.y), 0.80) * step(abs(uv.x), e * prof * 0.93);
  float side = sqrt(max(0.0, 1.0 - fk * fk));
  float rw = 0.045 + 0.016 * side;
  float pn = max(p_plates, 4.0);
  float py = (uv.y + 0.80) / 1.60 * pn;
  float cy = fract(py) - 0.5;
  float cellH = 1.60 / pn;
  float dy = abs(cy) * cellH - max(0.24 * cellH, 0.9 * PIXEL);
  float bx = abs(dx) - max(rw, 0.9 * PIXEL);
  vec2 wv = vec2(bx, dy);
  float bd = length(max(wv, 0.0)) + min(max(wv.x, wv.y), 0.0);
  float plate = fillw(bd, 0.07) * inside;
  float sheen = 0.5 + 0.5 * sin(uv.y * 3.6 + k * 0.83 - p_wave * 6.2831853);
  float irid = 0.5 + 0.5 * sin(k * 1.37 + uv.y * 2.2 - p_wave * 3.1415926 + 0.7);
  float b = clamp(p_bright, 0.0, 1.0);
  vec3 dim = mix(c1, c0, 0.25 + 0.45 * sheen);
  vec3 htp = mix(c0, c2, clamp(0.25 + 0.65 * b, 0.0, 1.0));
  htp = mix(htp, c2, 0.32 * irid);
  vec3 pc = mix(dim, htp, clamp(0.30 + 0.70 * b, 0.0, 1.0));
  pc = mix(pc, c1, 0.25 * (1.0 - side)) * (0.62 + 0.38 * side);
  float flatM = clamp(p_flat, 0.0, 1.0);
  float soft = 1.0 - flatM;
  float rail = stroke(dx, rw * 0.42) * inside * soft * (0.18 + 0.30 * clamp(p_bright, 0.0, 1.0));
  float a = max(plate, rail);
  a += soft * b * 0.35 * halo(max(bd, 0.0), 0.10) * inside;
  a = clamp(a, 0.0, 1.0);
  return vec4(pc, a);
}`,
});
