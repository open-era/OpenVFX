// Cell division, drawn as two shapes that share one picture: `cellMembrane` is the nucleus wall, which breaks into
// dashes and falls away, and `cellChromosomes` is the chromatin inside, loose wavy strands that shorten, thicken and
// gather into stubby X-shaped rods. An X is two arms crossing at a narrow waist (the centromere), and each arm
// carries coil bands that show as the rod condenses.
//
// Both read positions in uv (the quad is -1..1), so the picture scales with the layer. Neither reads SEED, so a
// play looks the same on any restart; the scatter of the rods comes from PLAY. Nothing is see-through: every edge is
// a fill, so flat themes show no ghost.
import { defineShape } from '../core/define.ts';

/** The nucleus wall. A ring that opens into dashes as `dissolve` goes 0 to 1, then is gone. c0 the wall, c1 its inner edge. */
export const cellMembrane = defineShape({
  name: 'cell-membrane',
  about: 'A nucleus wall: a ring that breaks into dashes and thins away as dissolve rises from 0 to 1. c0 wall, c1 inner edge.',
  params: {
    radius: 0.8,
    width: 0.06,
    /** 0 a whole ring, 1 gone. */
    dissolve: 0,
    /** Dashes it breaks into. */
    dashes: 13,
    /** Turn of the dash pattern, in turns. */
    turn: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float turns = atan(uv.y, uv.x) / 6.2831853 + p_turn;
  float cell = fract(turns * p_dashes);
  // Distance across a dash along the ring: negative inside the dash, growing as the dash shortens.
  float arc = 6.2831853 * p_radius / max(p_dashes, 1.0) * 0.5;
  float along = (abs(cell - 0.5) * 2.0 - (1.0 - p_dissolve)) * arc;
  float w = p_width * (1.0 - 0.7 * p_dissolve);
  float across = abs(r - p_radius) - w * 0.5;
  float d = max(across, along);
  // Thin the ink with the wall: on a thin ring it would be all ink.
  float inkD = d * max(1.0, 0.12 / max(w, 1e-4));
  vec3 col = mix(c1, c0, clamp((r - p_radius) / max(w, 1e-4) + 0.5, 0.0, 1.0));
  return vec4(inked(col, inkD), fill(d) * step(0.003, w));
}`,
});

/**
 * Chromosomes. Up to eight rods, each two arms crossing at a waist. At cond 0 the arms are long, thin and wavy, the
 * rods scattered inside the nucleus; at cond 1 they are short, thick and stripy, gathered in a cluster at the middle.
 * c0 the rod, c1 its coil bands, c2 the waist and the tips.
 */
export const cellChromosomes = defineShape({
  name: 'cell-chromosomes',
  about: 'Loose chromatin strands that condense into stubby X-shaped rods with coil bands and a pinched waist. cond runs 0 loose to 1 condensed. c0 rod, c1 bands, c2 waist and tips.',
  params: {
    /** How far the strands have condensed, 0 loose to 1 rods. */
    cond: 0,
    /** Rods, 1 to 8. Rounded. */
    count: 6,
    /** Index in the shared scatter, one rod per spatial layer. */
    rod: 0,
    /** Coil bands along each arm. */
    coil: 5,
    /** Half the angle between the two arms of a rod, in radians. */
    spread: 0.5,
    /** Thickness of a condensed rod, 1 usual. */
    fat: 1,
    /** How wavy the loose strands are, 1 usual. */
    loose: 1,
    /** How fast the loose strands writhe; 0 holds them still. */
    wob: 1,
    /** A share of every thickness; a flat theme thins a fading layer through it. */
    width: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float cnt = clamp(floor(p_count + 0.5), 1.0, 8.0);
  float c = clamp(p_cond, 0.0, 1.0);
  float ce = c * c * (3.0 - 2.0 * c);
  float bestD = 1.0;
  vec3 bestCol = c0;
  float bestW = 0.05;
  {
    float fi = p_rod;
    float h1 = hash21(vec2(fi, 3.0 + PLAY * 17.0));
    float h2 = hash21(vec2(fi, 9.0 + PLAY * 17.0));
    float h3 = hash21(vec2(fi, 14.0 + PLAY * 17.0));
    float ang = 6.2831853 * (fi / cnt + 0.1 * h1);
    vec2 loosePos = vec2(cos(ang), sin(ang)) * (0.3 + 0.26 * h2);
    loosePos += 0.045 * p_wob * vec2(sin(T * 1.3 + fi * 2.1), cos(T * 1.1 + fi * 1.3));
    float ga = fi * 2.399963 + 0.6;
    vec2 finalPos = vec2(cos(ga), sin(ga)) * 0.72 * sqrt((fi + 0.5) / cnt);
    vec2 pos = mix(loosePos, finalPos, ce);
    float th = (h3 - 0.5) * 3.1415927 + 0.4 * (1.0 - ce) * sin(T * 0.7 * p_wob + fi);
    vec2 l = rot2(-th) * (uv - pos);
    float L = mix(0.34, 0.15, ce);
    float w = mix(0.04, 0.068 * p_fat, ce) * p_width;
    for (int a = 0; a < 2; a++) {
      float sg = a == 0 ? 1.0 : -1.0;
      float al = p_spread * sg;
      vec2 dir = vec2(cos(al), sin(al));
      vec2 nrm = vec2(-dir.y, dir.x);
      float s = dot(l, dir);
      float n = dot(l, nrm);
      n += (1.0 - ce) * 0.06 * p_loose * sin(s * 11.0 + fi * 1.7 + (a == 0 ? 0.0 : 2.0) + T * 2.2 * p_wob);
      float sc = clamp(s, -L, L);
      // The waist: the arms pinch where they cross.
      float rr = w * (0.45 + 0.55 * smoothstep(0.0, 0.5 * L, abs(sc)));
      float d = length(vec2(s - sc, n)) - rr;
      if (d < bestD) {
        bestD = d;
        bestW = rr;
        float band = 0.5 + 0.5 * cos(sc / L * 3.1415927 * p_coil);
        vec3 col = mix(c0, c1, ce * smoothstep(0.35, 0.65, band));
        col = mix(col, c2, ce * (1.0 - smoothstep(0.0, 0.05, abs(sc))) * 0.9);
        col = mix(col, c2, smoothstep(0.78, 0.95, abs(sc) / L) * 0.85);
        bestCol = col;
      }
    }
  }
  float inkD = bestD * max(1.0, 0.1 / max(bestW, 1e-4));
  return vec4(inked(bestCol, inkD), fillw(bestD, 0.12));
}`,
});
