// A glowing molten slot opening in a metal plate: the torn metal lips and the molten metal inside share one slot
// geometry so they line up exactly. A soft fume wisp is the fallback for the fume volume.
import { defineShape } from '../core/define.ts';

const SLOT_GEOM = `
float slotHash(float n, float s) {
  return hash21(vec2(n + s * 7.31, s * 3.73 + 1.7));
}
// Sharp ragged zigzag in -1..1 along the slot, like torn metal teeth.
float slotZig(float x, float s) {
  float i = floor(x);
  float f = x - i;
  return mix(slotHash(i, s), slotHash(i + 1.0, s), f) * 2.0 - 1.0;
}
struct SlotGeom {
  float sx;     // along the slot, in half-height units
  float L;      // slot half-length
  float W;      // slot half-width, ragged
  float dSlot;  // signed distance to the slot opening (negative inside)
  float dOuter; // signed distance to the outer lip boundary (negative inside)
  float live;   // 1 while the geometry is drawn, 0 when it has closed away
};
SlotGeom slotEval(vec2 uv, float lenF, float gap, float bandF, float jag, float seed) {
  SlotGeom g;
  float A = max(ASPECT, 0.02);
  g.sx = uv.x * A;
  float L = lenF * A;
  g.L = L;
  float W0 = max(gap, 0.0);
  float open = clamp(W0 / 0.16, 0.0, 1.0);
  float teeth = slotZig(g.sx * 3.4 + 1.7, seed) * 0.62 + slotZig(g.sx * 7.8 + 4.2, seed + 9.0) * 0.38;
  float W = max(0.0, W0 * (1.0 + jag * 0.22 * teeth * open));
  g.W = W;
  float qx = max(abs(g.sx) - max(L - W, 0.0), 0.0);
  g.dSlot = length(vec2(qx, uv.y)) - W;
  float jagOut = 0.66 + 0.70 * (0.5 + 0.5 * slotZig(g.sx * 4.2 + 8.3, seed + 21.0));
  float B = max(0.02, bandF) * jagOut;
  float Lo = L + B * 0.62;
  float Wo = W + B;
  float oqx = max(abs(g.sx) - max(Lo - Wo, 0.0), 0.0);
  g.dOuter = length(vec2(oqx, uv.y)) - Wo;
  g.live = step(0.03, L) * step(0.006, W0);
  return g;
}`;

/** The torn metal plate around the widening slot: dark steel lips with a hot sheared rim closing on the opening. */
export const slotPlate = defineShape({
  name: 'molten-slot-plate',
  about: 'The torn metal lips around a widening slot: cool steel shaded by a bevel and warmed toward a hot sheared edge.',
  params: { len: 0.86, gap: 0.35, band: 0.36, jag: 0.6, heat: 0.6, seed: 0.37 },
  glsl: `${SLOT_GEOM}
vec4 shape(vec2 uv) {
  SlotGeom g = slotEval(uv, p_len, p_gap, p_band, p_jag, p_seed);
  float d = max(-g.dSlot, g.dOuter);
  float inside = fill(d) * g.live;
  float band = max(p_band, 0.02);
  float t = clamp(g.dSlot / band, 0.0, 1.5);
  float h = clamp(p_heat, 0.0, 1.4);
  // Brushed steel: fine streaks along the slot and darker mottled patches.
  float grain = vnoise(vec2(g.sx * 2.4 + p_seed * 19.0, uv.y * 26.0 + p_seed * 7.0));
  float mott = fbm(vec2(g.sx * 3.1 - p_seed * 11.0, uv.y * 5.5 + 3.1));
  vec3 steel = mix(c0 * 0.88, c1 * 0.78, 0.06 + 0.18 * grain + 0.12 * mott);
  // Lip bevel: a lit ridge with a darker outer shoulder.
  float bevel = smoothstep(0.02, 0.34, t) * (1.0 - smoothstep(0.52, 0.98, t));
  steel *= 0.76 + 0.36 * bevel;
  // Heat bleeds outward from the sheared slot edge into the metal.
  float warm = exp(-g.dSlot / (0.42 + 0.22 * h));
  vec3 body = mix(steel, c1, clamp(warm * (0.20 + 0.42 * h), 0.0, 0.58));
  float rim = exp(-g.dSlot / (0.16 + 0.10 * h));
  body = mix(body, c2, clamp(rim * (0.30 + 0.9 * h), 0.0, 1.0));
  // Thin bright sheared edge right at the slot lip.
  float lip = exp(-g.dSlot / 0.035) * smoothstep(0.05, 0.35, h);
  body = mix(body, c2, clamp(lip * 0.9, 0.0, 1.0));
  return vec4(inked(body, d), inside);
}`,
});

/** The luminous molten metal inside the widening slot: white-hot core, flowing ripples and a soft heat halo. */
export const slotMelt = defineShape({
  name: 'molten-slot-melt',
  about: 'The glowing molten metal revealed in a widening slot: deep amber edge, white-hot core, flowing ripples.',
  params: { len: 0.86, gap: 0.35, band: 0.36, jag: 0.6, heat: 0.6, seed: 0.37, bloom: 1 },
  glsl: `${SLOT_GEOM}
vec4 shape(vec2 uv) {
  SlotGeom g = slotEval(uv, p_len, p_gap, p_band, p_jag, p_seed);
  float inside = fill(g.dSlot) * g.live;
  float W = max(g.W, 0.004);
  float wn = clamp(-g.dSlot / W, 0.0, 1.0);
  float h = clamp(p_heat, 0.0, 1.4);
  // Molten metal flowing along the slot: a broad slow swell plus finer eddies.
  float flowX = g.sx * 3.2 - T * 3.4 + p_seed * 8.0;
  float swell = 0.5 + 0.5 * sin(flowX * 1.7 + vnoise(vec2(g.sx * 1.6 - T * 0.9, uv.y * 5.0 + p_seed * 13.0)) * 5.0);
  float eddy = vnoise(vec2(g.sx * 2.6 + T * 1.2 + p_seed * 11.0, uv.y * 11.0 / max(W, 0.05) + T * 0.65));
  float crest = smoothstep(0.52, 0.92, swell * 0.65 + eddy * 0.35);
  // Deep edge, glowing amber across the body, white-hot along a narrow middle.
  vec3 body = mix(c0, c1, smoothstep(0.10, 0.58, wn));
  float coreT = smoothstep(0.55, 0.99, wn) * (0.18 + 0.46 * h) * (0.65 + 0.35 * eddy);
  body = mix(body, c2, clamp(coreT, 0.0, 1.0));
  body = mix(body, c2, clamp(crest * 0.35 * smoothstep(0.30, 0.80, wn) * h, 0.0, 0.55));
  // A crust of cooling slag hugging the metal lip.
  body = mix(body, c0, clamp((1.0 - smoothstep(0.0, 0.16, wn)) * 0.60, 0.0, 0.65));
  // Cooled metal dims to a dull dark seam.
  body = mix(c0 * 0.2, body, smoothstep(0.0, 0.5, h));
  // Soft bloom around the opening, for soft themes only (flat themes have no see-through light: the halo is off there).
  float bloom = p_bloom * (0.55 + 0.45 * p_bloom);
  float softK = smoothstep(0.2, 0.35, EDGE);
  float haloA = softK * EDGE * p_bloom * 0.55 * smoothstep(0.0, 0.5, h) * halo(max(g.dSlot, 0.0), (0.14 + 0.42 * W) * bloom) * g.live
              * (1.0 - smoothstep(0.86, 1.0, abs(uv.y))) * (1.0 - smoothstep(0.86, 1.0, abs(uv.x)));
  vec3 col = mix(mix(c1, c2, 0.30), inked(body, g.dSlot), inside);
  return vec4(col, max(inside, haloA));
}`,
});

/** A soft billowing wisp of hot fume lifting from a molten slot (fallback of the fume volume). */
export const hotFume = defineShape({
  name: 'molten-slot-fume',
  about: 'A soft billowing wisp of hot fume, lit from beneath; raise age from 0 to 1 to swell it and thin out.',
  params: { age: 0.3, drift: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float a = clamp(p_age, 0.0, 1.0);
  vec2 q = uv * (1.02 + 0.34 * a);
  q.x += p_drift * a + sin(q.y * 3.2 + PLAY * 6.28 + a * 3.4) * 0.14 * a;
  float r = length(q * vec2(1.0, 0.86));
  float ang = atan(q.y, q.x);
  float lumps = 0.12 * sin(ang * 3.0 + PLAY * 8.0 + a * 2.0) + 0.07 * sin(ang * 5.0 - PLAY * 5.0 - a * 1.4);
  float n = fbm(q * 2.4 + vec2(PLAY * 9.0, -a * 1.6));
  float d = r - (0.68 + lumps + (n - 0.47) * 0.34);
  float folds = fbm(q * 3.0 + vec2(7.3 * PLAY, -a * 2.1) + (n - 0.47) * 1.2);
  float light = clamp(0.52 - 0.30 * q.y + (folds - 0.47) * 0.9, 0.0, 1.0);
  float s = 0.06 + 0.16 * EDGE;
  vec3 rgb = mix(c0, c1, smoothstep(0.30 - s, 0.70 + s, light));
  rgb = mix(rgb, c2, smoothstep(0.68 - s, 0.90 + s, light));
  float life = smoothstep(0.0, 0.16, a) * (1.0 - smoothstep(0.62, 1.0, a));
  float body = fillw(d, 0.88) * life;
  float haloA = EDGE * 0.45 * halo(max(d, 0.0), 0.4) * life;
  // Flat themes draw the wisp solid with an ink outline; the layer's own alpha curve fades it by shrinking it.
  float flatMode = step(EDGE, 0.2);
  vec3 col = mix(rgb, inked(rgb, d), flatMode);
  return vec4(col, mix(max(body, haloA), fillw(d, 0.88), flatMode));
}`,
});
