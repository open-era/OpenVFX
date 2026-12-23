// Shapes for energy.telekinesis-lift-ripple:
// 1. telekinesisBase: surface anchor pad beneath the lifted object with concentric pond-ripple tremors.
// 2. telekinesisRippleRing: a single wobbling horizontal halo ring spreading outward like a ripple on a pond.
// 3. telekinesisColumn: airy telekinetic updraft aura with rising levitation wave arcs connecting surface to lift height.
import { defineShape } from '../core/define.ts';

const OVER_GLSL = `
vec4 tkOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
`;

export const telekinesisBase = defineShape({
  name: 'telekinesis-base',
  about:
    'Surface anchor pad under a telekinetic lift: c0 deep base pool, c1 bright perimeter ring, c2 accent inner ripple marks.',
  params: {
    /** Outer radius as a fraction of the quad half-size. */
    radius: 0.78,
    /** Ring rim thickness in uv units. */
    width: 0.09,
    /** Pond-ripple wobble amplitude, 0.15..2.0. */
    wobble: 1,
    /** 1 for animated tremor waves, 0 for calm reduced motion. */
    drift: 1,
    /** 1 for opaque flat-theme graphic, 0 for soft translucent pool. */
    solid: 0,
    /** Per-play phase offset, 0..1. */
    phase: 0,
  },
  thin: 'width',
  glsl: `${OVER_GLSL}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float R = p_radius;
  float w = p_width;
  if (R < 0.02 || w < 0.002) return vec4(0.0);

  float len = length(uv);
  float ang = atan(uv.y, uv.x);
  // Compensate vertical foreshortening so front/back rim stays as bold as the sides.
  float tiltComp = 1.0 + 0.55 * abs(sin(ang));
  float wLoc = w * tiltComp;
  float wobAmp = 0.045 * clamp(p_wobble, 0.0, 2.2);
  float wave = sin(ang * 5.0 + 6.2831853 * (p_phase + p_drift * U * 0.7)) * 0.65
             + cos(ang * 3.0 - 6.2831853 * (p_phase * 1.7 + p_drift * U * 0.5)) * 0.35;
  float rMod = R * (1.0 + wobAmp * wave);
  float d = len - rMod;
  float body = fill(d);

  // Inner concentric pond tremor waves inside the anchor pad.
  float rNorm = clamp(len / max(rMod, 1e-4), 0.0, 1.2);
  float tremor = 0.5 + 0.5 * sin(rNorm * 14.0 - p_drift * U * 12.56637);
  float poolSoft = body * (0.3 + 0.34 * rNorm * rNorm + 0.18 * tremor * smoothstep(0.15, 0.8, rNorm));
  vec3 softBase = mix(c0 * 0.85, c1, 0.25 + 0.35 * tremor * rNorm);
  // Flat mode: deep surface pad with crisp inner ring so bright halo rings pop cleanly over it.
  float innerStep = step(0.56, rNorm);
  vec3 flatBase = mix(c0 * 0.68, c0 * 0.88, innerStep);
  vec4 col = vec4(mix(softBase, flatBase, S), mix(poolSoft, body, S));

  // Inner accent harmonic ring inside the pad.
  float innerW = max(wLoc * 0.42, 0.9 * PIXEL * S);
  float dInner = abs(len - rMod * 0.54) - innerW * 0.5;
  float innerA = max(fillw(dInner, 0.38), (1.0 - S) * EDGE * 0.55 * halo(max(dInner, 0.0), 0.08)) * step(0.015, w);
  col = tkOver(vec4(c2, clamp(innerA * mix(0.78, 1.0, S), 0.0, 1.0)), col);

  // Outer wobbling perimeter ring.
  float rimOn = step(0.002, w);
  float dRim = abs(d + wLoc * 0.46) - wLoc * 0.46;
  float rimA = max(fill(dRim), (1.0 - S) * EDGE * 0.65 * halo(max(dRim, 0.0), 0.12)) * rimOn;
  col = tkOver(vec4(mix(c1, c2, 0.3 * (0.5 + 0.5 * wave)), clamp(rimA, 0.0, 1.0)), col);

  float inkD = d * max(1.0, 0.09 / max(wLoc, 1e-4));
  return vec4(inked(col.rgb, inkD), col.a);
}`,
});

export const telekinesisRippleRing = defineShape({
  name: 'telekinesis-ripple-ring',
  about:
    'A wobbling telekinetic halo ring spreading outward like a pond ripple: c0 main wave band, c1 hot inner crest, c2 trailing harmonic accent ring.',
  params: {
    /** Current ring radius as a fraction of the quad half-size, 0..0.92. */
    radius: 0.65,
    /** Ring band width in uv units; animate to 0 to vanish cleanly in flat themes. */
    width: 0.12,
    /** Pond-ripple wobble amplitude, 0.15..2.0. */
    wobble: 1,
    /** Number of ripple lobes round the ring. */
    lobes: 5,
    /** 1 for live ripple undulation, 0 for calm reduced motion. */
    drift: 1,
    /** 1 for crisp solid cel band (flat themes), 0 for soft luminous wave. */
    solid: 0,
    /** Per-ring phase offset, 0..1. */
    phase: 0,
  },
  thin: 'width',
  glsl: `${OVER_GLSL}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float R = p_radius;
  float w = p_width;
  // In flat/pixel themes, cut cleanly at a fixed uv threshold before thinning into an all-ink hairline (note: PIXEL
  // along the squashed y-axis is large on foreshortened ellipses, so never compare w directly against PIXEL).
  float minW = mix(0.002, 0.032, S);
  if (w < minW || R < 0.02) return vec4(0.0);

  float len = length(uv);
  float ang = atan(uv.y, uv.x);
  // Perspective foreshortening compensation: widen the band at top/bottom (sin(ang) near +-1) so the squashed
  // ellipse keeps an even, bold screen-space thickness all the way around.
  float tiltComp = 1.0 + 0.72 * abs(sin(ang));
  float wLoc = w * tiltComp;

  float lobes = max(3.0, floor(p_lobes + 0.5));
  float tPhase = p_drift * U * 1.15;
  float w1 = sin(ang * lobes + 6.2831853 * (p_phase + tPhase));
  float w2 = cos(ang * (lobes + 2.0) - 6.2831853 * (p_phase * 1.6 + tPhase * 0.7));
  float amp = 0.068 * clamp(p_wobble, 0.0, 2.2) * smoothstep(0.08, 0.52, R);
  float rWave = R + amp * (0.68 * w1 + 0.32 * w2);

  // Main wobbling halo ring.
  float hw = wLoc * 0.5;
  float rDist = len - rWave;
  float dMain = abs(rDist) - hw;
  float mainA = max(fill(dMain), (1.0 - S) * EDGE * 0.72 * halo(max(dMain, 0.0), wLoc * 1.45 + 0.025));
  float crest = 0.5 + 0.5 * w1;
  float coreW = max(hw * 0.42, 0.85 * PIXEL * S);
  float coreLine = max(stroke(rDist, coreW), (1.0 - S) * EDGE * 0.82 * halo(abs(rDist), hw * 1.25));
  vec3 mainRgb = mix(c0, c1, clamp(coreLine * (0.58 + 0.36 * crest), 0.0, 1.0));
  vec4 col = vec4(mainRgb, clamp(mainA, 0.0, 1.0));

  // Secondary trailing interference echo just inside the primary pond ripple.
  float rEcho = max(0.05, rWave - wLoc * 1.12 - 0.028);
  float echoHW = max(hw * 0.44, 0.85 * PIXEL * S);
  float dEcho = abs(len - rEcho) - echoHW;
  float echoOn = step(0.22, R) * step(mix(0.012, 0.055, S), w);
  float echoA = max(fillw(dEcho, 0.38), (1.0 - S) * EDGE * 0.58 * halo(max(dEcho, 0.0), wLoc * 0.95 + 0.02)) * mix(0.75, 1.0, S) * echoOn;
  col = tkOver(vec4(c2, clamp(echoA, 0.0, 1.0)), col);

  // Slim ink outline proportional to band width so toon rings stay vibrant and never turn all-ink.
  float dOut = min(dMain, dEcho);
  float inkD = dOut * max(1.0, 0.14 / max(wLoc, 1e-4));
  return vec4(inked(col.rgb, inkD), col.a);
}`,
});

export const telekinesisColumn = defineShape({
  name: 'telekinesis-column',
  about:
    'An airy telekinetic updraft aura between surface and lifted object: c0 deep core field, c1 bright edges, c2 rising levitation wave arcs.',
  params: {
    /** Column half-width in uv units (0..0.75); animate to 0 to vanish cleanly. */
    width: 0.48,
    /** Upward wave progression, 0..1. */
    rise: 0.5,
    /** 1 for ascending energy waves, 0 for calm reduced motion. */
    drift: 1,
    /** 1 for crisp flat-theme rising levitation arcs, 0 for soft translucent updraft field. */
    solid: 0,
  },
  thin: 'width',
  glsl: `vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float w = p_width;
  if (w < mix(0.004, 0.12, S)) return vec4(0.0);

  // Graceful hourglass lift envelope (y in -1..1).
  float y01 = clamp(uv.y * 0.5 + 0.5, 0.0, 1.0);
  float env = smoothstep(0.0, 0.24, y01) * (1.0 - smoothstep(0.72, 1.0, y01));
  float flare = 0.8 + 0.28 * pow(abs(2.0 * y01 - 1.0), 2.0);
  float halfW = w * flare * (0.45 + 0.55 * env);
  float dx = abs(uv.x) - halfW;
  float dCol = max(dx, abs(uv.y) - 0.92);

  // Ascending curved telekinetic wave fronts arching upward (dome/chevron shape) as they rise up the column.
  float archY = uv.y + 0.22 * (uv.x * uv.x) / max(halfW * halfW, 0.04);
  float wavePhase = archY * 9.5 - p_drift * p_rise * 15.708;
  float wave = 0.5 + 0.5 * sin(wavePhase);
  float sideGlow = smoothstep(0.15, 0.95, abs(uv.x) / max(halfW, 1e-4));

  // Soft mode: airy translucent levitation updraft with rising psychic wave arcs.
  float softBody = fillw(dCol, 0.9) * env * (0.2 + 0.22 * sideGlow + 0.26 * pow(wave, 2.8));
  vec3 softRgb = mix(c0, c1, clamp(0.24 + 0.46 * sideGlow + 0.3 * wave, 0.0, 1.0));
  softRgb = mix(softRgb, c2, clamp(0.55 * pow(wave, 4.5) * (1.0 - sideGlow * 0.45), 0.0, 1.0));

  // Flat mode: 3 soft curved upward-lifting wave arcs drifting up through the center (no rigid vertical pole!).
  float xNorm = abs(uv.x) / max(halfW * 1.15, 1e-4);
  float arcBand = 0.5 + 0.5 * sin(archY * 7.8 - p_drift * p_rise * 12.566);
  float arcThick = 0.72 - 0.18 * (1.0 - xNorm * xNorm);
  float arcMask = step(arcThick, arcBand) * step(xNorm, 0.92) * step(0.18, env);
  float corePeak = step(0.84, arcBand) * step(xNorm, 0.58) * step(0.25, env);
  vec3 flatRgb = mix(c0, c1, step(0.42, xNorm));
  flatRgb = mix(flatRgb, c2, corePeak);
  // Subtle outline only where waves are solid.
  float dWave = (arcThick - arcBand) * 0.14;
  flatRgb = inked(flatRgb, max(dWave, (xNorm - 0.92) * halfW));

  return vec4(mix(softRgb, flatRgb, S), clamp(mix(softBody, arcMask, S), 0.0, 1.0));
}`,
});
