// A dome energy shield that visibly refills, and the segmented gauge ring that charges around it.
// Both are original shapes for the recharge effect: the dome is a globe mesh (rings and turning spokes) whose
// lower part fills with light up to a hot charging front, with the empty capacity left as a dim wireframe; the
// gauge is a segmented progress ring whose filled arc and bright head bead sweep clockwise from the bottom.
import { defineShape } from '../core/define.ts';

export const rechargeShell = defineShape({
  name: 'recharge-shell',
  about:
    'A dome energy shield that refills from the bottom up: c0 film and filled mesh, c1 hot front, rim and ' +
    'highlight, c2 empty wireframe. fill runs 0 (empty frame) to 1 (full); intact below 1 drops the mesh in cells.',
  params: {
    /** Sphere radius as a fraction of the quad half-size; leave room outside it for the rim and its glow. */
    radius: 0.78,
    /** Charge level, 0 empty to 1 full. */
    fill: 0,
    /** Concentric mesh rings across the radius. Rounded to a whole number. */
    cells: 4,
    /** Mesh spokes round the dome. Rounded to a whole number. */
    spokes: 6,
    /** Rim band width, in quad half-size units. */
    rim: 0.055,
    /** Height of the hot charging front band, in charge-level units. */
    front: 0.14,
    /** Mesh line thickness multiplier. Pass the theme's chunk so hard-edged styles get lines that read. */
    line: 1,
    /** Mesh sectors the spokes turn per period. Rounded, so the loop stays seamless. */
    turn: 1,
    /** Constant per-play angle offset of the mesh, in turns. */
    phase: 0,
    /** Brightness breathing, 0..1. */
    shimmer: 1,
    /** Highlight size, 0..1. 0 is none. */
    spec: 1,
    /** 1 keeps the dome's colours; toward 0 every colour turns to c1, a white-hot flash. */
    tone: 1,
    /** 1 intact mesh; toward 0 mesh cells break away in hash order, for a shattering stop. */
    intact: 1,
    /** 1 draws with opaque paint for themes that have no see-through paint (fx.look.solid > 0). */
    solid: 0,
  },
  // A flat theme thins the rim in place as the layer fades.
  thin: 'rim',
  glsl: `
vec4 shellOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
vec4 shape(vec2 point) {
  const float TAU = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  float R = p_radius;
  float len = length(point);
  float d = len - R;
  float body = fill(d);
  vec2 s = point / max(R, 1e-4);
  float r2 = min(dot(s, s), 1.0);
  float z = sqrt(1.0 - r2);
  float edge = 1.0 - z;                                // 0 facing the viewer, 1 at the rim
  float rr = length(s);
  float ang = atan(s.y, s.x);
  float shim = 0.5 + 0.5 * cos(TAU * U);
  float breath = 1.0 - 0.25 * p_shimmer * shim * (1.0 - S);

  // Charge level: the hot front climbs through the dome, filled below it.
  float F = mix(-0.18, 1.18, clamp(p_fill, 0.0, 1.0));
  float yF = F * 2.0 - 1.0;
  float dFill = point.y - yF * R;
  float filled = fillw(dFill, 1.0);
  float frontW = max(p_front * R * 0.9, 1e-4);
  float frontBand = stroke(dFill, frontW);

  // Globe mesh: concentric rings and slowly turning spokes. intact < 1 drops cells in hash order.
  float cells = max(2.0, floor(p_cells + 0.5));
  float spokes = max(3.0, floor(p_spokes + 0.5));
  float turn = floor(p_turn + 0.5);
  float a = ang / TAU + p_phase + U * turn / spokes;
  float sector = floor(fract(a) * spokes);
  float band = floor(rr * cells);
  float h = hash21(vec2(band * 1.7 + 3.1, sector * 2.3 + band * 0.11));
  float alive = step(1.0 - clamp(p_intact, 0.0, 1.0), h);

  float gr = abs(fract(rr * cells + 0.5) - 0.5) / cells * R;
  float gs = abs(fract(a * spokes + 0.5) - 0.5) * (TAU / spokes) * max(rr, 0.05) * R;
  float lh = max(0.012 * p_line, 1e-4);
  float ringMask = mix((1.0 - smoothstep(0.88, 1.0, rr)), step(rr, 0.94), S);
  float spokeMask = mix(smoothstep(0.06, 0.22, rr), step(0.14, rr), S) * mix((1.0 - smoothstep(0.94, 1.0, rr)), 1.0, S);
  float ringCov = max(stroke(gr, lh), EDGE * 0.85 * halo(gr, lh * 2.8)) * ringMask;
  float spokeCov = max(stroke(gs, lh), EDGE * 0.85 * halo(gs, lh * 2.8)) * spokeMask;
  float meshCov = max(ringCov, spokeCov) * alive;
  // Empty dome shows only its bare rings; the spokes ignite as the charge front passes them.
  float filledMesh = meshCov * filled;
  float emptyMesh = ringCov * alive * (1.0 - filled);

  // Rim: outer band, dim when empty and hot as the dome fills.
  float px = max(PIXEL, 0.7071 * length(fwidth(point)));
  float rimW = max(p_rim, S * 1.1 * px);
  float rimOn = step(1e-4, p_rim);
  float dRim = abs(d + rimW) - rimW;
  float rimA = max(fill(dRim), (1.0 - S) * EDGE * 0.85 * halo(max(dRim, 0.0), 0.1) * (0.55 + 0.45 * filled)) * rimOn * alive;
  rimA *= mix(0.4 + 0.6 * filled, 1.0, S);
  float hot = max(stroke(d + rimW, max(rimW * 0.4, 0.7 * PIXEL)), EDGE * halo(abs(d + rimW), rimW * 1.4));
  vec3 rimC = mix(mix(c2, c0, 0.3 + 0.7 * filled), c1, clamp(hot * (0.18 + 0.78 * filled) + 0.12 * shim * p_shimmer * filled, 0.0, 1.0));
  rimC = mix(rimC, c2, 0.3 * smoothstep(-rimW * 0.4, 0.0, d) * (1.0 - 0.6 * filled));

  // Film of light inside the filled part (soft themes only: flat styles have no see-through paint).
  float filmA = (1.0 - S) * body * filled * (0.06 + 0.34 * edge * edge + 0.36 * frontBand) * (0.75 + 0.25 * shim * p_shimmer);
  vec4 col = vec4(c0, clamp(filmA, 0.0, 1.0));

  // Empty part: faint c2 rings showing the capacity still waiting to fill.
  float emptyA = emptyMesh * mix((0.15 + 0.24 * edge) * (0.8 + 0.2 * shim * p_shimmer), 1.0, S);
  col = shellOver(vec4(c2, clamp(emptyA, 0.0, 1.0)), col);

  // Filled mesh: hot near the charging front, bright mesh colour deeper down; opaque in flat themes.
  vec3 filledC = mix(c0, c1, clamp(0.35 + 0.55 * frontBand + 0.25 * edge, 0.0, 1.0));
  float filledA = filledMesh * mix(clamp((0.78 + 0.45 * edge + 0.55 * frontBand) * breath, 0.0, 1.0), 1.0, S);
  col = shellOver(vec4(filledC, clamp(filledA, 0.0, 1.0)), col);

  // Hot charging front band with its glow.
  float frontGlow = (1.0 - S) * EDGE * 0.7 * halo(abs(dFill), frontW * 2.4);
  float frontA = max(frontBand, frontGlow) * body * mix(clamp(0.85 + 0.35 * edge, 0.0, 1.0), 1.0, S);
  col = shellOver(vec4(mix(c1, c0, 0.25), clamp(frontA, 0.0, 1.0)), col);

  // Rim and its glow.
  col = shellOver(vec4(rimC, clamp(rimA, 0.0, 1.0)), col);

  // Highlight, upper left, brightening as the dome fills.
  float sp = max(p_spec, 1e-3);
  vec2 q = rot2(0.7) * point / max(R, 1e-4) - vec2(-0.4, 0.42);
  float rG = max(0.21 * sp, S * 1.4 * PIXEL / max(R, 1e-4));
  float dG = (length(q) - rG) * R;
  float gA = max(fill(dG), (1.0 - S) * EDGE * 0.5 * halo(max(dG, 0.0), 0.08)) * step(0.03, p_spec) * (0.32 + 0.62 * filled);
  col = shellOver(vec4(c1, clamp(gA * mix(0.85, 1.0, S), 0.0, 1.0)), col);

  vec3 outC = mix(c1, col.rgb, clamp(p_tone, 0.0, 1.0));
  float inkD = d * max(1.0, 0.06 / max(rimW, 1e-4));
  return vec4(inked(outC, inkD), clamp(col.a, 0.0, 1.0));
}`,
});

export const rechargeGauge = defineShape({
  name: 'recharge-gauge',
  about:
    'A segmented circular charge gauge: c0 filled segments with a hot c1 inner edge and head bead, c2 empty ' +
    'segments. fill runs 0 to 1 clockwise from the bottom, and width is the band width in quad units.',
  params: {
    /** Ring radius as a fraction of the quad half-size. */
    radius: 0.8,
    /** Charge level, 0 to 1. */
    fill: 0,
    /** Band width, in quad half-size units. */
    width: 0.09,
    /** Number of segments round the ring. Rounded to a whole number. */
    ticks: 12,
    /** Share of each segment left empty as a gap, 0..0.45. */
    gap: 0.18,
    /** Strength of the glint that chases round the ring, 0..1. */
    chase: 0.7,
    /** Constant per-play phase of the chasing glint, in turns. */
    phase: 0,
    /** 1 keeps the gauge's colours; toward 0 every colour turns to c1, a white-hot flash. */
    tone: 1,
    /** 1 draws with opaque paint for themes that have no see-through paint (fx.look.solid > 0). */
    solid: 0,
  },
  thin: 'width',
  glsl: `
vec4 gaugeOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
vec4 shape(vec2 uv) {
  const float TAU = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  float R = p_radius;
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  // Angular progress 0..1, clockwise from the bottom.
  float prog = mod(-1.5707963 - ang, TAU) / TAU;
  float ticks = max(2.0, floor(p_ticks + 0.5));
  float gap = clamp(p_gap, 0.0, 0.45);
  float f = prog * ticks;
  // Distance to the nearest gap centre, along the arc in quad units.
  float dSeg = abs(fract(f + 0.5) - 0.5) * (TAU / ticks) * r;
  float gapHalf = gap * 0.5 * (TAU / ticks) * R;
  float seg = fillw(gapHalf - dSeg, 0.15);

  float px = max(PIXEL, 0.5 * length(fwidth(uv)));
  float halfW = max(p_width * 0.5, S * 0.6 * PIXEL);
  float thinOn = step(max(0.35 * px, 1e-4), p_width);
  float band = stroke(r - R, halfW) * seg * thinOn;

  float lvl = clamp(p_fill, 0.0, 1.0);
  float aaP = fwidth(prog) + 1e-5;
  float fullSeg = step(1e-4, lvl) * (1.0 - smoothstep(lvl - aaP, lvl + aaP, prog));
  fullSeg = max(fullSeg, step(0.9995, lvl));

  // Inner edge of the band is hotter; a glint chases round the ring.
  float innerT = clamp((R + halfW - r) / max(2.0 * halfW, 1e-4), 0.0, 1.0);
  float chasePos = fract(U + p_phase);
  float dCh = abs(fract(prog - chasePos + 0.5) - 0.5);
  float glint = (1.0 - smoothstep(0.0, 0.14, dCh)) * clamp(p_chase, 0.0, 1.0);
  vec3 emptyC = mix(c2, c0, glint * 0.55);
  vec3 filledC = mix(mix(c0, c1, innerT), c1, clamp(glint * 0.8, 0.0, 1.0));
  vec3 bandC = mix(emptyC, filledC, fullSeg);
  float bandA = band * mix(mix(0.2, 1.0, fullSeg), 1.0, S);
  vec4 col = vec4(bandC, clamp(bandA, 0.0, 1.0));

  // Head bead riding the end of the filled arc.
  float headVis = step(1e-4, lvl) * (1.0 - step(0.9995, lvl));
  float headAng = -1.5707963 - lvl * TAU;
  vec2 hp = vec2(cos(headAng), sin(headAng)) * R;
  float rb = max(halfW * 1.15, S * 0.9 * PIXEL);
  float dB = length(uv - hp) - rb;
  float beadA = max(fill(dB), (1.0 - S) * EDGE * 0.6 * halo(max(dB, 0.0), rb * 1.6)) * headVis * thinOn;
  col = gaugeOver(vec4(c1, clamp(beadA * mix(0.9, 1.0, S), 0.0, 1.0)), col);

  vec3 outC = mix(c1, col.rgb, clamp(p_tone, 0.0, 1.0));
  return vec4(outC, clamp(col.a, 0.0, 1.0));
}`,
});
