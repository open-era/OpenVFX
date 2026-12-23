// Shapes for a wet toxic burst: an organic lobed splash crown that ruptures outward (`toxicSplash`)
// and a low rolling gas ring that spreads outward and breaks into a thinning ground haze (`toxicHaze`).
// Both stay strictly inside their quads and draw crisp opaque cel/pixel shapes when `solid` is 1.
import { defineShape } from '../core/define.ts';

export const toxicSplash = defineShape({
  name: 'toxic-splash',
  about:
    'A wet, multi-lobed splash crown rupturing outward: c0 main liquid body, c1 glossy highlights, c2 deep slime rim. ' +
    'Raise inner past outer to break the ring apart cleanly without fading on flat themes.',
  params: {
    /** Outer splash reach in uv units (keep under 0.84 so soft glow never clips). */
    outer: 0.78,
    /** Inner rupture hole radius in uv units; grows to break the splash into a thinning crown. */
    inner: 0.12,
    /** Number of organic lobes around the splash crown (rounded). */
    lobes: 7,
    /** Constant per-play rotation offset, in turns. */
    phase: 0,
    /** 1 draws opaque cel/pixel slime with crisp ink outlines; 0 draws glossy soft liquid. */
    solid: 0,
  },
  glsl: `
vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float isSolid = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float r = length(uv);
  float ang = atan(uv.y, uv.x) + p_phase * TURN;
  float nLobe = max(5.0, floor(p_lobes + 0.5));

  // Irregular organic liquid lobes so the rupture reads as a wet splat, never a spiky fire burst.
  float lobe = 0.54 * sin(nLobe * ang)
    + 0.28 * cos((nLobe - 2.0) * ang + 1.4)
    + 0.18 * sin((nLobe + 3.0) * ang - 0.9);
  float rOut = p_outer * (0.76 + 0.24 * lobe);
  float rIn = p_inner * (0.85 + 0.15 * cos(nLobe * ang + 0.7));
  float thickness = rOut - rIn;
  float present = step(mix(1e-4, 0.85 * px, isSolid), thickness);

  float d = max(r - rOut, rIn - r);
  float bodyA = fill(d) * present;
  float guard = 1.0 - smoothstep(0.76, 0.95, r);
  float haloA = (1.0 - isSolid) * EDGE * 0.52 * halo(max(d, 0.0), 0.1) * guard * present;
  float alpha = max(bodyA, haloA);

  // Across the wet splash band: 0 at inner rupture lip, 1 at outer slime edge.
  float span = clamp((r - rIn) / max(thickness, 0.02), 0.0, 1.0);
  float glossSoft = (1.0 - smoothstep(0.05, 0.45, span)) * 0.78 + smoothstep(0.35, 0.95, lobe) * (1.0 - smoothstep(0.2, 0.65, span)) * 0.48;
  float glossSolid = step(span, 0.3) * step(-0.25, lobe);
  float rimMix = mix(smoothstep(0.52, 0.95, span), step(0.6, span), isSolid);

  vec3 rgb = mix(c0, c2, rimMix * 0.88);
  rgb = mix(rgb, c1, clamp(mix(glossSoft, glossSolid, isSolid), 0.0, 1.0));
  float inkD = d * max(1.0, 0.09 / max(thickness, 1e-4));
  return vec4(inked(rgb, inkD), clamp(alpha, 0.0, 1.0));
}
`,
});

export const toxicHaze = defineShape({
  name: 'toxic-haze',
  about:
    'A low rolling ring of toxic gas that bursts outward and breaks into a thinning swirling haze: c0 main gas, ' +
    'c1 bright noxious wisps, c2 deep outer miasma. On flat themes (solid 1) the rolling ring breaks into separate opaque pockets.',
  params: {
    /** Current radius of the rolling gas ring in uv units. */
    ring: 0.5,
    /** Half-thickness of the rolling gas band in uv units. */
    band: 0.2,
    /** 0 is a hollow rolling ring, 1 fills the interior into a solid cloud disc. */
    fill: 0.15,
    /** Billowing raggedness of the gas cloud edges, in uv units. */
    puff: 0.34,
    /** Erosion threshold on flat themes (0 full ring, rising to break the ring cleanly into dispersing wisps). */
    erode: 0,
    /** Overall haze density multiplier on soft themes (0..1); below 0.02 draws nothing. */
    cover: 0.85,
    /** Constant per-play rotation offset, in turns. */
    phase: 0,
    /** 1 draws opaque cel/pixel gas clouds that break apart by erosion; 0 draws soft rolling vapour. */
    solid: 0,
  },
  glsl: `
vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float isSolid = clamp(p_solid, 0.0, 1.0);
  float r = length(uv);
  float angOff = p_phase * TURN;

  // Counter-drifting billowing cloud fields in Cartesian space (never a polar seam).
  vec2 uvA = rot2(angOff + U * 0.6) * uv;
  vec2 uvB = rot2(-angOff - U * 0.85) * uv;
  float n1 = fbm(uvA * 3.6 + vec2(3.1, 1.7));
  float n2 = fbm(uvB * 5.8 + vec2(6.7, 2.9));
  float billow = 0.56 * n1 + 0.44 * n2;

  float dRing = abs(r - p_ring) - p_band;
  float dDisc = r - (p_ring + p_band * 0.7);
  float dBase = mix(dRing, dDisc, clamp(p_fill, 0.0, 1.0));
  float dCloud = dBase - (billow - 0.5) * p_puff;

  // Smooth radial guard keeps soft vapour strictly inside the quad border (zero box clipping).
  float guard = 1.0 - smoothstep(0.68, 0.94, r);
  float alive = step(0.01, p_cover);

  // Soft themes: rolling gas ring thinning into a wide, mottled translucent haze.
  float softMask = (1.0 - smoothstep(-0.14, 0.18, dCloud));
  float innerMist = smoothstep(p_ring + 0.15, 0.0, r) * 0.32 * (0.4 + 0.6 * n1);
  float wisp = smoothstep(0.4, 0.82, n2);
  float softA = clamp(softMask * (0.45 + 0.55 * billow) + innerMist, 0.0, 1.0) * clamp(p_cover, 0.0, 1.0) * guard * alive;

  // Flat themes: opaque rolling cloud ring that breaks apart into dispersing outer pockets as erode rises.
  float dSolid = max(dCloud + p_erode, r - 0.86);
  float solidA = fill(dSolid) * alive;

  float alpha = mix(softA, solidA, isSolid);

  // Colour roles: deep c2 rolling outer drift, vibrant c0 main gas, bright c1 noxious veins.
  float outerMix = clamp(smoothstep(p_ring - p_band * 0.25, p_ring + p_band * 0.85, r) * 0.78 + (1.0 - smoothstep(0.2, 0.46, n1)) * 0.45, 0.0, 1.0);
  float outerBand = mix(outerMix, step(0.5, outerMix), isSolid);
  float hiBand = mix(wisp * 0.82, step(0.54, n2), isSolid);

  vec3 rgb = mix(c0, c2, outerBand * 0.88);
  rgb = mix(rgb, c1, hiBand * 0.88);

  // Keep ink outline crisp on flat themes without swallowing shrinking cloud pockets.
  float inkD = dSolid * max(1.0, 0.065 / max(p_band, 0.04));
  vec3 finalRgb = mix(rgb, inked(rgb, inkD), isSolid);
  return vec4(finalRgb, clamp(alpha, 0.0, 1.0));
}
`,
});
