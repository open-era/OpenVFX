// Arcane shot shapes: an angular rune glyph left in the air behind a flying spell, and the elongated bolt head itself.
// Both shapes are original line-art built from simple signed distances; colours arrive as c0 (body), c1 (hot core) and
// c2 (outer glow and halo), never as literals, so every theme and recolour reaches them.
import { defineShape } from '../core/define.ts';

/**
 * One angular glowing rune symbol on a square quad, upright in local [-1, 1] coordinates.
 * `symbol` chooses one of eight distinct inscriptions (rounded); `weight` is the stroke half-width in uv units;
 * `heat` 0..1 blends the body towards the hot core colour; `halo` scales the soft outer glow (0 for none) and
 * `ring` the thin enclosing circle (0 for none). In soft themes the glow is a smooth halo; in flat themes the strokes
 * and ring are solid with the theme's ink outline, so nothing is a see-through ghost.
 */
export const runeGlyph = defineShape({
  name: 'rune-glyph',
  about: 'One angular glowing rune symbol with a hot inner stroke, a soft outer glow and a thin enclosing circle.',
  thin: '',
  params: { symbol: 0, weight: 0.095, heat: 0.5, halo: 1, ring: 0.65 },
  glsl: `float runeSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}

float runeSym(vec2 q, float g) {
  float d = 10.0;
  vec2 aq = abs(q);
  if (g < 0.5) {
    // Spire: a tall stem with a raised chevron and a low crossbar.
    d = min(d, runeSeg(q, vec2(0.0, -0.66), vec2(0.0, 0.66)));
    d = min(d, runeSeg(vec2(aq.x, q.y), vec2(0.0, 0.52), vec2(0.46, 0.12)));
    d = min(d, runeSeg(q, vec2(-0.34, -0.38), vec2(0.34, -0.38)));
  } else if (g < 1.5) {
    // Gate: twin uprights, a lintel and a downward V opening.
    d = min(d, runeSeg(q, vec2(-0.44, -0.66), vec2(-0.44, 0.66)));
    d = min(d, runeSeg(q, vec2(0.44, -0.66), vec2(0.44, 0.66)));
    d = min(d, runeSeg(q, vec2(-0.44, 0.46), vec2(0.44, 0.46)));
    d = min(d, runeSeg(q, vec2(-0.44, -0.32), vec2(0.0, 0.10)));
    d = min(d, runeSeg(q, vec2(0.44, -0.32), vec2(0.0, 0.10)));
  } else if (g < 2.5) {
    // Diamond: a tall lozenge cut by a waist bar.
    d = min(d, runeSeg(q, vec2(0.0, 0.66), vec2(0.48, 0.08)));
    d = min(d, runeSeg(q, vec2(0.48, 0.08), vec2(0.0, -0.66)));
    d = min(d, runeSeg(q, vec2(0.0, -0.66), vec2(-0.48, 0.08)));
    d = min(d, runeSeg(q, vec2(-0.48, 0.08), vec2(0.0, 0.66)));
    d = min(d, runeSeg(q, vec2(-0.28, 0.08), vec2(0.28, 0.08)));
  } else if (g < 3.5) {
    // Branch: a left stem throwing two ascending tines.
    d = min(d, runeSeg(q, vec2(-0.44, -0.66), vec2(-0.44, 0.66)));
    d = min(d, runeSeg(q, vec2(-0.44, 0.54), vec2(0.46, 0.16)));
    d = min(d, runeSeg(q, vec2(-0.44, 0.04), vec2(0.42, -0.44)));
    d = min(d, runeSeg(q, vec2(-0.44, -0.66), vec2(-0.04, -0.66)));
  } else if (g < 4.5) {
    // Eye: a pointed oval with a vertical slit.
    d = min(d, runeSeg(q, vec2(0.0, 0.58), vec2(0.52, 0.0)));
    d = min(d, runeSeg(q, vec2(0.52, 0.0), vec2(0.0, -0.58)));
    d = min(d, runeSeg(q, vec2(0.0, -0.58), vec2(-0.52, 0.0)));
    d = min(d, runeSeg(q, vec2(-0.52, 0.0), vec2(0.0, 0.58)));
    d = min(d, runeSeg(q, vec2(0.0, -0.28), vec2(0.0, 0.28)));
  } else if (g < 5.5) {
    // Hook: a right upright bending left into a slanted crown and a short foot.
    d = min(d, runeSeg(q, vec2(0.36, -0.66), vec2(0.36, 0.66)));
    d = min(d, runeSeg(q, vec2(0.36, 0.66), vec2(-0.46, 0.16)));
    d = min(d, runeSeg(q, vec2(-0.46, 0.16), vec2(-0.46, -0.36)));
    d = min(d, runeSeg(q, vec2(-0.46, -0.36), vec2(0.28, -0.36)));
  } else if (g < 6.5) {
    // Fangs: two nested downward chevrons.
    d = min(d, runeSeg(q, vec2(-0.50, -0.58), vec2(0.0, 0.64)));
    d = min(d, runeSeg(q, vec2(0.0, 0.64), vec2(0.50, -0.58)));
    d = min(d, runeSeg(q, vec2(-0.34, -0.12), vec2(0.0, 0.30)));
    d = min(d, runeSeg(q, vec2(0.0, 0.30), vec2(0.34, -0.12)));
  } else {
    // Coil: a squared spiral winding inward from the lower left.
    d = min(d, runeSeg(q, vec2(-0.46, -0.62), vec2(0.32, -0.62)));
    d = min(d, runeSeg(q, vec2(0.32, -0.62), vec2(0.32, 0.62)));
    d = min(d, runeSeg(q, vec2(0.32, 0.62), vec2(-0.30, 0.62)));
    d = min(d, runeSeg(q, vec2(-0.30, 0.62), vec2(-0.30, -0.12)));
    d = min(d, runeSeg(q, vec2(-0.30, -0.12), vec2(0.08, -0.12)));
  }
  return d;
}

vec4 shape(vec2 uv) {
  float g = floor(clamp(p_symbol, 0.0, 7.5) + 0.5);
  float d = runeSym(uv, g);
  float w = max(p_weight, 0.004);
  float soft = smoothstep(0.18, 0.42, EDGE);
  float heat = clamp(p_heat, 0.0, 1.0);
  float haloAmt = clamp(p_halo, 0.0, 1.5);
  // Glyph strokes: crisp in flat themes, with the theme's ink outline and a hot filament in soft ones.
  float lineA = stroke(d, w);
  float hotA = stroke(d, w * 0.55) * soft * (0.38 + 0.62 * heat);
  vec3 bodyCol = inked(mix(c0, c1, 0.58 * heat), abs(d) - w);
  vec3 lineCol = mix(bodyCol, c1, hotA);
  float glowA = halo(max(d - w * 0.55, 0.0), 0.22) * soft * haloAmt * (0.36 + 0.50 * heat);
  // Thin enclosing circle: solid in flat themes, softly lit in soft ones.
  float rr = length(uv);
  float ringMask = stroke(abs(rr - 0.85) - 0.013, 0.015);
  float ringSoft = ringMask * clamp(p_ring, 0.0, 1.0) * (0.42 + 0.30 * heat);
  float ringFlat = step(0.02, ringMask) * step(0.05, p_ring);
  float ringA = mix(ringFlat, ringSoft, soft);
  // Glyph over ring, both as straight alpha.
  float topA = max(lineA, glowA);
  vec3 topC = mix(c2, lineCol, clamp(lineA / max(topA, 1e-4), 0.0, 1.0));
  float outA = topA + ringA * (1.0 - topA);
  vec3 outC = (topC * topA + c2 * ringA * (1.0 - topA)) / max(outA, 1e-4);
  return vec4(outC, outA);
}`,
});

/**
 * The flying bolt head, pointing along +x: a long kite blade with a notched tail, a hot inner core and a soft forward
 * aura. `glow` scales the soft aura (0 for none), `heat` mixes the body towards the core colour from tail to tip and
 * `pulse` scales the flicker. Keep the quad larger than the blade (it spans uv x -0.52..0.58, y -0.48..0.48) so the
 * aura fades before the quad edge.
 */
export const runeBolt = defineShape({
  name: 'rune-bolt',
  about: 'An elongated kite-shaped bolt head with a notched tail, a hot inner core and a soft aura.',
  thin: '',
  params: { glow: 1, heat: 0.8, pulse: 1 },
  glsl: `float boltEdge(vec2 p, vec2 a, vec2 b) {
  vec2 e = b - a;
  vec2 pa = p - a;
  return -(e.x * pa.y - e.y * pa.x) / max(length(e), 1e-4);
}

vec4 shape(vec2 uv) {
  vec2 q = uv;
  // Outer blade: tip forward, broad shoulders, notched tail.
  vec2 t0 = vec2(0.58, 0.0);
  vec2 sp = vec2(0.04, 0.48);
  vec2 tk = vec2(-0.52, 0.0);
  vec2 sm = vec2(0.04, -0.48);
  float d = max(max(boltEdge(q, t0, sp), boltEdge(q, sp, tk)), max(boltEdge(q, tk, sm), boltEdge(q, sm, t0)));
  // Hot inner spearhead set toward the tip.
  vec2 i0 = vec2(0.44, 0.0);
  vec2 ip = vec2(0.06, 0.23);
  vec2 ik = vec2(-0.20, 0.0);
  vec2 im = vec2(0.06, -0.23);
  float di = max(max(boltEdge(q, i0, ip), boltEdge(q, ip, ik)), max(boltEdge(q, ik, im), boltEdge(q, im, i0)));
  float soft = smoothstep(0.18, 0.42, EDGE);
  float glowAmt = clamp(p_glow, 0.0, 1.5);
  float shimmer = 1.0 - 0.16 * clamp(p_pulse, 0.0, 2.0) * (0.5 + 0.5 * sin(T * 36.0 + SEED * 6.2831853));
  float heat = clamp(p_heat, 0.0, 1.0);
  float bodyA = fill(d);
  float coreA = fillw(di, 0.45);
  float haloA = halo(max(d, 0.0), 0.26) * soft * glowAmt * 0.56 * shimmer;
  vec3 bodyCol = inked(mix(c0, c1, clamp((q.x + 0.5) * 0.68, 0.0, 1.0) * heat), d);
  vec3 topC = mix(bodyCol, c1, coreA * (0.30 + 0.60 * heat));
  // Soft inner bloom around the hot core in soft themes only.
  float innerA = halo(max(di + 0.03, 0.0), 0.24) * soft * glowAmt * 0.26 * heat * shimmer;
  float topA = max(bodyA, innerA);
  vec3 litC = mix(c1, topC, clamp(bodyA / max(topA, 1e-4), 0.0, 1.0));
  float outA = topA + haloA * (1.0 - topA);
  vec3 outC = (litC * topA + c2 * haloA * (1.0 - topA)) / max(outA, 1e-4);
  return vec4(outC, outA);
}`,
});
