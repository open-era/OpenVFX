// Harbour shapes, seen from above on the quay: a crane's lattice boom (and the shadow it throws), and a shipping container.
import { defineShape } from '../core/define.ts';

/**
 * A gantry crane's boom: two chords joined by an X of braces, a short counter-jib behind the mast. The boom points along
 * `ang` from the quad's centre, which is the mast; turning it is done here (not by rotating the quad), so the quad
 * stays put and the boom never reaches past it.
 */
export const gantryBoom = defineShape({
  name: 'gantry-boom',
  about:
    'A lattice crane boom drawn from the quad centre, turned by ang (radians). c0 the chords, c1 the braces, c2 the joints ' +
    'and the top chord. tone darkens it all for a cast shadow (1 is the boom itself, 0.2 a deep shadow).',
  params: {
    /** Direction of the boom, in radians. */
    ang: 0,
    /** Reach of the boom and of the counter-jib behind the mast, as fractions of the quad's half-size. */
    len: 0.86,
    back: 0.24,
    /** Half-width of the lattice and half-thickness of its members, as fractions of the quad's half-size. */
    tw: 0.06,
    chord: 0.011,
    /** Panels along the boom. Rounded to a whole number by the caller. */
    panels: 8,
    /** 1 draws the boom, toward 0 it is darkened to a shadow. */
    tone: 1,
  },
  glsl: `
vec4 shape(vec2 uv) {
  vec2 p = rot2(p_ang) * uv;
  float tot = p_len + p_back;
  float pw = tot / max(p_panels, 1.0);
  float f = fract((p.x + p_back) / pw);
  float oy = max(abs(p.y) - p_tw, 0.0);
  float ox = max(max(-p_back - p.x, p.x - p_len), 0.0);
  float out0 = length(vec2(oy, ox));
  float chordD = length(vec2(abs(abs(p.y) - p_tw), ox));
  float diag = min(abs(p.y - p_tw * (2.0 * f - 1.0)), abs(p.y + p_tw * (2.0 * f - 1.0))) / sqrt(1.0 + pow(abs(2.0 * p_tw / pw), 2.0));
  float braceD = length(vec2(diag, out0));
  float postD = length(vec2(min(f, 1.0 - f) * pw, out0));
  float node = length(vec2(min(f, 1.0 - f) * pw, abs(abs(p.y) - p_tw)));
  float other = min(braceD, postD);
  float dm = min(chordD, other) - p_chord;
  float dn = max(node - p_chord * 2.4, ox);
  float cover = max(fillw(dm, 0.03), fillw(dn, 0.03));
  float onChord = step(chordD, other);
  vec3 rgb = mix(c1, c0, onChord);
  rgb = mix(rgb, c2, onChord * step(0.0, p.y) * 0.65);
  rgb = mix(rgb, c2, step(dn, 0.0));
  rgb *= p_tone;
  return vec4(rgb, cover);
}`,
});

/** A shipping container seen from above, with ribs. */
export const crate = defineShape({
  name: 'crate',
  about: 'A container from above: c0 the roof, c1 its ribs and rim, c2 the bright edge of the door end. ribs is how many.',
  params: { ribs: 9, round: 0.1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 b = vec2(0.7, 0.7);
  float r = p_round;
  vec2 q = abs(uv) - b + r;
  float d = length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - r;
  float rib = step(0.5, fract(uv.x * p_ribs * 0.5 + 0.25)) * step(abs(uv.y), 0.5);
  vec3 rgb = mix(c0, c1, rib * 0.85);
  rgb = mix(rgb, c1, step(-0.1, d));
  rgb = mix(rgb, c2, step(0.58, -uv.x) * step(abs(uv.y), 0.56) * 0.8);
  return vec4(inked(rgb, d), fillw(d, 0.3));
}`,
});
