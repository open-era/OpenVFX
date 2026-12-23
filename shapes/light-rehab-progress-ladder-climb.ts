// Shapes for light.rehab-progress-ladder-climb: a wooden practice ladder whose lowest-rung lamp flickers into
// life as the first session ends, settling into a steady warm glow shared upward across the rungs above.
import { defineShape } from '../core/define.ts';

/** Wooden practice ladder with twin slightly tapered rails and horizontal rungs that catch upward warm light. */
export const rehabLadderFrame = defineShape({
  name: 'rehab-ladder-frame',
  about:
    'A wooden practice ladder: c0 oak rails and rungs, c1 bevel highlight, c2 warm upward bounce light shared ' +
    'from the lowest-rung lamp across the rungs above.',
  params: {
    /** Half-width between the two upright rails in uv units. */
    railX: 0.36,
    /** Rail thickness (half-width of each upright rail) in uv units. */
    railW: 0.055,
    /** Number of horizontal rungs (3..7, rounded). */
    rungs: 5,
    /** Warm upward bounce illumination 0..1 spreading from the lowest rung. */
    bounce: 0,
    /** Open/close scale 0..1 anchored on the lowest rung so the lamp stays seated cleanly. */
    reveal: 1,
    /** 1 for flat/solid themes, 0 for soft themes. */
    solid: 0,
  },
  glsl: `
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float rev = clamp(p_reveal, 0.0, 1.0);
  float on = step(mix(0.02, 0.08, S), rev);

  // Anchor open/close scaling squarely on the lowest rung (uv.y = -0.58) so the lamp never detaches.
  vec2 p = vec2(uv.x / max(0.65 + 0.35 * rev, 0.05), (uv.y + 0.58) / max(rev, 0.05) - 0.58);
  float rx = max(p_railX, 0.12);
  float rw = max(p_railW, mix(0.022, 0.85 * PIXEL, S));
  float topY = 0.74;
  float botY = -0.74;
  float midY = (topY + botY) * 0.5;
  float halfLen = (topY - botY) * 0.5;

  // Slight gentle perspective taper toward the top of the practice ladder.
  float tY = clamp((p.y - botY) / max(topY - botY, 0.01), 0.0, 1.0);
  float curRx = rx * (1.0 - 0.08 * tY);

  // Twin vertical wooden side rails.
  vec2 qRail = abs(vec2(abs(p.x) - curRx, p.y - midY)) - vec2(max(rw - 0.015, 0.002), max(halfLen - 0.015, 0.002));
  float dRails = length(max(qRail, 0.0)) + min(max(qRail.x, qRail.y), 0.0) - 0.015;

  // Horizontal wooden rungs evenly spaced from y = -0.58 (lowest) to y = +0.58 (top).
  float nRungs = clamp(floor(p_rungs + 0.5), 3.0, 7.0);
  float rungH = max(rw * 0.72, mix(0.016, 0.75 * PIXEL, S));
  float dRungs = 10.0;
  float rungLit = 0.0;
  for (int i = 0; i < 7; i++) {
    float fi = float(i);
    if (fi < nRungs) {
      float frac = fi / max(nRungs - 1.0, 1.0);
      float ry = mix(-0.58, 0.58, frac);
      float rtY = clamp((ry - botY) / max(topY - botY, 0.01), 0.0, 1.0);
      float span = rx * (1.0 - 0.08 * rtY);
      vec2 qR = abs(vec2(p.x, p.y - ry)) - vec2(max(span, 0.01), rungH);
      float dR = length(max(qR, 0.0)) + min(max(qR.x, qR.y), 0.0);
      dRungs = min(dRungs, dR);
      // Warm underside bounce from the lowest-rung lamp rises steadily up the ladder.
      float under = smoothstep(ry + rungH * 0.9, ry - rungH * 0.9, p.y);
      float reach = clamp(p_bounce * 1.65 - frac * 0.65, 0.0, 1.0);
      float nearR = 1.0 - smoothstep(0.0, rungH * 1.6, abs(p.y - ry));
      rungLit = max(rungLit, nearR * reach * (0.50 + 0.50 * under));
    }
  }

  float d = min(dRails, dRungs);
  float bodyA = fill(d) * on;
  float glowA = (1.0 - S) * EDGE * 0.24 * halo(max(d, 0.0), 0.06) * on;
  float a = max(bodyA, glowA);

  // Subtle woodgrain bevels plus warm shared lamp light climbing the rails and rungs.
  float grain = 0.5 + 0.5 * sin(p.y * 26.0 + p.x * 14.0);
  float innerFace = 1.0 - smoothstep(0.0, curRx * 1.1, abs(p.x));
  float railWarm = clamp(p_bounce * (1.25 - tY * 0.72), 0.0, 1.0) * (0.35 + 0.65 * innerFace);
  vec3 col = mix(c0, c1, clamp(0.18 + 0.16 * grain * (1.0 - 0.5 * S) + railWarm * 0.30, 0.0, 0.65));
  col = mix(col, c2, clamp(max(rungLit * 0.80, railWarm * 0.48), 0.0, 0.84));

  float inkD = d * max(1.0, 0.11 / max(rw, 0.02));
  return vec4(inked(col, inkD), clamp(a, 0.0, 1.0));
}`,
});

/** Crisp shared warm light highlights kissing the rungs above the lowest lamp as its steady glow rises. */
export const rehabRungSharedLight = defineShape({
  name: 'rehab-rung-shared-light',
  about:
    'Warm light shared across the rungs above the lowest lamp: c0 warm rim light, c1 inner glow, c2 bright catch. ' +
    'Flat themes keep full opacity and modulate band width and warmth so pixel art never dithers.',
  params: {
    /** Half-width matching the ladder rails in uv units. */
    railX: 0.36,
    /** Number of rungs (3..7, rounded). */
    rungs: 5,
    /** Vertical share progress 0..1 sweeping upward from rung 1 to the top rung. */
    reach: 1,
    /** Highlight band thickness in uv units. */
    width: 0.055,
    /** 1 for flat/solid themes, 0 for soft themes. */
    solid: 0,
  },
  thin: 'width',
  glsl: `
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float w = p_width * 0.5;
  float cutoff = mix(1.1 * px, 0.34 * PIXEL, step(0.001, PIXEL));
  float on = step(mix(1e-4, cutoff, S), w) * step(0.02, p_reach);

  float rx = max(p_railX, 0.12);
  float nRungs = clamp(floor(p_rungs + 0.5), 3.0, 7.0);
  float drawW = max(w, 0.72 * PIXEL * S);

  float bestA = 0.0;
  float bestWarm = 0.0;
  for (int i = 0; i < 7; i++) {
    float fi = float(i);
    if (fi < nRungs) {
      float frac = fi / max(nRungs - 1.0, 1.0);
      float ry = mix(-0.58, 0.58, frac);
      float rtY = clamp((ry + 0.74) / 1.48, 0.0, 1.0);
      float span = rx * (1.0 - 0.08 * rtY) * 0.88;
      // Rung 0 lights first; rungs above share the glow progressively upward so even the top rung catches warmth.
      float share = clamp((p_reach * 1.55 - frac * 0.88) / 0.32, 0.0, 1.0);
      float falloff = mix(1.0, 0.72, frac);
      float rw = drawW * mix(1.12, 0.76, frac) * share;
      float rungOn = step(mix(1e-4, cutoff * 0.85, S), rw);
      // Hug the glowing underside and front face of each rung cleanly between the rails.
      vec2 q = abs(vec2(uv.x, uv.y - (ry - rw * 0.25))) - vec2(span * (0.45 + 0.55 * share), max(rw, 0.002));
      float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
      float centerFocus = 1.0 - 0.42 * pow(clamp(abs(uv.x) / max(span, 0.01), 0.0, 1.0), 2.0);
      // Flat themes keep opaque coverage (no alpha below 1.0) so pixel art never checkerboards upper rungs.
      float aBody = fillw(d, 0.16) * mix(falloff * share, 1.0, S) * rungOn;
      float aGlow = (1.0 - S) * EDGE * 0.68 * halo(max(d, 0.0), rw * 3.2 + 0.05) * falloff * share * centerFocus;
      float aR = max(aBody, aGlow);
      if (aR > bestA) {
        bestA = aR;
        bestWarm = centerFocus * falloff * share;
      }
    }
  }

  vec3 col = mix(c0, c1, clamp(bestWarm * 0.72, 0.0, 0.80));
  col = mix(col, c2, clamp(pow(bestWarm, 1.8) * 0.68, 0.0, 0.82));
  return vec4(col, clamp(bestA * on, 0.0, 1.0));
}`,
});

/** Single warm practice lamp seated cleanly on the lowest rung, flickering to life and settling into steady amber. */
export const rehabLowestLamp = defineShape({
  name: 'rehab-lowest-lamp',
  about:
    'A warm small lantern mounted on the lowest rung of a wooden ladder: c0 warm glass globe, c1 brass base collar, ' +
    'c2 hot luminous filament centre. Flickers to life with lit 0..1.',
  params: {
    /** Globe radius in uv units. */
    radius: 0.40,
    /** Illumination state: 0 resting unlit lamp .. 1 steady warm glow. */
    lit: 1,
    /** Open/close scale 0..1. */
    reveal: 1,
    /** 1 for flat/solid themes, 0 for soft themes. */
    solid: 0,
  },
  glsl: `
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float rev = clamp(p_reveal, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float R = max(p_radius * rev, 0.002);
  float on = step(mix(0.004, 1.4 * px, S), R);
  float lit = clamp(p_lit, 0.0, 1.35);

  // Rounded lantern globe seated neatly ON TOP of the lowest rung (origin uv.y = 0 is the lowest rung centre).
  vec2 gUv = uv - vec2(0.0, R * 0.82);
  float rGlobe = length(gUv * vec2(1.06, 0.94));
  float dGlobe = rGlobe - R;

  // Compact brass mounting bracket hugging the lowest rung right beneath the globe.
  vec2 qBase = abs(uv - vec2(0.0, -R * 0.04)) - vec2(R * 0.72, R * 0.24);
  float dBase = length(max(qBase, 0.0)) + min(max(qBase.x, qBase.y), 0.0);

  // Small domed lantern finial cap atop the glass globe.
  vec2 qCap = abs(uv - vec2(0.0, R * 1.84)) - vec2(R * 0.38, R * 0.15);
  float dCap = length(max(qCap, 0.0)) + min(max(qCap.x, qCap.y), 0.0);

  float dHousing = min(dBase, dCap);
  float dAll = min(dGlobe, dHousing);

  float rn = clamp(rGlobe / R, 0.0, 1.0);
  float fil = pow(clamp(1.0 - rn, 0.0, 1.0), mix(2.2, 1.05, clamp(lit, 0.0, 1.0)));

  // Soft outer lantern bloom grows warmly as lit increases and fades cleanly well inside the quad edge.
  float quadFade = 1.0 - smoothstep(0.72, 0.96, length(uv));
  float bloomA = (1.0 - S) * EDGE * (0.16 + 0.72 * clamp(lit, 0.0, 1.2)) * halo(max(dGlobe, 0.0), R * (0.45 + 0.72 * clamp(lit, 0.0, 1.2))) * quadFade * on;
  float bodyA = fill(dAll) * on;
  float a = max(bodyA, bloomA);

  // Colouring: unlit globe reads softly in c1/c0; lit globe glows vividly from c0 through hot c2 filament.
  vec3 globeCol = mix(mix(c1, c0, 0.40), c0, clamp(lit, 0.0, 1.0));
  globeCol = mix(globeCol, c2, clamp(fil * (0.16 + 0.84 * clamp(lit, 0.0, 1.1)), 0.0, 0.96));
  float isHousing = fillw(dHousing, 0.2) * (1.0 - fillw(dGlobe, 0.2));
  vec3 col = mix(globeCol, mix(c1, c0, 0.25 * clamp(lit, 0.0, 1.0)), isHousing);

  float inkD = dAll * max(1.0, 0.10 / max(R, 0.05));
  return vec4(inked(col, inkD), clamp(a, 0.0, 1.0));
}`,
});

/** Warm rising cone and radial lantern sunbeams radiating upward from the lowest rung behind the ladder. */
export const rehabSharedGlow = defineShape({
  name: 'rehab-shared-glow',
  about:
    'A warm upward-reaching glow and subtle sunbeams from the lowest-rung lamp bathing the rungs above: ' +
    'c0 outer amber aura, c1 warm inner lantern light, c2 upper shared beam accent.',
  params: {
    /** Outer reach in uv units. */
    radius: 0.92,
    /** Beam/ray width in uv units for flat themes (thinned to 0 for ghost-free close). */
    width: 0.10,
    /** Warmth strength 0..1.6. */
    warmth: 1,
    /** 1 for flat/solid themes, 0 for soft themes. */
    solid: 0,
  },
  thin: 'width',
  glsl: `
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float w = p_width * 0.5;
  float cutoff = mix(1.2 * px, 0.42 * PIXEL, step(0.001, PIXEL));
  float on = step(mix(1e-4, cutoff, S), w);

  float R = max(p_radius, 0.05);
  float warm = clamp(p_warmth, 0.0, 1.6);
  // Lamp origin sits in the lower portion of the glow quad (uv.y = -0.42) so light fans naturally upward.
  vec2 fromLamp = uv - vec2(0.0, -0.42);
  float rLamp = length(fromLamp * vec2(1.12, 0.68));
  float rQuad = length(uv);
  float edgeFade = 1.0 - smoothstep(R * 0.74, R, rQuad);

  // Soft themes: silky upward warm pool + gentle radial beam shafts bathing all upper rungs.
  float upwardBias = smoothstep(-0.26, 0.42, fromLamp.y);
  float ang = atan(fromLamp.y, fromLamp.x) - 1.5707963;
  float fanCone = pow(clamp(1.0 - rLamp / max(R * 1.12, 0.01), 0.0, 1.0), 1.65) * (0.45 + 0.55 * upwardBias);
  float raySoft = (0.5 + 0.5 * cos(ang * 7.0)) * (1.0 - smoothstep(0.25, 1.1, abs(ang))) * fanCone * 0.35;
  float corePool = exp(-pow(length(fromLamp) / 0.32, 2.0)) * 0.68;
  float rawSoft = (fanCone * 0.80 + raySoft + corePool) * warm * edgeFade;
  float softA = (rawSoft / (1.0 + rawSoft * 0.85)) * step(0.002, p_width);
  vec3 softCol = mix(c0, c1, clamp(corePool + 0.26 * (1.0 - upwardBias), 0.0, 0.86));
  softCol = mix(softCol, c2, clamp(upwardBias * 0.42 + raySoft * 0.4, 0.0, 0.55));

  // Flat themes: crisp graphic upward sunbeam fan (5 tapered lantern rays + neat base halo seated behind globe)
  // radiating behind the wooden ladder — shrinks cleanly away to 0 with zero dither or stray arcs.
  float drawW = max(w, 0.78 * PIXEL * S);
  float beamLen = clamp(0.32 + 0.58 * clamp(warm, 0.0, 1.4), 0.25, 0.92) * clamp(p_width / 0.08, 0.0, 1.15);
  vec2 discFrom = uv - vec2(0.0, -0.30);
  float rBase = length(discFrom);
  float dDisc = rBase - min(0.24, beamLen * 0.36);
  float rayD = 10.0;
  for (int i = 0; i < 5; i++) {
    float aRay = (float(i) - 2.0) * 0.36;
    vec2 rP = rot2(-aRay) * fromLamp;
    // Ray rises upward (+y in rotated frame) from 0.14 to beamLen, widest in middle and gently pointed.
    float rayH = beamLen * (1.0 - 0.14 * abs(float(i) - 2.0));
    float yMid = 0.16 + rayH * 0.45;
    float yHalf = max(rayH * 0.45, 0.01);
    float taper = 1.0 - 0.52 * clamp((rP.y - 0.16) / max(rayH, 0.01), 0.0, 1.0);
    vec2 qRay = abs(rP - vec2(0.0, yMid)) - vec2(max(drawW * 0.82 * taper, 0.002), yHalf);
    float dR = length(max(qRay, 0.0)) + min(max(qRay.x, qRay.y), 0.0);
    rayD = min(rayD, dR);
  }
  float flatA = max(fill(dDisc), fillw(rayD, 0.16)) * on * step(rQuad, R * 0.96);
  vec3 flatCol = mix(c0, c1, clamp(fill(dDisc) * 0.8 + (1.0 - clamp(rBase / max(beamLen, 0.1), 0.0, 1.0)) * 0.45, 0.0, 0.92));

  vec3 col = mix(softCol, flatCol, S);
  float a = mix(softA, flatA, S);
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});
