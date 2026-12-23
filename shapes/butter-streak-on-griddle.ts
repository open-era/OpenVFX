import { defineShape } from '../core/index.ts';

/** A flat iron griddle plate seen from slightly above the front: seasoned top, raised rim and a thick front lip. */
export const griddlePlate = defineShape({
  name: 'griddle-plate',
  about: 'A flat rectangular iron griddle seen from the front, with a seasoned top, a raised rim and a thick front lip.',
  params: { phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  // Square units across the plate, then taper the back for a gentle view from the front.
  vec2 a = vec2(uv.x * ASPECT, uv.y);
  vec2 q = vec2(a.x / (1.0 - 0.085 * a.y), a.y);
  float W = ASPECT * 0.86;
  float r = 0.105;
  vec2 bt = abs(q - vec2(0.0, 0.055)) - (vec2(W, 0.64) - r);
  float dTop = length(max(bt, 0.0)) + min(max(bt.x, bt.y), 0.0) - r;
  vec2 bl = abs(q - vec2(0.0, -0.70)) - (vec2(W, 0.125) - r);
  float dLip = length(max(bl, 0.0)) + min(max(bl.x, bl.y), 0.0) - r;
  float d = min(dTop, dLip);

  // Seasoned iron: mottled patina with a brushed grain, darker at the front corners.
  float patina = fbm(vec2(q.x * 1.4 + p_phase, q.y * 4.2 - p_phase * 0.6));
  float brushed = 0.5 + 0.5 * sin(q.y * 38.0 + 7.0 * patina + p_phase * 2.0);
  vec3 iron = c0 * (0.46 + 0.18 * patina);
  iron *= 0.90 + 0.10 * brushed;
  iron *= 0.90 + 0.10 * smoothstep(-0.8, 0.7, q.y);

  // Raised rim, a bright accent bead and an inner groove.
  float rim = smoothstep(-0.175, -0.012, dTop);
  vec3 top = mix(iron, mix(c1, c2, 0.68) * 0.88, 0.85 * rim);
  top = mix(top, c2, 0.72 * stroke(dTop + 0.105, 0.034));
  top = mix(top, c0 * 0.32, 0.60 * stroke(dTop + 0.215, 0.024));
  // Dark seam where the top face rolls over the thick front lip.
  top = mix(top, c0 * 0.26, 0.72 * (1.0 - smoothstep(-0.70, -0.30, q.y)) * smoothstep(-0.16, -0.03, dTop));

  // Front lip of the slab, a shade darker with a small highlight near its top edge.
  float lipT = smoothstep(-0.825, -0.575, q.y);
  vec3 lip = mix(c0 * 0.32, c0 * 0.52, lipT);
  lip = mix(lip, mix(c1, c2, 0.58) * 0.92, 0.68 * stroke(dLip + 0.045, 0.030) * smoothstep(-0.80, -0.63, q.y));

  vec3 col = mix(lip, top, fillw(dTop, 0.35));
  return vec4(inked(col, d * 0.95), fillw(d, 0.32));
}`,
});

/** A glossy golden smear of melted butter dragged across the griddle, with rippled sides and swipe ridges. */
export const butterStreak = defineShape({
  name: 'butter-streak',
  about: 'A glossy golden smear of melted butter dragged across a griddle, with rippled sides and swipe ridges.',
  params: { wipe: 1, ridges: 4, gloss: 1, phase: 0, bend: 0.1 },
  glsl: `vec4 shape(vec2 uv) {
  float L = ASPECT * 0.90;
  float g = clamp(p_wipe, 0.0, 1.0);
  float x0 = -L;
  float x1 = mix(x0, L, g);
  float tailR = 0.44;
  float room = max(x1 - x0, 0.0);
  float headR = min(mix(0.44, 0.68, smoothstep(0.0, 0.30, g)), room * 0.48);
  float xl = x0 + tailR;
  float xr = x1 - headR;
  float span = max(xr - xl, 0.001);
  float ax = uv.x * ASPECT;
  float cx = clamp(ax / L, -1.0, 1.0);
  // The smear bends a little off the straight.
  float uy = uv.y - p_bend * sin(cx * 1.9 + p_phase);
  float s = clamp((ax - xl) / span, 0.0, 1.0);
  // Scalloped edges along the dragged body, settling into the round caps at each end.
  float ends = smoothstep(0.0, 0.09, s) * smoothstep(0.0, 0.09, 1.0 - s);
  float wv = (0.085 * sin(s * 7.0 + p_phase) + 0.050 * sin(s * 13.0 - p_phase * 1.7 + 0.6)
            + 0.090 * (vnoise(vec2(s * 4.6 + p_phase, 2.3)) - 0.5)) * ends;
  float prof = mix(tailR, headR, smoothstep(0.0, 1.0, s)) * (1.0 + wv);
  float body = max(abs(uy) - prof, max(xl - ax, ax - xr));
  float dTail = length(vec2(ax - xl, uy)) - tailR;
  float dHead = length(vec2(ax - xr, uy)) - headR;
  float d = min(min(body, dTail), dHead);

  float yn = clamp(uy / max(prof, 0.06), -1.0, 1.0);
  // Swipe ridges: soft grooves and bright crests wandering along the length.
  float wander = 0.14 * sin(s * 5.0 + p_phase * 2.0);
  float ribs = 0.5 + 0.5 * cos((yn + wander) * p_ridges * 3.14159265 + 0.8 * sin(s * 3.5 + p_phase));
  float crest = smoothstep(0.52, 1.0, ribs);
  float valley = smoothstep(0.45, 0.98, 1.0 - ribs);
  // Wet amber body: deeper in the grooves, brighter on the ribs.
  vec3 wet = mix(c0, c1, 0.09 + 0.14 * (0.5 - 0.5 * yn) + 0.32 * valley);
  wet = mix(wet, mix(c0, c2, 0.10), 0.30 * crest);
  // The lower flank slopes into deeper shade.
  float under = smoothstep(0.35, 0.98, -yn);
  wet = mix(wet, mix(c1, c0, 0.30), 0.42 * under);
  // Thick meniscus at the edge and a bright bead just inside it.
  float rim = smoothstep(-0.15, -0.005, d) * fillw(d, 0.3);
  wet = mix(wet, c1 * 0.86, 0.42 * rim);
  float bead = stroke(d + 0.115, 0.032) * smoothstep(0.22, 0.75, 0.5 + 0.5 * cos((yn + wander) * 2.2));
  wet = mix(wet, c2, 0.50 * p_gloss * bead);
  // A milky reflection smeared along the upper flank.
  float pane = smoothstep(0.30, 0.70, yn) * (1.0 - smoothstep(0.82, 0.97, yn));
  pane *= smoothstep(0.55, 0.92, 0.5 + 0.5 * sin(s * 8.0 + p_phase * 2.4));
  wet = mix(wet, mix(c0, c2, 0.55), 0.22 * p_gloss * pane);
  // Tiny cooked bubbles caught in the film.
  vec2 gp = vec2(s * 11.0, uy * 4.2);
  vec2 cell = floor(gp);
  float rnd = hash21(cell + PLAY * 19.0);
  vec2 off = fract(gp) - 0.5 + 0.34 * (vec2(rnd, hash21(cell + 5.0)) - 0.5);
  float bub = max(0.0, 1.0 - length(off * vec2(1.0, 1.25)) / mix(0.10, 0.22, rnd)) * step(0.60, rnd);
  wet = mix(wet, c2, 0.42 * p_gloss * bub * fillw(d + 0.13, 0.3));
  return vec4(inked(wet, d * 0.48), fillw(d, 0.28));
}`,
});

/** A thick soft pat of butter at the leading end of the swipe, slumping and rounding as it melts. */
export const butterPat = defineShape({
  name: 'butter-pat',
  about: 'A thick rounded pat of butter with a glossy top slash and a deep amber skirt, slumping as it melts.',
  params: { melt: 0, tilt: 0, gloss: 1 },
  glsl: `float patBox(vec2 p, vec2 h, float r) {
  vec2 b = abs(p) - (h - r);
  return length(max(b, 0.0)) + min(max(b.x, b.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  vec2 q = rot2(p_tilt) * (uv * 1.18);
  float mel = clamp(p_melt, 0.0, 1.0);
  float r = mix(0.24, 0.60, mel);
  float hw = mix(0.68, 0.76, mel);
  float th = mix(0.18, 0.03, mel);
  float dSkirt = patBox(vec2(q.x, q.y + th), vec2(hw, hw * 0.86), r);
  float dFace = patBox(q - vec2(0.0, th), vec2(hw * 0.98, hw * 0.86), r);
  float d = min(dFace, dSkirt);
  // Top face: bright butter with a soft glossy slash and a beveled edge.
  vec3 face = mix(c0, c1, 0.12 + 0.22 * smoothstep(-0.35, 0.75, q.y));
  float slash = (1.0 - smoothstep(0.08, 0.30, abs(q.y - 0.30 * q.x - 0.10))) * (1.0 - smoothstep(0.28, 0.74, abs(q.x + 0.06)));
  face = mix(face, c2, 0.55 * p_gloss * slash);
  float bevel = smoothstep(-0.18, -0.02, dFace) * fillw(dFace, 0.22);
  face = mix(face, c2, 0.36 * p_gloss * bevel);
  // Front skirt: deeper amber with a soft lift along its upper ridge.
  vec3 skirt = mix(c0, c1, 0.42 + 0.24 * smoothstep(0.15, 0.9, q.y + th));
  skirt = mix(skirt, c2, 0.22 * p_gloss * smoothstep(-0.74, -0.54, q.y + th));
  vec3 col = mix(skirt, face, fillw(dFace, 0.18));
  return vec4(inked(col, d * 0.45), fillw(d, 0.26));
}`,
});

/** A sliding reflection on the wet butter: a soft glossy pill, a thinner inner streak and a hot glint. */
export const butterSheen = defineShape({
  name: 'butter-sheen',
  about: 'A sliding glossy reflection on wet butter: a soft pill of light, a thinner inner streak and a hot glint.',
  params: { tilt: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = rot2(p_tilt) * uv;
  // Broad soft sheet of reflected light.
  vec2 a = q * vec2(1.0, 2.25);
  float outer = length(a) - 0.66;
  // A narrower inner reflection crossing below the first.
  vec2 b = (q - vec2(0.06, -0.42)) * vec2(1.0, 3.4);
  float inner = length(b) - 0.54;
  // Hot pinpoint where the glare peaks.
  vec2 gp = (q - vec2(0.18, 0.10)) * vec2(1.0, 1.7);
  float glint = length(gp) - 0.14;
  float outerM = fillw(outer, 0.32);
  float innerM = fillw(inner, 0.24);
  float glintM = fillw(glint, 0.12);
  float cover = max(outerM, innerM);
  vec3 col = mix(c1, c0, 0.42 + 0.50 * innerM);
  col = mix(col, c2, 0.30 * glintM);
  return vec4(col, cover);
}`,
});
