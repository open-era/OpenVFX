// Shapes for ambient.romani: a violin bow's hair, and the string it rests on.
import { defineShape } from '../core/define.ts';

/**
 * A bow seen from the side: a band of horsehair in strands, with the thin stick above it, and a lamp's sheen lying
 * across the hair at one place. Everything is measured in units (the quad's `SIZE`), so a longer or thicker bow keeps
 * its proportions however the quad is sized. c0 and c1 alternate between strands, c2 is the sheen.
 */
export const bowHair = defineShape({
  name: 'bow-hair',
  about: 'A band of horsehair strands under a thin bow stick, with a lamp sheen. len, thick and sheenW are in units from the centre; sheen is where the lamp lights the hair, in units along it.',
  params: { len: 1.6, thick: 0.18, strands: 6, sheen: 0, sheenW: 0.5, shine: 0.8, gap: 0.1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float k = 1.0 / SIZE.y;
  float hard = step(EDGE, 0.2);
  // One screen pixel in units: a strand is never drawn thinner than two of them (fewer, broader strands instead).
  float px = max(PIXEL * SIZE.y, 0.7071 * length(fwidth(q)));
  float h = max(p_thick, 1e-3);
  float count = max(1.0, min(p_strands, floor(h / max(px, 1e-4))));
  vec2 e = vec2(abs(q.x) - p_len, abs(q.y) - h);
  float dh = length(max(e, 0.0)) + min(max(e.x, e.y), 0.0);
  // The stick: a thin bar floating over the hair, as long as the hair.
  float sw = max(0.045, 1.5 * px);
  float ys = h + p_gap + sw;
  vec2 f2 = vec2(abs(q.x) - p_len, abs(q.y - ys) - sw);
  float ds = length(max(f2, 0.0)) + min(max(f2.x, f2.y), 0.0);
  // Strands run along the hair: each lane takes one of the two colours, a little in a different shade.
  float lane = floor((q.y / h * 0.5 + 0.5) * count);
  float pick = step(0.5, hash21(vec2(lane, 3.0)));
  vec3 hair = mix(c0, c1, pick * mix(0.9, 1.0, hard));
  float lit = exp(-pow(abs((q.x - p_sheen) / max(p_sheenW, 0.05)), 2.0));
  lit = mix(lit, step(0.5, lit), hard) * p_shine;
  hair = mix(hair, c2, clamp(lit, 0.0, 1.0));
  float onStick = step(ds, dh);
  vec3 rgb = mix(hair, mix(c1, c2, 0.25), onStick);
  float d = min(dh, ds) * k;
  return vec4(inked(rgb, d), fillw(d, 0.5));
}`,
});

/** A thin vertical string, drawn at least one art pixel wide. len is its half-length and width its thickness, in units. */
export const bowString = defineShape({
  name: 'bow-string',
  about: 'A thin vertical line: c0 with a glint of c1 near the middle. len and width are in units.',
  params: { len: 1.2, width: 0.05, glint: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float k = 1.0 / SIZE.x;
  float px = max(PIXEL * SIZE.y, 0.7071 * length(fwidth(q)));
  float w = max(p_width * 0.5, 0.75 * px);
  float d = max(abs(q.x) - w, abs(q.y) - p_len) * k;
  float near = 1.0 - smoothstep(0.0, 0.8, abs(q.y));
  vec3 rgb = mix(c0, c1, near * p_glint);
  return vec4(rgb, fillw(d, 0.15));
}`,
});
