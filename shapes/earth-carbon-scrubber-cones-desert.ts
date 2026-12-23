// Custom shapes for earth.carbon-scrubber-cones-desert: a sculpted wind-rippled desert dune apron
// and a tall tapering ribbed carbon-scrubber cone tower whose weathered shell sharpens along its
// ribs and warms under sweeping sand-scour gusts.
import { defineShape } from '../core/define.ts';

/**
 * Wind-rippled desert dune apron banking around the foot of a carbon-scrubber cone tower:
 * - c0 (`primary`): sunlit upper dune ridge and wind-swept sand crests
 * - c1 (`secondary`): shaded dune flank and deep wind-ripple troughs
 * - c2 (`accent`): bright windward sand-scour rim light where blown grit banks against the tower
 */
export const scrubberDuneBase = defineShape({
  name: 'scrubber-dune-base',
  about:
    'A smooth wind-rippled desert sand dune apron banking around a cone tower base: c0 sunlit sand crest, c1 shaded troughs, c2 scouring rim light.',
  params: { open: 1, scour: 1, tint: 0.5, drift: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float op = clamp(p_open, 0.0, 1.0);
  if (op <= 0.02) return vec4(0.0);

  float edgeM = (1.0 - smoothstep(0.84, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.84, 0.98, abs(uv.y)));
  float flatMode = step(EDGE, 0.2);
  float scour = clamp(p_scour, 0.2, 2.2);
  float tint = clamp(p_tint, 0.0, 1.0);

  // Smooth lens-shaped sweeping desert sand dune that tapers cleanly to zero at both toes (no vertical clipped walls!).
  float span = max(0.84 * (0.28 + 0.72 * op), 0.08);
  float xn = clamp(uv.x / span, -1.0, 1.0);
  float env = max(0.0, 1.0 - xn * xn);
  float crestCurve = pow(env, 1.35) * (0.34 + 0.05 * sin(xn * 4.2 - 0.6));
  float baseCurve = pow(env, 0.72) * 0.22;

  float midY = -0.14;
  float topY = midY + crestCurve * op;
  float botY = midY - baseCurve * op;

  // Smooth signed distance to the tapered crescent dune lens.
  float centerY = 0.5 * (topY + botY);
  float halfH = max(0.5 * (topY - botY), 0.001);
  float dDune = max(abs(uv.y - centerY) - halfH, abs(uv.x) - span);
  // Smooth the outer corners where topY meets botY.
  float dOut = length(vec2(max(abs(uv.x) - span * 0.96, 0.0), max(abs(uv.y - centerY) - halfH, 0.0)));
  dDune = (dDune > 0.0) ? dOut : dDune;

  float mask = fillw(dDune, 0.26);

  // Sweeping wind-ripple striations across the sand slope (exact periodic phase via p_drift = TAU * U).
  float yFrac = clamp((uv.y - botY) / max(topY - botY, 0.04), 0.0, 1.0);
  float cycles = 1.0 + floor(scour + 0.4);
  float wave = sin(uv.y * 32.0 + xn * 5.6 - p_drift * cycles + sin(xn * 4.0) * 0.7);
  float ripple = 0.5 + 0.5 * wave;
  float rippleStep = mix(ripple, step(0.48, ripple), flatMode);

  // Windward (left) sunlit slope vs shaded leeward (right) slope, warmed by shellTint.
  float sunSide = (1.0 - smoothstep(-0.55, 0.65, xn));
  vec3 sandBase = mix(c1 * 0.86, c0 * (0.94 + 0.14 * tint), 0.30 + 0.54 * sunSide * yFrac);
  vec3 rgb = mix(sandBase * 0.86, mix(c0, c2, 0.28 + 0.32 * tint), rippleStep * (0.42 + 0.28 * yFrac));

  // Bright wind-scoured sand lip hugging the crest where the tower base seats into the dune.
  float crestBand = (1.0 - smoothstep(0.0, 0.09, abs(uv.y - topY))) * (1.0 - smoothstep(0.18, 0.85, abs(xn)));
  rgb = mix(rgb, c2 * 1.12, crestBand * (0.52 + 0.36 * clamp(scour * 0.6, 0.0, 1.0)));
  rgb = inked(rgb, dDune);

  float sandGlow = halo(max(dDune, 0.0), 0.12) * 0.30 * op * (1.0 - flatMode);
  if (mask < 0.01) rgb = mix(c0, c2, 0.5);

  float a = clamp(mask * op + sandGlow, 0.0, 1.0);
  a = mix(a, step(0.5, mask) * step(0.16, op), flatMode);
  a *= mix(edgeM, step(0.5, edgeM), flatMode);
  return vec4(rgb, a);
}`,
});

/**
 * Tall tapering desert carbon-scrubber cone tower with sculpted vertical structural ribs,
 * tiered architectural collar seam, lower intake vent louvres, beveled saucer crown aperture,
 * and periodic sand-scour sheen:
 * - c0 (`primary`): pale weathered cone shell flank and warm patina shift
 * - c1 (`secondary`): deep shaded rib flutes, intake vent louvres and leeward shadow side
 * - c2 (`accent`): sharpened sunlit rib bevels, beveled crown lip, internal fan glow and scour sheen
 */
export const scrubberConeTower = defineShape({
  name: 'scrubber-cone-tower',
  about:
    'A tall tapering desert carbon-scrubber cone tower with sculptural vertical ribs, intake vents and beveled crown: c0 weathered shell, c1 deep flutes, c2 sharp sunlit ribs and crown glow.',
  params: { open: 1, ribDepth: 1, ribCount: 7, shellTint: 0.5, windScour: 1, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float op = clamp(p_open, 0.0, 1.0);
  if (op <= 0.02) return vec4(0.0);

  float edgeM = (1.0 - smoothstep(0.85, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.85, 0.98, abs(uv.y)));
  float flatMode = step(EDGE, 0.2);

  float rDepth = clamp(p_ribDepth, 0.25, 2.0);
  float rCount = clamp(floor(p_ribCount + 0.5), 4.0, 11.0);
  float tint = clamp(p_shellTint, 0.0, 1.0);
  float scour = clamp(p_windScour, 0.25, 2.0);
  float ph = p_phase; // 0..TAU periodic loop phase

  // Anchored firmly at yBot = -0.66 so opening and closing grow/sink straight from the dune with ZERO floating gap!
  float yBot = -0.66;
  float yTop = yBot + 1.24 * op;
  float hNorm = clamp((uv.y - yBot) / max(yTop - yBot, 0.06), 0.0, 1.0);

  // Architectural flared plinth foot, sleek tapering cone shaft, subtle mid-band collar and beveled saucer crown.
  float footFlare = 0.08 * pow(1.0 - hNorm, 3.2);
  float midRing = 0.014 * exp(-pow(abs((hNorm - 0.52) * 26.0), 2.0));
  float crownFlare = 0.055 * exp(-pow(abs((hNorm - 0.96) * 18.0), 2.0));
  float widthScale = 0.42 + 0.58 * smoothstep(0.0, 0.55, op);
  float halfW = (mix(0.45, 0.19, pow(hNorm, 0.92)) + footFlare + midRing + crownFlare) * widthScale;

  // Curved perspective base & crown ellipse offsets so the cone reads as a 3D cylindrical/conical monolith!
  float xNorm = clamp(uv.x / max(halfW, 0.04), -1.0, 1.0);
  float zCyl = sqrt(max(0.0, 1.0 - xNorm * xNorm));
  float botCurve = yBot - 0.052 * zCyl * op;
  float topCurve = yTop - 0.030 * zCyl * op;

  float dSide = abs(uv.x) - halfW;
  float dBody = max(dSide, max(botCurve - uv.y, uv.y - topCurve));

  // Beveled elliptical crown aperture sitting on top of the cone (y = yTop), with isotropic outer distance for crisp halo.
  float capW = max(0.24 * widthScale, 0.04);
  float capH = max(0.066 * op, 0.015);
  vec2 capQ = vec2(uv.x / capW, (uv.y - yTop) / capH);
  float capR = length(capQ);
  float dCap = (capR <= 1.0)
    ? (capR - 1.0) * capH
    : length(vec2(uv.x - capQ.x / capR * capW, (uv.y - yTop) - capQ.y / capR * capH));
  float dTower = min(dBody, dCap);

  float bodyMask = fillw(dBody, 0.24);
  float capMask = fillw(dCap, 0.24);
  float solidA = max(bodyMask, capMask);

  // Perspective-wrapped sculptural vertical ribs (narrow sharpened ridges + recessed shadow bevels, not circus stripes!).
  float theta = asin(clamp(xNorm, -0.995, 0.995));
  float ribArg = theta * rCount * 2.0;
  float ribCrest = pow(max(0.0, cos(ribArg)), mix(1.6, 3.6, clamp((rDepth - 0.35) / 1.45, 0.0, 1.0)));
  // Leeward shadow tucked immediately beside each raised rib ridge.
  float ribShadow = smoothstep(0.15, 0.95, -sin(ribArg)) * clamp(0.32 + 0.42 * rDepth, 0.0, 0.95);
  // Crisp windward highlight bevel catching desert sunlight along each sharpened rib.
  float ribGlint = smoothstep(0.35, 0.95, sin(ribArg + 0.35)) * ribCrest * clamp(0.45 + 0.45 * rDepth, 0.0, 1.15);

  // Periodic sand-scour wave sweeping diagonally up & across the weathered flank (exact 2s loop).
  float scourWave = 0.5 + 0.5 * sin(hNorm * 7.2 - xNorm * 4.2 - ph * 2.0);
  float scourSheen = pow(scourWave, 2.4) * clamp(scour * 0.65, 0.2, 1.15);

  // Strong 3D cylindrical directional lighting: warm sunlit windward left, deep shaded leeward right.
  float sunLit = clamp(0.60 - 0.54 * xNorm + 0.20 * zCyl, 0.12, 1.0);
  float flatSun = mix(sunLit, 0.40 + 0.60 * step(0.42, sunLit), flatMode);

  // Base weathered shell blends c0 (pale sunlit stone) and c1 (shaded leeward slope), warmed by shellTint.
  vec3 sunlitShell = mix(c0 * 0.96, mix(c0, c2, 0.42) * 1.04, tint);
  vec3 shadedShell = mix(c1 * 0.78, mix(c1, c0, 0.28) * 0.88, tint);
  vec3 bodyRgb = mix(shadedShell, sunlitShell, flatSun);

  // Carve deep c1 shadow grooves beside each vertical rib.
  float shadowMix = clamp(ribShadow * (0.34 + 0.34 * rDepth) * (1.15 - 0.4 * flatSun), 0.0, 0.82);
  bodyRgb = mix(bodyRgb, c1 * (0.64 + 0.22 * flatSun), mix(shadowMix, step(0.42, shadowMix) * 0.68, flatMode));

  // Sharpen raised rib ridges & wind-scour sand sheen in c2!
  float ridgeHi = clamp(ribGlint * (0.45 + 0.55 * flatSun) + scourSheen * 0.42 * (0.35 + 0.65 * ribCrest), 0.0, 0.90);
  bodyRgb = mix(bodyRgb, c2 * (1.02 + 0.18 * tint), mix(ridgeHi, step(0.46, ridgeHi) * 0.72, flatMode));

  // Horizontal mid-collar seam band (architectural joint around the middle of the cone).
  float seamLine = (1.0 - smoothstep(0.0, 0.024, abs(hNorm - 0.52)));
  bodyRgb = mix(bodyRgb, c1 * 0.62, seamLine * 0.55);

  // Lower intake vent louvre band with warm inner sorbent glow peeking through the slots.
  float ventBand = smoothstep(0.07, 0.10, hNorm) * (1.0 - smoothstep(0.19, 0.22, hNorm));
  float ventSlots = step(0.25, sin(ribArg));
  float ventMask = ventBand * (1.0 - ventSlots * 0.88) * (1.0 - smoothstep(0.72, 0.90, abs(xNorm)));
  vec3 ventRgb = mix(c1 * 0.52, c2 * 1.08, 0.34 + 0.24 * sin(ph + hNorm * 6.0));
  bodyRgb = mix(bodyRgb, ventRgb, ventMask * 0.85);

  // Upper collar rim band just under the beveled crown saucer.
  float collarBand = smoothstep(0.89, 0.92, hNorm) * (1.0 - smoothstep(0.95, 0.98, hNorm));
  bodyRgb = mix(bodyRgb, mix(c2, c0, 0.30) * 1.08, collarBand * 0.66);

  // Beveled crown saucer cap with slow rotating 3-blade fan shadow inside the aperture (exact 1 turn per period!).
  float fanAng = atan(capQ.y, capQ.x) - ph;
  float fanBlades = 0.5 + 0.5 * cos(fanAng * 3.0);
  float innerHole = (1.0 - smoothstep(0.56, 0.76, capR));
  vec3 rimRgb = mix(c0 * 0.96, c2 * 1.18, smoothstep(0.50, 0.95, capR));
  vec3 fanRgb = mix(c1 * 0.64, c2 * 1.12, mix(fanBlades * 0.75, step(0.52, fanBlades) * 0.75, flatMode));
  vec3 capRgb = mix(rimRgb, fanRgb, innerHole);

  vec3 rgb = mix(bodyRgb, capRgb, capMask);
  rgb = inked(rgb, dTower);

  float rimGlow = halo(max(dTower, 0.0), 0.14) * (0.30 + 0.16 * scour) * op * (1.0 - flatMode);
  if (solidA < 0.01) rgb = mix(c0, c2, 0.6);

  float a = clamp(solidA * op + rimGlow, 0.0, 1.0);
  a = mix(a, step(0.5, solidA) * step(0.16, op), flatMode);
  a *= mix(edgeM, step(0.5, edgeM), flatMode);
  return vec4(rgb, a);
}`,
});
