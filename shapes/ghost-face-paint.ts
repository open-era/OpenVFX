// Shapes for the ghostly visage pushing out of a painted wall: the thick paint film that tears open,
// the pale spectral face revealed in the tear, and the vapour that seeps around it.
import { defineShape } from '../core/define.ts';

/** Thick wet paint skin with a ragged tear opening cut out of it, in effect units (reads SIZE). */
export const paintSkin = defineShape({
  name: 'paint-skin',
  about: 'A thick glossy painted swatch whose film tears open in a ragged opening with a folded paint lip.',
  params: { face: 0.9, open: 0, ragged: 0.55, grain: 0.85, sheen: 0.55, salt: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 w = uv * SIZE;
  // Hand-painted swatch: wavy painted edge and softly rounded corners.
  float edgeN = fbm(w * 1.9 + vec2(p_salt * 5.3, 1.7));
  vec2 c = abs(w) - (SIZE - vec2(0.27));
  float dPanel = length(max(c, 0.0)) - 0.14 + 0.05 * (edgeN - 0.5);

  // Thick wet coat: broad palette-knife smears, impasto ridges and fine tooth.
  float sweep = fbm(vec2(w.x * 0.95 + w.y * 0.22, w.y * 2.2) + vec2(p_salt * 3.1, 0.4));
  float smear = fbm(vec2(w.x * 2.7 - w.y * 0.55, w.y * 0.8) + vec2(4.2, p_salt * 2.3));
  float stipple = vnoise(w * 21.0 + p_salt * 9.0);
  float ridge = 0.5 + 0.5 * sin((w.x * 0.7 + w.y * 2.2) * 8.0 + 5.5 * sweep + 2.2 * smear);
  float coat = 0.42 * (sweep - 0.5) + 0.30 * (smear - 0.5) + 0.15 * (stipple - 0.5) + 0.13 * (ridge - 0.5);
  vec3 paint = mix(c1, c0, clamp(0.56 + p_grain * 1.55 * coat, 0.0, 1.0));
  // Wet gloss patches sweeping across the film.
  float gloss = smoothstep(0.42, 0.86, fbm(vec2(w.x * 0.62 - w.y * 1.35, w.y * 0.85 + 4.3) + p_salt));
  paint = mix(paint, c2, gloss * p_sheen * 0.78);
  paint = mix(paint, c1 * 0.72, smoothstep(SIZE.y * 0.35, SIZE.y, -w.y) * 0.45);

  // Ragged tear opening in the paint film, measured in face-radius units.
  vec2 h = w / max(p_face, 0.15);
  float ang = atan(h.y, h.x);
  float bump = fbm(vec2(cos(ang) * 2.2, sin(ang) * 2.2) + vec2(p_salt * 6.1, 2.3));
  float fine = vnoise(vec2(ang * 3.4, p_salt * 4.1));
  float rz = mix(0.20, 1.04, p_open) + p_ragged * p_open * (0.26 * (bump - 0.36) + 0.11 * (fine - 0.5));
  float dTear = (length(h / vec2(0.75, 1.05)) - rz) * 0.75 * p_face;

  // Lifted film shadow ringed around the tear.
  float ring = 1.0 - smoothstep(0.0, 0.62 * p_face, max(dTear, 0.0));
  paint = mix(paint, paint * 0.70, ring * 0.62 * p_open);

  // Folded paint lip curling back from the torn edge, lit from above.
  float rimW = p_face * (0.11 + 0.075 * p_ragged);
  float lip = clamp(fillw((dTear - rimW) * 3.2, 0.35) - fillw(dTear * 3.2, 0.35), 0.0, 1.0) * p_open;
  float lit = clamp(0.5 + 0.5 * h.y / max(length(h), 0.001), 0.0, 1.0);
  vec3 lipCol = mix(c1 * 0.58, c2, lit * 0.85 + 0.10);
  paint = mix(paint, lipCol, lip * 0.92);
  float crease = clamp(fillw((dTear - 0.026 * p_face) * 6.0, 0.25) - fillw(dTear * 6.0, 0.25), 0.0, 1.0) * p_open;
  paint = mix(paint, c1 * 0.42, crease * 0.85);

  // The film covers the swatch outside the tear; inside the tear it is cut away.
  float dFilm = max(dPanel, -dTear);
  float cover = fillw(dFilm * 3.2, 0.45);
  return vec4(inked(paint, dFilm * 1.6), cover);
}`,
});

/** A pale spectral face surfacing: skull, hollow sockets, brows, nose, wailing mouth and frayed wisps. */
export const ghostVisage = defineShape({
  name: 'ghost-visage',
  about: 'A pale ghostly face with hollow glowing eyes and an open wailing mouth that frays into wisps.',
  params: { reveal: 1, wail: 0.65, fray: 0.3, salt: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float grow = mix(0.60, 1.0, clamp(p_reveal, 0.0, 1.0));
  vec2 q = uv / (0.68 * grow);
  float ax = abs(q.x);
  vec2 sp = vec2(p_salt * 13.7, 4.3);

  // Tapered skull: broad cranium narrowing to a small rounded chin.
  float jaw = 1.0 - smoothstep(-0.94, 0.18, q.y);
  float hw = mix(0.60, 0.29, jaw * jaw);
  float dHead = (length(vec2(q.x / hw, (q.y - 0.02) / 0.90)) - 1.0) * 0.58;

  // Frayed ghost edge: noise eats the outline, mostly toward the jaw.
  float wisp = fbm(vec2(q.x * 4.6, (q.y + 0.15) * 2.5) + sp);
  float low = clamp(1.0 - smoothstep(-0.85, 0.30, q.y), 0.0, 1.0);
  float cut = dHead + p_fray * (0.95 * (wisp - 0.44) * (0.40 + 0.60 * low) + 0.06);
  // Trailing wisps hanging under the chin.
  float tend = 0.62 * vnoise(vec2(q.x * 8.5 + sp.x, 1.3)) + 0.38 * vnoise(vec2(q.x * 19.0 + sp.x * 2.0, 6.1));
  float dStrand = max(abs(q.x) - 0.36, max(q.y + 0.86, -q.y - 0.94 - 0.55 * p_fray * tend)) * 1.5;
  float strandA = fillw(dStrand * 2.2, 0.7) * smoothstep(0.04, 0.28, p_fray);
  float cover = clamp(max(fillw(cut * 1.5, 0.9), strandA), 0.0, 1.0);

  // Pale spectral flesh with deeper hollows.
  float look = smoothstep(0.25, 0.85, clamp(p_reveal, 0.0, 1.0));
  vec3 rgb = mix(c1, c0, clamp(0.58 - 0.38 * ax + 0.26 * q.y + 0.16 * (wisp - 0.5), 0.0, 1.0));

  // Eye sockets: deep hollows with a small pale glint and a faint spectral rim.
  vec2 ey = vec2(ax - 0.25, q.y - 0.12 - 0.075 * (ax - 0.25));
  float dEye = (length(ey / vec2(0.178, 0.104)) - 1.0) * 0.088;
  float eye = fillw(dEye * 3.4, 0.25) * (0.35 + 0.65 * look);
  rgb = mix(rgb, c1 * 0.30, eye * 0.96);
  rgb = mix(rgb, c2, EDGE * 0.35 * halo(max(dEye * 3.4, 0.0) * 1.7, 0.55) * look * 0.6);
  float glint = fillw((length(vec2(ax - 0.248, q.y - 0.112)) - 0.028) * 5.5, 0.2) * look;
  rgb = mix(rgb, mix(c0, c2, 0.30), glint * 0.95);
  // Heavy upper lid shadow.
  float lid = fillw(max(abs(q.y - 0.235 + 0.05 * (ax - 0.25)) - 0.020, ax - 0.47) * 3.0, 0.2) * look;
  rgb = mix(rgb, c1 * 0.56, lid * 0.75);
  // Raised cheekbone catching the light under each socket.
  float bone = fillw((length(vec2((ax - 0.30) / 0.19, (q.y + 0.09) / 0.10)) - 1.0) * 3.0, 0.3) * look;
  rgb = mix(rgb, c0, bone * 0.22);

  // Arched brow ridges.
  float bx = ax - 0.27;
  float browY = 0.285 + 0.095 * bx - 0.52 * bx * bx;
  float brow = fillw(max(abs(q.y - browY) - 0.024, ax - 0.52) * 3.0, 0.2) * look;
  rgb = mix(rgb, c1 * 0.52, brow * 0.85);

  // Nose bridge lit on the crest, shaded along the side, with small nostrils.
  float nW = 0.072 + 0.032 * clamp((0.14 - q.y) / 0.36, 0.0, 1.0);
  float nSpan = max(q.y - 0.15, -q.y - 0.235);
  float bridge = fillw((abs(q.x) - nW) * 3.0, 0.25) * fillw(nSpan * 3.0, 0.25);
  rgb = mix(rgb, c0, bridge * 0.55 * look);
  float side = fillw((abs(abs(q.x) - nW - 0.045) - 0.03) * 3.0, 0.25) * fillw((nSpan + 0.02) * 3.0, 0.25);
  rgb = mix(rgb, c1 * 0.72, side * 0.6 * look);
  float nostril = fillw((length(vec2(ax - 0.073, (q.y + 0.238) * 1.75)) - 0.034) * 4.5, 0.2) * look;
  rgb = mix(rgb, c1 * 0.45, nostril * 0.85);

  // Hollow cheeks and temples.
  float cheek = fillw((abs(q.y + 0.30 + 0.55 * (ax - 0.42)) - 0.065) * 2.8, 0.3) * fillw((abs(ax - 0.42) - 0.12) * 2.8, 0.3);
  rgb = mix(rgb, c1 * 0.80, cheek * 0.42 * look);

  // Wailing mouth: dark opening ringed by pale lips.
  float mW = 0.15 + 0.06 * clamp(p_wail, 0.0, 1.4);
  float mH = 0.022 + 0.16 * clamp(p_wail, 0.0, 1.4);
  float my = -0.50;
  float dM = (length(vec2(q.x / mW, (q.y - my) / mH)) - 1.0) * mW;
  float mouth = fillw(dM * 2.6, 0.28) * look;
  rgb = mix(rgb, c1 * 0.30, mouth * 0.95);
  float lips = clamp(fillw((dM * 2.6 - 0.13) * 2.0, 0.26) - fillw(dM * 2.6 * 2.0, 0.26), 0.0, 1.0) * look;
  rgb = mix(rgb, mix(c2, c0, 0.40), lips * 0.9);

  // Bright crown of the forehead.
  float crown = fillw((length(vec2(q.x / 0.34, (q.y - 0.66) / 0.21)) - 1.0) * 3.0, 0.3) * look;
  rgb = mix(rgb, c0, crown * 0.32);

  // Outline the silhouette in flat themes; soft glow around it in soft themes.
  float sil = min(cut * 1.6, dStrand * 2.2);
  vec3 col = inked(rgb, sil);
  float glowA = EDGE * 0.6 * halo(max(cut, 0.0) * 1.25, 0.44) * (0.65 + 0.35 * wisp);
  col = mix(c2, col, cover);
  return vec4(col, clamp(max(cover, glowA), 0.0, 1.0));
}`,
});

/** A ring of pale vapour with a clearer centre, for the mist that seeps out around the face. */
export const ghostMist = defineShape({
  name: 'ghost-mist',
  about: 'Ragged ring of drifting vapour with a clear centre so the face behind stays readable.',
  params: { salt: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv * vec2(0.86, 0.82));
  float drift = U * 1.4;
  float n = fbm(vec2(uv.x * 2.4 + p_salt * 3.7, uv.y * 2.1 - drift) + vec2(0.0, p_salt));
  float n2 = vnoise(vec2(uv.x * 5.5 - p_salt * 2.0, uv.y * 4.2 + drift * 1.6));
  float rad = r + 0.42 * (n - 0.5) + 0.18 * (n2 - 0.5);
  float env = 1.0 - smoothstep(0.62, 0.90, r);
  float outer = fillw((rad - 0.88) * 2.6, 0.7) * env;
  float inner = fillw((0.30 - rad) * 2.6, 0.7);
  float veil = clamp(outer - inner, 0.0, 1.0);
  float haze = EDGE * 0.55 * halo(max(rad - 0.55, 0.0) * 1.8, 0.62) * (0.55 + 0.45 * n2) * env;
  float tone = clamp(0.35 + 0.85 * n + 0.35 * (n2 - 0.5), 0.0, 1.0);
  float bodyMix = clamp(0.72 + 0.5 * (n2 - 0.3), 0.0, 1.0);
  vec3 rgb = mix(c0, mix(c1, c2, tone), bodyMix);
  float a = max(veil, haze);
  return vec4(inked(rgb, (rad - 0.88) * 2.0), clamp(a, 0.0, 1.0));
}`,
});
