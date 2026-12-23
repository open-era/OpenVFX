// Shapes for earth.brass-sentinel-spring-stride: a 2.5D clockwork mainspring coil stack and a toothed ratchet collar.
import { defineShape } from '../core/define.ts';

/**
 * Stacked helical clockwork mainspring coils with a central steel piston rod and brass end-caps.
 * Front coil loops wrap over back coil loops with a gleaming tension band along each front wire.
 * Colours: c0 = front coils (primary), c1 = back coils & housing (secondary), c2 = tension sheen (core).
 */
export const mainspringCoils = defineShape({
  name: 'mainspring-coils',
  about:
    'A vertical stack of helical clockwork mainspring coils over a central piston rod and end-caps. ' +
    'Animate extend down to compress and bulge the rings, then snap extend up to launch.',
  params: {
    /** Number of helical coil turns, 3..8. Rounded to a whole number. */
    coils: 5,
    /** Vertical extension of the spring stack, 0.30 (tightly compressed) to 0.96 (sprung open). */
    extend: 0.6,
    /** Outward barrel bulge of middle coils under compression, 0..0.42. */
    bulge: 0.14,
    /** Half-thickness of each coil wire in uv units. */
    wire: 0.056,
    /** Brightness and width of the compressed-steel tension highlight band along each coil, 0..1. */
    tension: 0.5,
    /** Vertical perspective curvature of each elliptical loop, 0..0.24. */
    tilt: 0.11,
    /** Overall reveal scale 0..1 so flat themes can shrink the spring shut cleanly with no ghosting. */
    open: 1,
  },
  thin: 'wire',
  glsl: `vec4 coilOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  float openS = clamp(p_open, 0.0, 1.0);
  // In flat/pixel themes, cut cleanly before the spring shrinks into a fragile sliver or stray dots.
  float minOpen = EDGE < 0.2 ? 0.24 : 0.06;
  if (openS < minOpen || p_wire < 0.008) return vec4(0.0);

  float coils = clamp(floor(p_coils + 0.5), 1.0, 8.0);
  float yBase = -0.86;
  float stackH = max(0.36, 1.66 * p_extend) * openS;
  float yTop = yBase + stackH;
  float stepH = stackH / coils;

  // Cap wire thickness relative to coil pitch so every ring keeps a visible gap between turns even in pixel art.
  float maxPitchWire = max(stepH * 0.32, PIXEL * 0.55);
  float wireW = min(max(p_wire * openS, PIXEL * 0.6), maxPitchWire);
  float wireB = wireW * 0.70;
  float inkScale = max(1.0, 0.078 / max(wireW, 1e-4));

  // Narrow central steel piston rod running inside the coil stack.
  float rodW = max(0.078 * openS, PIXEL * 0.58);
  float rodMid = 0.5 * (yBase + yTop);
  float dRod = sdRoundBox(vec2(uv.x, uv.y - rodMid), vec2(rodW, max(stackH * 0.5, 0.02)), 0.02 * openS);

  // Top and bottom brass spring seat collars.
  float capW = 0.64 * openS;
  float capH = max(0.044 * openS, PIXEL * 0.62);
  float dBotCap = sdRoundBox(vec2(uv.x, uv.y - yBase), vec2(capW, capH), 0.02 * openS);
  float dTopCap = sdRoundBox(vec2(uv.x, uv.y - yTop), vec2(capW * 0.92, capH), 0.02 * openS);
  float dCaps = min(dBotCap, dTopCap);

  // Accumulate closest back-loop SDF and front-loop SDF across up to 8 coils.
  float dBack = 10.0;
  float dFront = 10.0;
  float frontDy = 0.0;
  float frontNx = 0.0;
  float slantCap = min(stepH * 0.22, 0.068);
  float archCap = min(p_tilt * openS, stepH * 0.40);

  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    if (fi < coils) {
      float s = (fi + 0.5) / coils;
      float cy = mix(yBase + capH + wireW * 0.95, yTop - capH - wireW * 0.95, s);
      float barrel = 1.0 + p_bulge * sin(3.14159265 * s);
      float rx = 0.60 * barrel * openS;
      float nx = clamp(uv.x / max(rx, 0.01), -1.0, 1.0);
      float arch = archCap * (1.0 - nx * nx);
      float slant = nx * slantCap;

      // Back half of the helix arches gently upward behind the piston rod.
      float yBack = cy + arch * 0.52 + slant;
      float dB = length(vec2(max(abs(uv.x) - rx, 0.0), uv.y - yBack)) - wireB;
      dBack = min(dBack, dB);

      // Front half of the helix arches downward toward the viewer, framing crisp gaps between rings.
      float yFront = cy - arch * 0.64 - slant;
      float dyF = uv.y - yFront;
      float dF = length(vec2(max(abs(uv.x) - rx, 0.0), dyF)) - wireW;
      if (dF < dFront) {
        dFront = dF;
        frontDy = dyF / max(wireW, 1e-4);
        frontNx = nx;
      }
    }
  }

  // Compression glow in soft themes only, tapered before the quad edge so it never clips.
  float edgeMask = 1.0 - smoothstep(0.84, 1.0, max(abs(uv.x), abs(uv.y)));
  float dAll = min(min(dFront, dBack), min(dRod, dCaps));
  float bloom = EDGE * (0.26 + 0.45 * p_tension) * halo(max(dAll, 0.0), 0.13) * edgeMask;
  vec4 outCol = vec4(mix(c0, c2, 0.35 * p_tension), bloom);

  // Back coil loops (c1: secondary).
  float aBack = fillw(dBack, wireB * 1.4);
  vec3 colBack = inked(c1, dBack * inkScale);
  outCol = coilOver(vec4(colBack, aBack), outCol);

  // Central steel piston rod (c1 with a subtle c2 metallic ridge).
  float rodSheen = exp(-pow(abs((uv.x + rodW * 0.25) / max(rodW * 0.5, 0.01)), 2.0));
  float aRod = fillw(dRod, rodW * 1.5);
  vec3 colRod = inked(mix(c1, c2, 0.28 + 0.36 * rodSheen * (0.5 + 0.5 * p_tension)), dRod * inkScale);
  outCol = coilOver(vec4(colRod, aRod), outCol);

  // Top & bottom brass seat collars (c1 body with c0 machined bevel).
  float capSpec = exp(-pow(abs((uv.x + capW * 0.22) / max(capW * 0.42, 0.01)), 2.0));
  float aCaps = fillw(dCaps, capH * 1.6);
  vec3 colCaps = inked(mix(c1, mix(c0, c2, 0.35 * p_tension), 0.35 + 0.45 * capSpec), dCaps * inkScale);
  outCol = coilOver(vec4(colCaps, aCaps), outCol);

  // Front gleaming coil loops (c0: primary, with compressed-steel c2 specular band along every coil).
  float ridgeY = exp(-pow(abs((frontDy - 0.16) / (0.40 + 0.16 * p_tension)), 2.0));
  float specX = 0.42 + 0.58 * exp(-pow(abs((frontNx + 0.22) / 0.56), 2.0));
  float sheen = clamp(ridgeY * specX * (0.35 + 0.65 * p_tension), 0.0, 1.0);
  float band = mix(smoothstep(0.42, 0.62, sheen), sheen, EDGE);
  float aFront = fillw(dFront, wireW * 1.4);
  vec3 colFront = inked(mix(c0, c2, band * (0.55 + 0.4 * p_tension)), dFront * inkScale);
  outCol = coilOver(vec4(colFront, aFront), outCol);

  return outCol;
}`,
});

/**
 * A notched clockwork ratchet gear ring laid on the flagstones at the sentinel's stance.
 * Colours: c0 = outer toothed ring (accent), c1 = tooth highlight & inner glint (core), c2 = inner hub & spokes (secondary).
 */
export const ratchetGear = defineShape({
  name: 'ratchet-gear',
  about:
    'A toothed clockwork ratchet gear collar with radial spokes. Rotates in crisp ratchet clicks during squat compression and flares on release.',
  params: {
    /** Outer gear radius as a fraction of quad half-size. */
    radius: 0.72,
    /** Rim width of the toothed outer ring. */
    width: 0.13,
    /** Number of ratchet teeth, rounded to a whole number. */
    teeth: 10,
    /** Height of each ratchet tooth in uv units. */
    toothH: 0.11,
    /** Rotation angle in radians. */
    rot: 0,
    /** Tension glint along the tooth tips, 0..1. */
    glint: 0.4,
  },
  thin: 'width',
  glsl: `vec4 gearOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  // Disappear cleanly before thinning to dashed tooth scraps in toon or stray pixels in pixel art.
  float minW = EDGE < 0.2 ? max(0.048, 1.15 * px) : max(0.018, 0.75 * px);
  if (p_width < minW || p_radius < 0.08) return vec4(0.0);

  float r = length(uv);
  float w = max(p_width, PIXEL * 0.85);
  float ang = atan(uv.y, uv.x) - p_rot;
  float teeth = max(4.0, floor(p_teeth + 0.5));
  float k = ang * teeth;
  // Asymmetric smooth ratchet sawtooth wave with zero seam discontinuity at +-PI.
  float rawTooth = 0.5 + 0.38 * sin(k) + 0.16 * sin(2.0 * k - 0.55);
  float tooth = smoothstep(0.18, 0.86, rawTooth);

  // Keep tooth height proportional to rim width so closing never leaves disconnected floating teeth.
  float tH = min(p_toothH, w * 0.95);
  float rOuter = p_radius + tH * tooth;
  float rInner = max(0.08, p_radius - w);
  float dRing = max(r - rOuter, rInner - r);

  // Inner hub collar and 4 radial spokes tying the gear together.
  float hubR = rInner * 0.46;
  float hubW = max(w * 0.52, PIXEL * 0.85);
  float dHub = abs(r - hubR) - hubW * 0.5;
  float spokeW = max(w * 0.42, PIXEL * 0.8);
  float dSpoke = max(abs(sin(2.0 * ang)) * r - spokeW * 0.5, max(r - (rInner + 0.03), hubR - r));
  float dInner = min(dHub, dSpoke);

  float inkRing = max(1.0, 0.095 / max(w, 1e-4));
  float inkHub = max(1.0, 0.095 / max(hubW, 1e-4));

  float edgeMask = 1.0 - smoothstep(0.86, 1.0, r);
  float bloom = EDGE * (0.25 + 0.45 * p_glint) * halo(max(dRing, 0.0), w * 1.4 + 0.04) * edgeMask;
  vec4 outCol = vec4(mix(c0, c1, 0.4 * p_glint), bloom);

  // Inner hub and spokes (c2: secondary).
  float aInner = fillw(dInner, hubW * 1.5);
  vec3 colInner = inked(c2, dInner * inkHub);
  outCol = gearOver(vec4(colInner, aInner), outCol);

  // Outer notched ratchet gear ring (c0: accent, with c1 core highlight on tooth crests).
  float tipMask = smoothstep(0.45, 0.95, tooth) * smoothstep(rInner, rOuter, r);
  float aRing = fillw(dRing, w * 1.4);
  vec3 colRing = inked(mix(c0, c1, tipMask * (0.35 + 0.6 * p_glint)), dRing * inkRing);
  outCol = gearOver(vec4(colRing, aRing), outCol);

  return outCol;
}`,
});
