// A glass tube of ink, lying along x: the glass, the ink with its curved surface, a dark bead racing through it and
// the glowing wet film the ink leaves on the glass as the level drops. One shape draws all of them, one part at a
// time, so a game can recolour, dim or switch off each by name: the effect picks the part with the `see*` inputs.
//
// The quad is wide: pass `size: [halfWidth, halfHeight]`, with halfHeight = thickness / (2 * 0.56) and halfWidth =
// length / 2 + 0.44 * halfHeight (room for the glow). `half` is the tube's half-length in the quad's own units,
// where the quad is 2 high: length / 2 / halfHeight.
import { defineShape } from '../core/define.ts';

export const inkTube = defineShape({
  name: 'ink-tube',
  about:
    'A horizontal glass tube holding ink. c0 is the part\'s main colour (ink, glass tint, film), c1 its bright highlight, ' +
    'c2 its deep shade (ink edge, bead, end fittings). `half` is the tube half-length in quad-height units.',
  params: {
    half: 2.4,
    /** Ink level along the tube, 0 empty to 1 full, filling from the left end. */
    level: 0.8,
    /** The highest the ink stood a moment ago: the wet film reaches from the level up to here. */
    wetTop: 0.8,
    /** How wet and bright the film is, 0..1. Its thickness shrinks with it. */
    wet: 0,
    /** Bead position, 0 at the right end, 1 at the left. Under 0 there is no bead. */
    bead: -1,
    /** Bead size, 1 is as tall as half the bore. */
    beadSize: 1,
    /** Slosh of the ink surface, 0..1. */
    ripple: 0,
    /** Which part this layer draws: only the ones set to 1 are drawn. */
    seeTint: 0,
    seeInk: 0,
    seeWet: 0,
    seeBead: 0,
    seeGlass: 0,
    /** 1 draws with no see-through paint, for themes that have none (fx.look.solid > 0). */
    solid: 0,
  },
  glsl: `
vec4 inkOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  vec2 q = uv * vec2(ASPECT, 1.0);
  float R = 0.56;
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  // The glass wall: a pixel or two at least.
  float wall = max(0.22 * R, 1.6 * max(PIXEL, 0.7071 * length(fwidth(uv))));
  wall = min(wall, 0.5 * R);
  float Ri = R - wall;
  float xc = max(p_half - R, 0.0);
  vec2 a = vec2(max(abs(q.x) - xc, 0.0), q.y);
  float rad = length(a);
  float d = rad - R;      // outer glass edge
  float di = rad - Ri;    // inner bore
  float xlo = -xc - Ri;
  float xhi = xc + Ri;
  float lvl = clamp(p_level, 0.0, 1.0);
  float xl = mix(xlo, xhi, lvl);
  float yn = clamp(q.y / Ri, -1.0, 1.0);
  // The surface is a meniscus: the ink climbs the wall, and sloshes a little after a blow.
  float surf = xl + 0.3 * Ri * yn * yn + p_ripple * 0.16 * Ri * sin(q.y * 11.0 / Ri * 0.5 + T * 17.0) * (1.0 - 0.6 * yn * yn);
  float nz = sqrt(max(1.0 - yn * yn, 0.0));
  vec4 col = vec4(0.0);

  // The faint tint of the glass, soft themes only.
  if (p_seeTint > 0.5) {
    float ta = (1.0 - S) * fill(d) * (0.1 + 0.1 * (1.0 - nz));
    col = inkOver(vec4(c0, ta), col);
  }

  // The ink: shaded like a cylinder, a lit stripe along the top, a bright line on its surface.
  if (p_seeInk > 0.5) {
    float dInk = max(di, q.x - surf);
    vec3 body = mix(c2, c0, mix(smoothstep(-0.9, 0.45, yn), step(-0.15, yn), S));
    float stripe = mix(exp(-pow(abs((q.y - 0.5 * Ri) / (0.1 * Ri)), 2.0)), step(abs(q.y - 0.5 * Ri), max(0.1 * Ri, 0.7 * px)), S);
    body = mix(body, c1, 0.5 * stripe * step(q.x, surf - 0.2 * Ri));
    float dSurf = abs(q.x - (surf - 0.06 * Ri)) - max(0.05 * Ri, 0.6 * px);
    float sline = mix(fill(dSurf), step(dSurf, 0.0), S) * step(dInk, 0.0);
    body = mix(body, c1, 0.85 * sline);
    float inkD = dInk * max(1.0, 0.1 / max(wall, 1e-4));
    float ia = max(fill(dInk), (1.0 - S) * EDGE * 0.3 * halo(max(dInk, 0.0), 0.09));
    col = inkOver(vec4(inked(body, inkD), ia), col);
  }

  // The wet film: a bright skin left on the inner wall between the level and where the ink stood, thinning as it dries.
  if (p_seeWet > 0.5) {
    float xw = mix(xlo, xhi, clamp(p_wetTop, 0.0, 1.0));
    float tw = p_wet * 0.34 * Ri;
    float dFilm = max(max(di, -(di + tw)), max(surf - q.x, q.x - xw));
    float on = step(max(0.6 * px, 0.75 * PIXEL), tw) * step(1e-3, p_wet);
    float nearK = clamp((q.x - surf) / max(0.8 * Ri, 1e-3), 0.0, 1.0);
    vec3 fc = mix(c1, c0, smoothstep(0.0, 1.0, nearK));
    float fa = max(fill(dFilm), (1.0 - S) * EDGE * 0.3 * halo(max(dFilm, 0.0), 0.035 + 0.03 * p_wet) * step(q.x, xw) * step(surf, q.x));
    col = inkOver(vec4(inked(fc, dFilm * max(1.0, 0.1 / max(tw, 1e-4))), fa * on), col);
  }

  // The bead: a dark pellet with a bright rim and a wake of ink behind it (to its right, it runs left).
  if (p_seeBead > 0.5 && p_bead >= 0.0) {
    float xb = mix(xhi - 0.8 * Ri, xlo + 0.8 * Ri, clamp(p_bead, 0.0, 1.0));
    float bh = 0.64 * Ri * p_beadSize;
    float bl = 0.95 * Ri * p_beadSize;
    vec2 o = q - vec2(xb, 0.0);
    float db = (length(o / vec2(bl, bh)) - 1.0) * bh;
    float inBore = step(di, 0.0);
    // The wake: a tapering streak of the bead's colour behind it.
    float wl = 3.6 * Ri;
    float tt = clamp(o.x / wl, 0.0, 1.0);
    float ww = bh * 0.85 * (1.0 - tt) * (1.0 - tt);
    float dWake = max(max(abs(q.y) - ww, -o.x), o.x - wl);
    float wakeA = mix(fill(dWake) * 0.55, step(dWake, 0.0) * step(0.6 * px, ww), S);
    col = inkOver(vec4(c2 * 0.55, wakeA * inBore), col);
    float rim = smoothstep(-0.2 * bh, -0.02 * bh, db);
    vec3 bc = mix(c2 * 0.4, c1, mix(rim * 0.8, step(-0.3 * bh, db) * 0.9, S));
    float spot = length(o - vec2(-0.28 * bl, 0.3 * bh)) - 0.2 * bh;
    bc = mix(bc, c1, fill(spot) * 0.9);
    float ba = max(fill(db), (1.0 - S) * EDGE * 0.4 * halo(max(db, 0.0), 0.2 * bh));
    float inkB = db * max(1.0, 0.1 / max(bh, 1e-4));
    col = inkOver(vec4(inked(bc, inkB), ba * inBore), col);
  }

  // The glass in front: its wall, a long highlight, a short one below, and the metal fittings at both ends.
  if (p_seeGlass > 0.5) {
    float wallD = max(d, -di);
    float fit = step(xc - 0.35 * R, abs(q.x));
    float hiY = q.y - 0.62 * R;
    float hiD = max(abs(hiY) - max(0.045 * R, 0.5 * px), max(abs(q.x - 0.1 * xc) - 0.8 * xc, 0.0) - 0.0);
    float hi = mix(fill(hiD), step(hiD, 0.0), S) * step(di, 0.0) * (1.0 - fit);
    float lowY = q.y + 0.6 * R;
    float loD = max(abs(lowY) - max(0.03 * R, 0.4 * px), abs(q.x + 0.35 * xc) - 0.32 * xc);
    float lo = mix(fill(loD), step(loD, 0.0), S) * step(di, 0.0);
    vec3 wc = mix(c0, c2, fit);
    float aaW = 0.5 * fwidth(wallD) + 1e-5;
    float crisp = 1.0 - smoothstep(-aaW, aaW, wallD);
    float wa = mix(crisp * 0.8, crisp, max(S, fit));
    wa = max(wa, (1.0 - S) * EDGE * 0.3 * halo(max(d, 0.0), 0.1));
    float outD = d * max(1.0, 0.1 / max(wall, 1e-4));
    vec4 g = vec4(inked(wc, outD), wa);
    g = inkOver(vec4(c1, max(hi * 0.8, lo * 0.5)), g);
    col = inkOver(g, col);
  }
  return col;
}`,
});
