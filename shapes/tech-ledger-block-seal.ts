// Custom shapes for tech.ledger-block-seal: a dark beveled isometric archive plinth and a
// rising column of pale translucent glass ledger slabs whose internal edge light climbs up
// the newly seated block and settles into a steady archive glow.
import { defineShape } from '../core/define.ts';

/**
 * Dark beveled isometric archive plinth grounding the ledger slab column:
 * - c0 (`primary`): recessed socket groove and subtle top bevel catch-light
 * - c1 (`secondary`): heavy dark stepped slate-plinth body and deep side facets
 * - c2 (`accent`): bright alignment edge ticks pulsing as the new glass slab lifts off
 */
export const ledgerDarkPlinth = defineShape({
  name: 'ledger-dark-plinth',
  about:
    'A dark beveled isometric archive plinth beneath the slab column: c1 stepped dark stone body, c0 socket groove, c2 corner alignment ticks.',
  params: { open: 1, glow: 0.6 },
  glsl: `vec4 shape(vec2 uv) {
  float op = clamp(p_open, 0.0, 1.0);
  if (op <= 0.02) return vec4(0.0);

  float edgeM = (1.0 - smoothstep(0.85, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.85, 0.98, abs(uv.y)));
  float flatMode = step(EDGE, 0.2);

  float sc = 0.35 + 0.65 * op;
  // Isometric diamond/hexagonal stepped pedestal inside [-0.80, 0.80].
  float topY = 0.14 * sc;
  float slabH = 0.28 * sc;
  float halfW = 0.76 * sc;
  float halfD = 0.34 * sc;

  // Top isometric diamond face centred at (0, topY).
  vec2 tp = uv - vec2(0.0, topY);
  float dTop = (abs(tp.x) / halfW + abs(tp.y) / halfD - 1.0) * 0.36;

  // Lower extruded dark plinth side walls hanging from the lower diamond edge down by slabH.
  float vEdge = topY - halfD * (1.0 - clamp(abs(uv.x) / halfW, 0.0, 1.0));
  float dSide = max(abs(uv.x) - halfW, max((vEdge - slabH) - uv.y, uv.y - vEdge));
  float dPlinth = min(dTop, dSide);

  float topMask = fillw(dTop, 0.24);
  float sideMask = fillw(dSide, 0.24);
  float solidA = max(topMask, sideMask);

  // Deep dark slate-stone plinth using c1 (shaded left/right facets) + recessed c0 socket rim + c2 edge ticks.
  float rightSide = step(0.0, uv.x);
  vec3 sideRgb = mix(c1 * 0.68, c1 * 0.46, rightSide);
  // Subtle chamfer highlight along the central front vertical ridge of the plinth.
  float frontRidge = (1.0 - smoothstep(0.0, 0.045, abs(uv.x))) * sideMask * (1.0 - topMask);
  sideRgb = mix(sideRgb, c0 * 0.78, frontRidge * 0.55);

  // Top face: dark polished stone with an inset luminous socket diamond waiting for the slab stack!
  float sockR = abs(tp.x) / (halfW * 0.72) + abs(tp.y) / (halfD * 0.72);
  float sockRim = stroke(sockR - 1.0, mix(0.11, 0.14, flatMode)) * topMask;
  vec3 topRgb = mix(c1 * 0.82, c0 * 0.78, 0.24 + 0.18 * (1.0 - clamp(sockR, 0.0, 1.0)));
  topRgb = mix(topRgb, c0 * 1.02, sockRim * 0.75);

  // Corner alignment ticks along the front rim glowing in c2 accent!
  float tickRim = stroke(abs(tp.x) / halfW + abs(tp.y) / halfD - 0.94, mix(0.08, 0.10, flatMode)) * topMask;
  float cornerT = step(0.55 * halfW, abs(tp.x)) + step(0.58 * halfD, abs(tp.y));
  topRgb = mix(topRgb, c2 * (1.05 + 0.25 * p_glow), clamp(tickRim * cornerT * 0.9, 0.0, 1.0));

  vec3 rgb = mix(sideRgb, topRgb, topMask);
  rgb = inked(rgb, dPlinth);

  float rimGlow = halo(max(dPlinth, 0.0), 0.11) * (0.24 + 0.18 * p_glow) * op * (1.0 - flatMode);
  if (solidA < 0.01) rgb = mix(c0, c2, 0.6);

  float a = clamp(solidA * op + rimGlow, 0.0, 1.0);
  a = mix(a, step(0.5, solidA) * step(0.18, op), flatMode);
  a *= mix(edgeM, step(0.5, edgeM), flatMode);
  return vec4(rgb, a);
}`,
});

/**
 * Isometric 3D column of stacked pale-glass ledger slabs plus a newly lifting top slab that
 * rises off the plinth, slides smoothly into alignment on top of the column, and settles with
 * a soft internal light climbing its bevelled edges before fading to a steady glow:
 * - c0 (`primary`): pale glass slab faces and cool frosted internal sheen
 * - c1 (`secondary`): deeper refractive slab shadows, right-hand bevel facets and hash-etch notches
 * - c2 (`accent`): climbing internal edge-seal light wave and locked horizontal seam glow
 */
export const ledgerSlabColumn = defineShape({
  name: 'ledger-slab-column',
  about:
    'Isometric column of pale-glass ledger slabs with a new slab lifting, sliding into place and lighting its edges: c0 glass body, c1 refractive side facets, c2 climbing internal edge light.',
  params: { open: 1, progress: 0.5, slabH: 0.22, count: 3, glowTint: 0.55, riseSpeed: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float op = clamp(p_open, 0.0, 1.0);
  if (op <= 0.02) return vec4(0.0);

  float edgeM = (1.0 - smoothstep(0.86, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.86, 0.98, abs(uv.y)));
  float flatMode = step(EDGE, 0.2);

  float prog = clamp(p_progress, 0.0, 1.0);
  float sH = clamp(p_slabH, 0.12, 0.32);
  float nOlder = clamp(floor(p_count + 0.5), 2.0, 4.0);
  float gTint = clamp(p_glowTint, 0.0, 1.0);
  float rSpd = clamp(p_riseSpeed, 0.45, 2.0);

  float sc = 0.34 + 0.66 * op;
  float halfW = 0.46 * sc;
  float halfD = 0.165 * sc;
  // Scale vertical step neatly so even 5 thick slabs stay cleanly inside [-0.66, +0.76] with generous quad margin.
  float thick = sH * (0.86 - 0.10 * (nOlder - 2.0)) * sc;
  float stepY = thick * 1.10;
  float baseY = -0.58;

  // Motion phases for the rising new slab (scaled cleanly by riseSpeed):
  // 1) Lift smoothly off the dark plinth ledge, 2) Slide horizontally into alignment, 3) Settle onto the column!
  float liftEnd = clamp(0.36 / rSpd, 0.20, 0.50);
  float seatAt = clamp(liftEnd + 0.16 / rSpd, 0.32, 0.64);
  float liftU = clamp(prog / max(liftEnd, 0.06), 0.0, 1.0);
  float liftEase = liftU * liftU * (3.0 - 2.0 * liftU);
  float slideStart = liftEnd * 0.65;
  float slideU = clamp((prog - slideStart) / max(seatAt - slideStart, 0.08), 0.0, 1.0);
  float slideEase = slideU * slideU * (3.0 - 2.0 * slideU);
  // Subtle settling bounce right as the slab lands on the stack!
  float sinceSeat = max(0.0, prog - seatAt);
  float settleDrop = (1.0 - slideEase) * 0.14 + exp(-sinceSeat * 18.0) * sin(sinceSeat * 32.0) * 0.015 * step(seatAt, prog);

  // Climbing internal edge light wave running from bottom seam up all four bevels of the newly seated slab, then fading to steady glow!
  float climbPos = clamp(sinceSeat * (2.6 + 0.8 * rSpd), 0.0, 1.35);
  float steadyGlow = smoothstep(0.0, 0.10, sinceSeat) * (0.40 + 0.60 * exp(-sinceSeat * 3.2));

  float minD = 10.0;
  vec3 bestRgb = c0;
  float bestEdge = 0.0;
  float totalSlabs = nOlder + 1.0;

  // Painter's order bottom-to-top: each higher isometric slab cleanly overlaps the top face of the slab beneath it!
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    if (fi < totalSlabs) {
      float isNew = step(nOlder - 0.5, fi);
      float targetY = baseY + fi * stepY;

      // Older slabs stand solidly in the column; the new slab lifts from lower-left plinth ledge and slides smoothly into place!
      float cx = isNew * (-0.40 * (1.0 - slideEase));
      float cy = mix(targetY, mix(baseY - 0.02, targetY + settleDrop, liftEase), isNew);

      // Isometric diamond top face centred at (cx, cy + thick).
      float topC = cy + thick;
      vec2 tp = uv - vec2(cx, topC);
      float dTop = (abs(tp.x) / halfW + abs(tp.y) / halfD - 1.0) * 0.28;

      // Extruded left & right vertical bevel faces hanging down by thick from the lower V-edge of the diamond.
      float vEdge = topC - halfD * (1.0 - clamp(abs(uv.x - cx) / halfW, 0.0, 1.0));
      float dSide = max(abs(uv.x - cx) - halfW, max((vEdge - thick) - uv.y, uv.y - vEdge));
      float dSlab = min(dTop, dSide);

      if (dSlab < 0.015) {
        minD = min(minD, dSlab);
        float inTop = step(dTop, dSide);
        float onRight = step(cx, uv.x);

        // Local vertical fraction (0 at bottom seam of this slab .. 1 at top bevel rim).
        float vFrac = clamp((uv.y - (vEdge - thick)) / max(thick, 0.02), 0.0, 1.0);
        // Distance to the 3 crisp isometric bevel edges (outer silhouette, front ridge, and top rim V-edge).
        float dOuter = abs(dSlab);
        float dFrontRidge = abs(uv.x - cx) * (1.0 - inTop);
        float dTopSeam = abs(uv.y - vEdge);
        float dBevel = min(dOuter, min(dFrontRidge, dTopSeam));
        float edgeW = mix(0.022, 0.028, flatMode);
        float edgeMask = smoothstep(edgeW, 0.002, dBevel);

        // Subtle hash-record ledger notches etched into the left sunlit face of each slab.
        float notch = (1.0 - smoothstep(0.006, 0.025, abs(vFrac - 0.5)))
          * step(0.18 * halfW, abs(uv.x - cx))
          * step(abs(uv.x - cx), 0.68 * halfW)
          * step(0.45, fract(abs(uv.x - cx) * 14.0 + fi * 0.37))
          * (1.0 - inTop);

        // Pale translucent glass base colour: bright sunlit c0 top, cool tinted left face, deeper c1 right shadow face.
        vec3 topCol = mix(c0 * 1.06, mix(c0, c2, 0.45) * 1.12, gTint * 0.65);
        vec3 leftCol = mix(c0 * 0.90, c1 * 0.98, 0.26);
        vec3 rightCol = mix(c1 * 0.72, c0 * 0.82, 0.22 + 0.16 * gTint);
        vec3 faceRgb = mix(mix(leftCol, rightCol, onRight), topCol, inTop);

        // Soft internal edge light: older slabs hold a steady archival seam glow; the new slab has a bright wave climbing its edges!
        float olderGlow = (1.0 - isNew) * (0.28 + 0.18 * (fi / max(nOlder, 1.0)) + 0.24 * steadyGlow);
        float waveBand = exp(-pow(abs((vFrac - climbPos) * 4.5), 2.0)) * step(seatAt, prog);
        float newGlow = isNew * (0.25 + 0.95 * waveBand + 0.55 * steadyGlow);
        float glowAmt = clamp(olderGlow + newGlow, 0.0, 1.35);

        // Tint the internal light smoothly between pale c0 glass and vibrant c2 accent via glowTint!
        vec3 lightCol = mix(mix(c0, c2, 0.35), c2 * 1.18, clamp(0.25 + 0.75 * gTint, 0.0, 1.0));
        // Subtle internal luminous core gradient climbing up the glass face.
        faceRgb = mix(faceRgb, lightCol, clamp((0.14 + 0.34 * waveBand * isNew + 0.16 * steadyGlow) * (0.55 + 0.45 * gTint), 0.0, 0.78));
        // Etched ledger hash notches glow softly along the face.
        faceRgb = mix(faceRgb, lightCol * 1.08, notch * (0.55 + 0.35 * glowAmt));
        // Bright crisp bevel edge light climbing every edge of the slab!
        faceRgb = mix(faceRgb, lightCol * (1.02 + 0.25 * glowAmt), clamp(edgeMask * (0.52 + 0.62 * glowAmt), 0.0, 1.0));

        bestRgb = faceRgb;
        bestEdge = max(bestEdge, edgeMask * glowAmt);
      } else {
        minD = min(minD, dSlab);
      }
    }
  }

  float mask = fillw(minD, 0.24);
  vec3 rgb = inked(bestRgb, minD * 1.25);

  float glassHalo = halo(max(minD, 0.0), 0.11) * (0.30 + 0.28 * steadyGlow + 0.18 * gTint) * op * (1.0 - flatMode);
  if (mask < 0.01) rgb = mix(c0, c2, 0.4 + 0.5 * gTint);

  // Pale glass translucency in soft mode; 100% opaque solid glass slabs in flat/toon/pixel!
  float glassA = clamp(mask * (0.84 + 0.16 * clamp(bestEdge, 0.0, 1.0)) * op + glassHalo, 0.0, 1.0);
  float flatA = step(0.5, mask) * step(0.16, op);
  float outA = mix(glassA, flatA, flatMode);
  outA *= mix(edgeM, step(0.5, edgeM), flatMode);
  return vec4(rgb, outA);
}`,
});
