// Shapes for stone that wakes: hairline cracks that run out of a hollow and a rune that sits in it.
import { defineShape } from '../core/define.ts';

/**
 * Cracks running out from the middle of the quad, each a kinked line with one side branch. `reach` 0..1 is how far
 * the longest crack has run, as a share of the quad's half-size, and `start` is where they leave (the rim of the
 * hollow they come out of). c0 is the light in the body of a crack, c1 the hot light at its root and c2 the
 * cooler light at its far tip. Count the cracks with `cracks` (up to 8); `tilt` turns the whole star.
 */
export const stoneCracks = defineShape({
  name: 'earth-golems-stone-cracks',
  about: 'Kinked hairline cracks with side branches running outward from a hollow; reach grows them, c1 is hot at the root and c2 cool at the tips.',
  params: { reach: 0.9, start: 0.25, cracks: 5, width: 0.05, jag: 1, tilt: 0, bloom: 1, hot: 1 },
  thin: 'width',
  glsl: `// A corner every 1/5 along a crack, between random values in -1..1.
float crackKink(float x, float s) {
  float i = floor(x);
  return mix(hash21(vec2(i, s)), hash21(vec2(i + 1.0, s)), x - i) * 2.0 - 1.0;
}
// Sideways offset of crack number k, s along it (0 at its root): wanders a little more the further it goes.
float crackSide(float s, float k, float jag) {
  float w = min(1.0, s * 6.0);
  return w * jag * 0.075 * (crackKink(s * 5.0, k * 7.31 + 1.0 + PLAY * 31.0) + 0.4 * crackKink(s * 13.0, k * 3.17 + 9.0 + PLAY * 17.0));
}
float crackSeg(vec2 p, float len, float k, float jag, float w, out float tt) {
  tt = clamp(p.x, 0.0, len);
  float s = tt / max(len, 1e-4);
  float off = crackSide(s, k, jag) * len * 2.6;
  // The line's sideways slope inflates the distance a little; 0.7 keeps the stroke an even width.
  return length(vec2(p.x - tt, p.y - off)) * 0.7 - w;
}
vec4 shape(vec2 uv) {
  float r = length(uv);
  float best = 9.0;
  float where = 0.0;
  float span = max(p_reach - p_start, 0.001);
  float px = max(PIXEL, 0.6 * length(fwidth(uv)));
  for (int i = 0; i < 8; i++) {
    float k = float(i);
    float on = step(k + 0.5, p_cracks);
    float h = hash21(vec2(k + 1.0, 4.0 + PLAY * 23.0));
    float h2 = hash21(vec2(k + 5.0, 11.0 + PLAY * 7.0));
    // Evenly spread round the circle with a little disorder, so no two cracks are the same.
    float ang = (k + 0.7 * (h - 0.5)) / max(p_cracks, 1.0) * 6.2831853 + p_tilt + PLAY * 6.2831853;
    vec2 q = rot2(ang) * uv - vec2(p_start, 0.0);
    float len = span * (0.55 + 0.45 * h2);
    float w = max(p_width * 0.5, 0.75 * px);
    float tt;
    float d = crackSeg(q, len, k, p_jag, w * 1.0, tt);
    // Tapers to a hairline at the tip.
    float tip = tt / max(len, 1e-4);
    d = d + w * 0.65 * tip;
    // One branch, leaving the crack a third of the way along, once the crack has run past that.
    float bt = 0.38 * len;
    float bOn = step(bt, len * 0.999);
    vec2 root = vec2(bt, crackSide(0.38, k, p_jag) * len * 2.6);
    float bAng = (h > 0.5 ? 1.0 : -1.0) * (0.65 + 0.35 * h2);
    vec2 qb = rot2(bAng) * (q - root);
    float bl = 0.5 * len;
    float tb;
    float db = crackSeg(qb, bl, k + 10.0, p_jag * 0.8, w * 0.6, tb) + w * 0.4 * (tb / max(bl, 1e-4));
    db = mix(9.0, db, bOn);
    float dk = min(d, db);
    dk = mix(9.0, dk, on);
    if (dk < best) { best = dk; where = clamp((tt + p_start) / max(p_reach, 0.001), 0.0, 1.0); }
  }
  // Hot at the root where the light leaves the hollow, cooler towards the tips.
  float heat = (1.0 - where) * p_hot;
  vec3 body = mix(c0, c2, smoothstep(0.5, 0.95, where));
  body = mix(body, c1, clamp(heat * heat * 1.1, 0.0, 1.0) * 0.9);
  float a = max(fill(best), EDGE * 0.32 * p_bloom * halo(max(best, 0.0), p_width * 1.2 + 0.015));
  // The theme's outline is a share of the whole quad, so on a hairline it would be all ink: leave it off.
  return vec4(body, a);
}`,
});

/**
 * A hollow's rim with a rune inside it. `kind` picks the rune (0 a trident, 1 a diamond cross, 2 a hooked arrow,
 * 3 a ring and bar), `radius` is the rim and `width` the stroke, both as shares of the quad. c0 is the rune, c1 the
 * rim and the glow round it, c2 the warm inner light.
 */
export const stoneRune = defineShape({
  name: 'stone-rune',
  about: 'A round hollow rim with a bright rune strokes inside it; kind picks one of four runes. c0 rune, c1 rim, c2 inner light.',
  params: { radius: 0.8, width: 0.1, kind: 0, rim: 1, bloom: 1, fillIn: 0.25 },
  thin: 'width',
  glsl: `float runeSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  return length(pa - ba * clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0));
}
vec4 shape(vec2 uv) {
  float r = length(uv);
  float px = max(PIXEL, 0.6 * length(fwidth(uv)));
  float w = max(p_width * 0.5, 0.8 * px);
  float R = p_radius;
  // The rim of the hollow.
  float dRim = abs(r - R) - w * 0.8 * p_rim;
  vec2 q = uv / R;
  // The four runes, in the unit circle.
  float d0 = min(runeSeg(q, vec2(0.0, -0.62), vec2(0.0, 0.62)), min(runeSeg(q, vec2(0.0, 0.05), vec2(-0.5, 0.55)), runeSeg(q, vec2(0.0, 0.05), vec2(0.5, 0.55))));
  float d1 = min(min(runeSeg(q, vec2(0.0, 0.58), vec2(0.42, 0.0)), runeSeg(q, vec2(0.42, 0.0), vec2(0.0, -0.58))),
    min(runeSeg(q, vec2(0.0, -0.58), vec2(-0.42, 0.0)), min(runeSeg(q, vec2(-0.42, 0.0), vec2(0.0, 0.58)), runeSeg(q, vec2(-0.6, 0.0), vec2(0.6, 0.0)))));
  float d2 = min(runeSeg(q, vec2(-0.3, -0.6), vec2(-0.3, 0.6)), min(runeSeg(q, vec2(-0.3, 0.6), vec2(0.4, 0.2)), runeSeg(q, vec2(0.4, 0.2), vec2(-0.3, -0.05))));
  float d3 = min(runeSeg(q, vec2(0.0, -0.6), vec2(0.0, 0.6)), abs(length(q - vec2(0.0, 0.12)) - 0.3));
  float k = floor(p_kind + 0.5);
  float dr = k < 0.5 ? d0 : (k < 1.5 ? d1 : (k < 2.5 ? d2 : d3));
  dr = dr * R - w;
  // A faint light filling the hollow, so the rune is not a drawing on nothing.
  float inside = p_fillIn * fill(r - R * 0.96) * mix(1.0, 0.35 + 0.65 * (1.0 - r / max(R, 0.01)), EDGE);
  float halo1 = EDGE * 0.55 * p_bloom * halo(max(dr, 0.0), w * 3.0 + 0.05) * (1.0 - smoothstep(0.85, 1.0, r));
  float solidA = max(fill(dRim), fill(dr));
  float a = max(max(solidA, halo1), inside);
  vec3 col = mix(c1, c0, (1.0 - smoothstep(-0.02, 0.02, dr - dRim)));
  col = mix(c2, col, clamp(solidA / max(a, 1e-4), 0.0, 1.0));
  return vec4(col, a);
}`,
});
