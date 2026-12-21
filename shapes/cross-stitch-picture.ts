// Shapes for ambient.cross-stitch-picture: the stretched linen cloth in its hoop, the stitched landscape that fills
// in cross by cross, and the sewing needle that works its way across the canvas.
import { defineShape } from '../core/index.ts';

/** Stretched linen: a dark woven disc that tucks under the hoop, with fine warp and weft and a shadowed rim. */
export const crossStitchCloth = defineShape({
  name: 'cross-stitch-cloth',
  about: 'A round linen disc with a woven warp and weft texture, radial tension creases and a rim shadowed under its hoop.',
  params: { weave: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d = r - 0.94;
  vec3 base = mix(c1, c2, 0.55) * 0.62;
  float warp = sin(uv.x * 96.0 + 0.9 * sin(uv.y * 5.0 + PLAY * 6.0));
  float weft = sin(uv.y * 96.0 + 0.9 * sin(uv.x * 5.0 - PLAY * 6.0));
  float woven = 0.5 + 0.5 * warp * weft;
  float grain = vnoise(uv * 27.0 + PLAY * 9.0);
  float mottle = fbm(uv * 10.0 + 3.0 * PLAY);
  vec3 col = base * (0.86 + 0.11 * p_weave * woven + 0.10 * grain + 0.07 * mottle);
  col = mix(col, c0 * 0.5, 0.15 * p_weave * woven);
  float ang = atan(uv.y, uv.x);
  col *= 0.955 + 0.045 * sin(ang * 7.0 + PLAY * 4.0);
  col *= 1.0 - 0.36 * smoothstep(0.56, 0.94, r);
  return vec4(inked(col, d), fill(d));
}`,
});

/** The stitched landscape: a nine by eight grid of X stitches that appears bottom-up in a diagonal wave. */
export const crossStitchPicture = defineShape({
  name: 'cross-stitch-picture',
  about: 'A grid of cross stitches forming a small sun-and-hills landscape, sewn stitch by stitch with twisted floss, a pop of light and a closing sheen.',
  params: { cols: 9, rows: 8, progress: 0, thread: 0.34, wave: 0.9, sheen: -1, gleam: 0.85 },
  glsl: `float pictureCell(float cx, float cy) {
  // 0 sky (accent), 1 sun and cloud (primary), 2 back hill (shaded secondary), 3 front hill (secondary)
  if (cy > 5.5) return 3.0;
  if (cy > 4.5) return (cx < 4.5 || cx > 6.5) ? 2.0 : 0.0;
  if (cy > 3.5) return cx < 2.5 ? 2.0 : 0.0;
  if (cy > 0.5 && cy < 1.5 && cx > 6.5) return 1.0;
  if (cy > 1.5 && cy < 3.5 && cx > 5.5 && cx < 8.5) return 1.0;
  if (cy > 0.5 && cy < 1.5 && cx > 0.5 && cx < 2.5) return 1.0;
  if (cy > 1.5 && cy < 2.5 && cx > 0.5 && cx < 3.5) return 1.0;
  return 0.0;
}
vec3 pictureTone(float id) {
  if (id < 0.5) return c2;
  if (id < 1.5) return c0;
  if (id < 2.5) return c1 * 0.78;
  return c1;
}
vec3 flossTone(vec3 col, float across, float ridge) {
  float round = sqrt(max(0.0, 1.0 - across * across));
  float shine = smoothstep(-0.4, 0.9, ridge) * (1.0 - smoothstep(0.35, 0.95, abs(across - 0.3)));
  return col * (0.64 + 0.40 * round) * (1.0 + 0.60 * shine * (0.45 + 0.55 * round));
}
vec4 shape(vec2 uv) {
  float cellP = 2.0 / p_rows;
  // Inset the grid slightly so no strand tip touches the edge of the quad.
  float m = 0.05;
  vec2 u01 = uv * 0.5 + 0.5;
  vec2 g = vec2((u01.x - m) / (1.0 - 2.0 * m) * p_cols, (u01.y - m) / (1.0 - 2.0 * m) * p_rows);
  float cx = clamp(floor(g.x), 0.0, p_cols - 1.0);
  float cy = clamp(floor(g.y), 0.0, p_rows - 1.0);
  vec2 lc = vec2(g.x - cx - 0.5, 0.5 - (g.y - cy));
  float h = hash21(vec2(cx + 1.0, cy + 3.0) + vec2(PLAY * 53.0, PLAY * 31.0));
  float h2 = hash21(vec2(cx * 1.7 + 5.0, cy * 2.3 + 9.0) + PLAY * 17.0);
  // bottom row first, tilted diagonally across the grid by p_wave
  float rb = p_rows - 1.0 - cy;
  float o = (rb + p_wave * (cx / max(p_cols - 1.0, 1.0))) / (p_rows - 1.0 + p_wave);
  float span = 0.115;
  float lt = clamp((p_progress - o * (1.0 - span)) / span, 0.0, 1.0);
  float ja = (h - 0.5) * 0.10;
  float cja = cos(ja);
  float sja = sin(ja);
  vec2 l = vec2(lc.x * cja - lc.y * sja, lc.x * sja + lc.y * cja) + vec2((h2 - 0.5) * 0.035, (h - 0.5) * 0.035);
  float R = p_thread * 0.5 * (0.94 + 0.10 * h2);
  float L = 0.7071 - R * 0.35;
  float t1 = clamp(lt / 0.56, 0.0, 1.0);
  float t2 = clamp((lt - 0.44) / 0.56, 0.0, 1.0);
  float e1 = 1.0 - (1.0 - t1) * (1.0 - t1);
  float e2 = 1.0 - (1.0 - t2) * (1.0 - t2);
  // first pass: bottom-left to top-right
  float d1 = (l.x + l.y) * 0.7071;
  float a1 = (l.y - l.x) * 0.7071;
  float q1 = d1 / L;
  a1 += (1.0 - e1) * 0.11 * (h - 0.5) * (1.0 - q1 * q1);
  float tip1 = mix(-L, L, e1);
  float cap1 = max(0.0, max(-L - d1, d1 - tip1));
  float dist1 = length(vec2(cap1, a1)) - R;
  // second pass: top-left to bottom-right, crossing over the first
  float d2 = (l.x - l.y) * 0.7071;
  float a2 = (l.x + l.y) * 0.7071;
  float q2 = d2 / L;
  a2 += (1.0 - e2) * 0.11 * (h2 - 0.5) * (1.0 - q2 * q2);
  float tip2 = mix(-L, L, e2);
  float cap2 = max(0.0, max(-L - d2, d2 - tip2));
  float dist2 = length(vec2(cap2, a2)) - R;
  vec3 base = pictureTone(pictureCell(cx, cy)) * (0.93 + 0.14 * h2);
  float across1 = clamp(a1 / R, -1.0, 1.0);
  float ridge1 = sin(6.2831853 * (d1 * 2.6 + h * 1.5) + across1 * 2.4);
  vec3 col1 = flossTone(base, across1, ridge1);
  // the crossing strand casts a soft shadow on the strand beneath it
  col1 *= 1.0 - 0.38 * (1.0 - smoothstep(R * 0.8, R * 2.0, max(dist2, 0.0)));
  float across2 = clamp(a2 / R, -1.0, 1.0);
  float ridge2 = sin(6.2831853 * (d2 * 2.6 + h2 * 1.5 + 0.5) + across2 * 2.4);
  vec3 col2 = flossTone(base, across2, ridge2);
  vec3 outCol = col1;
  float dAll = dist1;
  if (dist2 < dist1) {
    outCol = col2;
    dAll = dist2;
  }
  float pop = smoothstep(0.45, 0.80, lt) * (1.0 - smoothstep(0.80, 1.0, lt));
  outCol *= 1.0 + 0.55 * pop;
  float s = p_sheen;
  float coord = (uv.x * 0.5 + 0.5) * 0.75 + (0.5 - uv.y * 0.5) * 0.35;
  float band = step(0.0, s) * (1.0 - smoothstep(0.0, 0.15, abs(coord - (s * 1.45 - 0.22))));
  outCol *= 1.0 + 0.75 * p_gleam * band;
  return vec4(outCol, fillw(dAll, R * cellP) * step(0.0001, lt));
}`,
});

/** A slender sewing needle pointing down, with an eye slot near the top and a bright blade. */
export const embroiderNeedle = defineShape({
  name: 'embroider-needle',
  about: 'A slim steel sewing needle pointing down with an eye near its top, a bright glint on the blade and a rim around the eye.',
  params: { glint: 0.6 },
  glsl: `vec4 shape(vec2 uv) {
  float t = clamp((uv.y + 0.84) / 1.68, 0.0, 1.0);
  float hw = 0.05 + 0.6 * pow(t, 0.55);
  hw *= 1.0 - 0.55 * smoothstep(0.88, 1.0, t);
  float d = max(abs(uv.x) - hw, max(-0.86 - uv.y, uv.y - 0.86));
  float shade = clamp((hw - abs(uv.x)) / max(hw, 0.001), 0.0, 1.0);
  vec3 col = mix(c1, c0, 0.18 + 0.82 * smoothstep(0.0, 0.75, shade));
  float streak = 1.0 - smoothstep(0.0, 0.16, abs(uv.x + hw * 0.32));
  col = mix(col, c0, 0.55 * streak);
  float gl = 1.0 - smoothstep(0.0, 0.22, abs(uv.y - 0.02));
  col = mix(col, c0, 0.40 * p_glint * gl);
  vec2 ep = uv - vec2(0.0, 0.46);
  float dEye = length(ep / vec2(0.2, 0.15)) - 1.0;
  col = mix(col, c2, 0.55 * (1.0 - smoothstep(0.0, 0.35, dEye)));
  float a = fillw(d, 0.35) * (1.0 - fillw(dEye, 0.2));
  return vec4(inked(col, d), a);
}`,
});
