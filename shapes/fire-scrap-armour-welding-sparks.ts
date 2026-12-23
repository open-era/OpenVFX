// Custom shapes for fire.scrap-armour-welding-sparks:
// 1. weldArcBloom: a blinding electric welding tack bloom with jagged arc diffraction spikes,
//    a white-hot molten puddle centre, and a cooling heat-affected scorch ring.
// 2. hubcapWeldSeam: a curved, riveted salvaged hubcap rim seam with rippled molten weld beads
//    that ignite as tacks strike and cool from molten core to glowing amber seam.
import { defineShape } from '../core/define.ts';

/** Electric welding tack bloom with jagged arc spikes and a cooling molten puddle core. */
export const weldArcBloom = defineShape({
  name: 'fire-weld-arc-bloom',
  about:
    'A sharp electric arc welding tack bloom: molten c1 puddle centre, jagged c0 diffraction glare spikes, ' +
    'and a cooling c2 heat-affected ring. Framed with generous halo margin inside -1..1.',
  params: {
    /** Overall bloom scale inside the quad (kept <= 0.62 so halos never clip the quad border). */
    scale: 0.56,
    /** Number of jagged arc diffraction rays radiating from the tack. */
    spikes: 6,
    /** Sharpness / flash intensity of the live electric arc strike (1 at strike, 0 while cooling). */
    arc: 1,
    /** Cooling heat level of the molten tack bead (1 hot, 0 cold and gone). */
    heat: 1,
    /** Angular flicker phase for the arc spikes. */
    flicker: 0,
  },
  thin: 'scale',
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  if (p_scale <= 0.01 || (p_arc <= 0.01 && p_heat <= 0.01)) return vec4(0.0);

  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float nSpikes = max(3.0, floor(p_spikes + 0.5));

  // Primary cross glare + irregular secondary arc diffraction spikes reaching well past the molten puddle.
  float tAng = ang / 6.2831853 + fract(SEED) + p_flicker * 0.07;
  float cell = floor(tAng * nSpikes);
  float s = abs(fract(tAng * nSpikes) - 0.5) * 2.0;
  float rayJitter = 0.62 + 0.38 * hash21(vec2(cell, floor(fract(SEED) * 73.0) + 1.0));
  float spikeLen = p_scale * p_arc * 1.12 * rayJitter * pow(max(1.0 - s, 0.0), 3.2);
  // Crisp horizontal/vertical diffraction glare needle at strike peak.
  float crossRay = p_scale * p_arc * 1.08 * max(
    pow(max(1.0 - abs(sin(ang)), 0.0), 9.0),
    0.78 * pow(max(1.0 - abs(cos(ang)), 0.0), 9.0)
  );
  float rayR = max(spikeLen, crossRay);

  // Compact molten weld tack puddle (stays smaller than the arc glare spikes so the star reads sharply).
  float beadR = p_scale * (0.24 * p_heat + 0.11 * p_arc);
  float haloR = p_scale * (0.36 * p_heat + 0.09 * p_arc);

  // Combined smooth distances for bead, jagged glare star, and cooling outer heat ring.
  float dBead = r - beadR;
  float dRay = r - max(beadR, rayR);
  float dHeat = r - haloR;

  if (EDGE < 0.2) {
    // Flat/pixel themes: sharp cel-shaded arc glare star protruding boldly beyond the compact molten puddle.
    if (max(beadR, rayR) < 0.85 * px) return vec4(0.0);
    float heatA = fill(dHeat) * step(0.18, p_heat);
    float rayA = fill(dRay) * step(0.12, p_arc);
    float beadA = fill(dBead);
    float a = max(max(heatA, rayA), beadA);
    if (a <= 0.01) return vec4(0.0);
    vec3 col = c2;
    col = mix(col, c0, max(rayA, step(0.32, p_heat) * beadA));
    col = mix(col, c1, max(fill(r - beadR * (0.55 + 0.3 * p_arc)), fill(r - rayR * 0.52) * step(0.25, p_arc)));
    float dOuter = min(dBead, min(p_arc > 0.12 ? dRay : 1.0, p_heat > 0.18 ? dHeat : 1.0));
    float inkD = dOuter * max(1.0, 0.14 / max(max(beadR, haloR), 0.05));
    return vec4(inked(col, inkD), a);
  }

  // Soft themes: blinding electric core, razor diffraction spikes, and soft molten heat glow.
  float edgeMask = (1.0 - smoothstep(0.72, 0.98, max(abs(uv.x), abs(uv.y))));
  float beadFill = fill(dBead);
  float rayFill = fill(dRay) * p_arc;
  float heatGlow = EDGE * 0.62 * p_heat * halo(max(dHeat, 0.0), 0.18) * (1.0 - smoothstep(0.2, 0.96, r));
  float arcGlow = EDGE * 0.85 * p_arc * halo(max(dBead, 0.0), 0.22);
  float a = clamp(max(max(beadFill * max(p_heat, p_arc), rayFill), max(heatGlow, arcGlow)) * edgeMask, 0.0, 1.0);

  vec3 col = mix(c2, c0, smoothstep(haloR * 1.15, beadR * 0.7, r));
  col = mix(col, c0, clamp(rayFill * 0.85, 0.0, 1.0));
  float coreMix = clamp(fill(r - beadR * 0.68) * (0.45 + 0.55 * p_arc) + pow(clamp(1.0 - r / max(beadR * 1.1, 0.05), 0.0, 1.0), 2.5) * p_arc, 0.0, 1.0);
  col = mix(col, c1, coreMix);
  return vec4(col, a);
}`,
});

/** Curved salvaged hubcap rim weld seam with scalloped molten beads and cooling tempered halo. */
export const hubcapWeldSeam = defineShape({
  name: 'fire-hubcap-weld-seam',
  about:
    'A curved scrap-armour hubcap rim seam with rippled stacked-dime weld beads that ignite along the arc ' +
    'and cool down. c0 is the molten seam body, c1 the hot tack crests, c2 the tempered heat rim.',
  params: {
    /** Radius of the curved rim arc in uv units (kept <= 0.64 for generous halo margin). */
    radius: 0.58,
    /** Half-angle span of the curved seam in radians. */
    span: 1.15,
    /** Half-thickness of the molten weld bead in uv units. */
    width: 0.07,
    /** Progress of seam ignition along the arc, 0..1. */
    progress: 1,
    /** Cooling heat level, 1 hot to 0 gone. */
    heat: 1,
    /** Number of scalloped weld-bead ripples along the seam. */
    ripples: 10,
  },
  thin: 'width',
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  if (p_width <= 0.002 || p_heat <= 0.01) return vec4(0.0);

  // Arc centred below the quad midpoint so the hubcap rim crowns across the centre of the frame.
  vec2 c = vec2(0.0, -p_radius * 0.72);
  vec2 q = uv - c;
  float r = length(q);
  // Angle measured from straight up (+y = 0, left = -span, right = +span).
  float aRaw = atan(q.x, q.y);
  float aMin = -p_span;
  float aMax = mix(-p_span, p_span, clamp(p_progress, 0.02, 1.0));
  float aClamped = clamp(aRaw, aMin, aMax);
  vec2 closest = c + vec2(sin(aClamped), cos(aClamped)) * p_radius;

  // Normalised position along the lit seam (0..1) for scalloped weld-bead ripples.
  float s = clamp((aRaw - aMin) / max(2.0 * p_span, 0.01), 0.0, 1.0);
  float beadWave = 0.5 + 0.5 * cos(s * p_ripples * 6.2831853 + fract(SEED) * 6.2831853);
  float endTaper = smoothstep(0.0, 0.14, s) * (1.0 - smoothstep(0.84, 1.0, (aRaw - aMin) / max(aMax - aMin, 0.02)));
  float wLocal = p_width * (0.68 + 0.36 * beadWave) * (0.35 + 0.65 * p_heat) * (0.3 + 0.7 * endTaper);

  // Subtle dented scrap-metal irregularity along the rim radius.
  float dSeam = length(uv - closest) - wLocal;
  float dTemper = length(uv - closest) - wLocal * 2.1;

  if (EDGE < 0.2) {
    // Flat/pixel themes: crisp scalloped molten seam bead over a solid tempered rim band.
    if (wLocal < 0.72 * px) return vec4(0.0);
    float temperA = fillw(dTemper, max(wLocal * 3.0, 0.1)) * step(0.28, p_heat);
    float beadA = fillw(dSeam, max(wLocal * 2.0, 0.08));
    float a = max(temperA, beadA);
    if (a <= 0.01) return vec4(0.0);
    vec3 col = mix(c2, c0, beadA);
    col = mix(col, c1, beadA * step(0.62, beadWave * p_heat));
    float inkD = min(dSeam, temperA > 0.5 ? dTemper : 1.0) * max(1.0, 0.14 / max(wLocal, 0.03));
    return vec4(inked(col, inkD), a);
  }

  // Soft themes: glowing rippled molten weld seam with warm tempered rim halo.
  float edgeMask = (1.0 - smoothstep(0.76, 0.98, max(abs(uv.x), abs(uv.y))));
  float beadFill = fillw(dSeam, max(wLocal * 2.2, 0.08));
  float temperGlow = EDGE * 0.65 * p_heat * halo(max(dSeam, 0.0), wLocal * 2.6 + 0.045);
  float a = clamp(max(beadFill * p_heat, temperGlow) * edgeMask, 0.0, 1.0);
  vec3 col = mix(c2, c0, smoothstep(wLocal * 2.2, 0.0, length(uv - closest)));
  col = mix(col, c1, clamp(beadFill * (0.35 + 0.55 * beadWave) * p_heat, 0.0, 1.0));
  return vec4(col, a);
}`,
});
