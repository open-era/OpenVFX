// The leaf-shaped patch of sunlight on a stone slab: a weathered paving stone (`stoneSlab`), a warm penumbra shaped
// like the same leaf (`leafGlow`) and the bright leaf-shaped patch itself (`leafSun`), with a curved midrib, a pointed
// tip, a short stem, a serrated margin and branching veins. The leaf geometry is shared so the glow, the patch and
// their sway always line up; it is written in effect units at patchSize 1 so the glow and patch layers agree.
import { defineShape } from '../core/define.ts';

const LEAF = `
// The midrib: an arc that rises gently from the base toward the tip, lifted more or less as the canopy sways.
float leafRib(float x) {
  float d = clamp(x + 1.10, 0.0, 2.30);
  return p_bend * (0.34 * d * d + 0.11 * sin(d * 2.1 + p_phase));
}
// Half-width of the blade at x: widest a little before the middle, pointed at the tip, rounded at the base,
// with a serrated, softly lobed margin.
float leafHalf(float x) {
  float t = clamp((x + 1.08) / 2.22, 0.0, 1.0);
  float arch = sin(3.14159265 * t);
  float profile = pow(max(arch, 0.0), 0.82) * (1.08 - 0.34 * t);
  float tooth = 0.5 + 0.5 * sin(t * 40.0 + 0.4);
  float lobes = 1.0 + p_veins * 0.17 * (tooth - 0.44);
  return 0.6 * p_width * profile * lobes;
}
// Signed distance to the blade, negative inside. x runs from the base (-1.08) to the tip (+1.14).
float leafBlade(vec2 q) {
  float halfW = leafHalf(q.x);
  float cap = max(-1.08 - q.x, q.x - 1.14);
  return max(abs(q.y - leafRib(q.x)) - halfW, cap);
}
// Signed distance to the short stalk that joins the base of the blade.
float leafStem(vec2 q) {
  float sx = clamp(q.x, -1.38, -1.08);
  float halfW = mix(0.05, 0.075, clamp((q.x + 1.38) / 0.3, 0.0, 1.0));
  return max(abs(q.y - leafRib(sx)) - halfW, max(-1.38 - q.x, q.x + 0.86));
}
float leafSdf(vec2 q) {
  return min(leafBlade(q), leafStem(q));
}
`;

/** A weathered paving slab seen from above: chipped rounded edge, mottled grain, hairline cracks, mineral flecks. */
export const stoneSlab = defineShape({
  name: 'stone-slab',
  about: 'A flagstone slab from above: chipped rounded edge with a lit bevel, mottled rough grain, hairline cracks and sparse mineral flecks.',
  params: { grain: 1, salt: 0 },
  glsl: `float sdRound(vec2 p, vec2 b, float r) {
  vec2 d = abs(p) - (b - vec2(r));
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}
float stoneSeg(vec2 p, vec2 a, vec2 b) {
  vec2 ab = b - a;
  float t = clamp(dot(p - a, ab) / dot(ab, ab), 0.0, 1.0);
  return length(p - a - ab * t);
}
vec4 shape(vec2 uv) {
  // isotropic stone-plane coordinates in half-height units: the quad is 1.43 wide for every 1 tall
  vec2 q = uv * vec2(1.4333, 1.0);
  vec2 s = q + vec2(p_salt * 7.3, p_salt * 3.1);
  // outline: a rounded slab whose edge is nibbled by noise and bitten at two corners
  float edgeN = vnoise(s * 3.1) * 0.7 + vnoise(s * 8.3 + vec2(4.0, 1.5)) * 0.3;
  float d = sdRound(q, vec2(1.205, 0.805), 0.1) + (edgeN - 0.5) * 0.055;
  float chip = min(length(q - vec2(-1.21, 0.74)) - 0.1, length(q - vec2(1.24, -0.66)) - 0.085);
  d = max(d, -chip);
  // grain: two broad mottlings, a sparse pitting and tiny dark pores
  float big = vnoise(s * 1.9 + vec2(1.7, 4.1));
  float fine = vnoise(s * 5.2 + vec2(8.3, 2.2));
  float rough = vnoise(s * 15.0 + vec2(3.1, 9.4));
  float lit = clamp(0.52 + 0.32 * (-q.x * 0.62 + q.y * 0.78), 0.0, 1.0);
  vec3 face = mix(c0 * 0.6, c0, lit);
  float mottle = (big - 0.5) * 0.6 + (fine - 0.5) * 0.4;
  face = mix(face, c1, clamp(mottle * 0.9 + 0.08, 0.0, 0.6) * p_grain * (0.3 + 0.7 * lit));
  face = mix(face, c0 * 0.46, (1.0 - smoothstep(0.2, 0.5, big + 0.2 * fine)) * 0.45 * p_grain);
  face = mix(face, c0 * 0.5, smoothstep(0.76, 0.92, rough) * 0.36 * p_grain);
  // sparse mineral flecks in the third colour
  float fleck = smoothstep(0.87, 0.95, vnoise(s * 17.0 + vec2(6.4, 1.2))) * p_grain;
  face = mix(face, c2, fleck * 0.55);
  // a jagged hairline crack across the lower left, with a short branch, widened by grain and pixel size
  float cw = max(0.02 + 0.009 * p_grain, PIXEL * 0.6);
  float crack = 1.0 - smoothstep(0.0, cw, stoneSeg(q, vec2(-0.92, -0.5), vec2(-0.58, -0.28)));
  crack = max(crack, 1.0 - smoothstep(0.0, cw * 0.85, stoneSeg(q, vec2(-0.58, -0.28), vec2(-0.32, -0.36))));
  crack = max(crack, 1.0 - smoothstep(0.0, cw * 0.8, stoneSeg(q, vec2(-0.32, -0.36), vec2(-0.06, -0.16))));
  crack = max(crack, 1.0 - smoothstep(0.0, cw * 0.7, stoneSeg(q, vec2(-0.58, -0.28), vec2(-0.5, 0.06))));
  crack = max(crack, 1.0 - smoothstep(0.0, cw * 0.7, stoneSeg(q, vec2(0.42, 0.64), vec2(0.88, 0.3))));
  face = mix(face, face * 0.35, crack * 0.9);
  face = mix(face, c1 * 0.85 + c0 * 0.15, smoothstep(cw * 1.3, cw * 0.9, stoneSeg(q, vec2(-0.92, -0.5), vec2(-0.58, -0.28))) * 0.35 * (1.0 - crack));
  // bevel: bright lip on the upper left, dark lip on the lower right, with chipped nicks along the edge
  float rim = smoothstep(-0.09, 0.0, d);
  float lip = clamp(0.5 + 0.5 * (-q.x * 0.6 + q.y * 0.75), 0.0, 1.0);
  face = mix(face, c1, rim * lip * 0.85);
  face = mix(face, c0 * 0.36, rim * (1.0 - lip) * 0.75);
  float nick = smoothstep(0.6, 0.95, vnoise(s * 11.0 + vec2(9.1, 3.7)));
  face = mix(face, c1 * 0.9 + c2 * 0.1, rim * nick * 0.4 * p_grain);
  return vec4(inked(face, d), fillw(d, 0.75));
}`,
});

/** The leaf-shaped patch of sunlight itself: warm core, bright veins, serrated margin, gentle breathing. */
export const leafSun = defineShape({
  name: 'leaf-sun-patch',
  about: 'A distinct leaf-shaped patch of sunlight: curved midrib, pointed tip, short stem, serrated margin and branching veins, hot in the middle.',
  params: { width: 1, bend: 0.14, veins: 1, phase: 0, grain: 0.55, salt: 0, breath: 1 },
  glsl: `${LEAF}
vec4 shape(vec2 uv) {
  // canonical leaf coordinates in effect units at patchSize 1; the quad's size and close curve scale the whole leaf
  vec2 q = uv * vec2(1.45, 0.90);
  float d = leafSdf(q);
  // the hot core sits near the middle of the blade and falls off toward the margin and tip
  vec2 c = vec2(-0.02, 0.06);
  float hot = 1.0 - smoothstep(0.0, 0.66, length((q - c) * vec2(0.72, 1.15)));
  hot = clamp(hot * 0.9 + 0.14 * p_breath * sin(6.2831853 * U + p_phase + q.x * 1.2), 0.0, 0.92);
  vec3 paint = mix(c0, c1, hot);
  // soft sunlit mottling inside the patch, and the stone's grain showing faintly through the light
  float mott = vnoise((q + vec2(p_salt * 9.0, p_salt * 4.0)) * 3.8) * 0.62 + vnoise((q - vec2(p_salt * 3.0, 1.0)) * 7.6) * 0.38;
  paint = mix(paint, c1, smoothstep(0.52, 0.86, mott) * 0.22);
  paint *= 1.0 - p_grain * 0.2 * smoothstep(0.48, 0.9, 1.0 - mott);
  // veins: a tapered midrib and side veins slanting toward the tip, kept at least an art pixel wide in pixel themes
  float xr = clamp(q.x, -1.08, 1.14);
  float y = q.y - leafRib(xr);
  float halfW = max(leafHalf(xr), 0.05);
  float across = abs(y) / halfW;
  float t = clamp((q.x + 1.08) / 2.22, 0.0, 1.0);
  float ribW = max(mix(0.06, 0.018, t), PIXEL * 0.9);
  float rib = 1.0 - smoothstep(ribW * 0.55, ribW * 1.35, abs(y));
  float su = (q.x - abs(y) * 1.05) * 2.55;
  float sv = abs(fract(su) - 0.5);
  float sideW = max(0.13 - 0.05 * across, PIXEL * 1.5);
  float side = 1.0 - smoothstep(sideW * 0.5, sideW * 1.25, sv);
  side *= smoothstep(0.03, 0.12, across) * (1.0 - smoothstep(0.82, 0.98, across));
  float vein = clamp(max(rib, side * 0.8) * p_veins, 0.0, 1.0);
  paint = mix(paint, c2, vein * 0.9);
  // a slightly brighter lip just inside the margin
  paint = mix(paint, c1, smoothstep(-0.085, -0.012, d) * 0.16);
  return vec4(inked(paint, d / 0.78), fillw(d, 0.42));
}`,
});

/** The warm penumbra spilling around the leaf patch: a soft halo in soft themes, a crisp rim band in flat ones. */
export const leafGlow = defineShape({
  name: 'leaf-sun-glow',
  about: 'The penumbra around the leaf-shaped patch: a soft warm halo outside the leaf in soft styles, a crisp wider rim in flat ones.',
  params: { width: 1, bend: 0.14, veins: 1, phase: 0, spread: 0.28, strength: 1, halfX: 1.45, halfY: 0.9 },
  glsl: `${LEAF}
vec4 shape(vec2 uv) {
  // the quad is sized to hug the halo; halfX and halfY map it into the same canonical units as the patch layer
  vec2 q = uv * vec2(p_halfX, p_halfY);
  float d = leafSdf(q);
  if (EDGE < 0.2) {
    // flat styles: a solid rim band just outside the leaf edge, c1 next to the leaf and c0 at the outer edge
    float w = p_spread * 0.62 + 0.035;
    float band = max(-d, d - w);
    vec3 paint = mix(c1, c0, clamp(d / max(w, 0.001), 0.0, 1.0));
    return vec4(paint, fillw(band, 0.4) * min(1.0, p_strength));
  }
  // soft styles: a smooth halo that is strongest at the leaf edge and fades out over the spread
  float fadeR = max(p_spread, 0.001);
  float a = halo(max(d, 0.0), fadeR);
  vec3 paint = mix(c0, c1, 1.0 - smoothstep(0.0, fadeR * 0.55, d));
  return vec4(paint, a * clamp(p_strength, 0.0, 1.0));
}`,
});
