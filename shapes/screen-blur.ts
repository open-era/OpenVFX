// Custom screen-space blur shapes for screen.blur:
// a scene-image optical defocus warp, a radial/full-screen defocus mist & bokeh veil,
// chromatic double-vision out-of-focus arcs, and an optical bokeh cluster bloom.
import { defineShape } from '../core/define.ts';

/**
 * Scene warp: softly refracts, scatters and swims the picture behind the effect outside the central focus zone,
 * simulating optical lens defocus, frosted glass and double-vision blur when the host provides a scene image.
 */
export const blurWarp = defineShape({
  name: 'blur-warp',
  about: 'Optical defocus warp: softly refracts and blurs the scene outside the clear focus zone.',
  params: {
    /** Overall defocus warp strength, 0..1.4 (0 is completely sharp). */
    strength: 0.72,
    /** Clear central focus radius in screen-height units (0 blurs the entire frame). */
    focus: 0.38,
    /** Feathering softness of the transition from clear focus to blurred periphery. */
    softness: 1.0,
    /** Lateral double-vision refraction shear, 0..1.5. */
    split: 0.55,
    /** Smooth periodic sway angle in radians (0 when steady). */
    sway: 0.0,
  },
  warp: true,
  glsl: `vec2 warp(vec2 uv) {
  if (p_strength <= 0.002) return vec2(0.0);
  vec2 q = (uv - ANCHOR) * vec2(ASPECT, 1.0);
  float r = length(q);
  float focusR = max(p_focus, 0.0) * 1.1;
  float feather = 0.24 + 0.45 * max(p_softness, 0.1);
  float fullBlend = 1.0 - smoothstep(0.0, 0.08, p_focus);
  float edgeMask = smoothstep(max(0.0, focusR - feather * 0.35), focusR + feather * 0.85, r);
  float mask = mix(edgeMask, 0.7 + 0.3 * smoothstep(0.0, 1.3, r), fullBlend);
  if (mask <= 0.001) return vec2(0.0);

  // Frosted-glass two-octave defocus refraction + subtle lateral double-vision swim.
  vec2 seedOff = vec2(fract(PLAY * 13.7) * 7.0, fract(PLAY * 29.3) * 7.0);
  vec2 drift = vec2(cos(p_sway), sin(p_sway)) * 0.45;
  vec2 p1 = q * (3.2 + 1.2 / max(p_softness, 0.35)) + drift + seedOff;
  vec2 p2 = q * 9.5 - drift * 0.6 + seedOff * 1.7;
  vec2 fine = vec2(vnoise(p2) - 0.5, vnoise(p2 + vec2(17.3, 9.1)) - 0.5);
  vec2 broad = vec2(vnoise(p1) - 0.5, vnoise(p1 + vec2(11.3, 5.7)) - 0.5);
  vec2 shear = vec2(cos(p_sway * 0.5), sin(p_sway * 0.5) * 0.3) * p_split * 0.26;
  return (broad * 1.15 + fine * 0.72 + shear) * mask * p_strength * 0.058;
}`,
});

/**
 * Whole-screen optical defocus haze & out-of-focus peripheral bokeh veil.
 * Soft themes render a velvety Gaussian blur wash infused with large soft overlapping bokeh blooms;
 * flat and pixel themes render crisp, vibrant corner defocus crescents and solid overlapping bokeh discs
 * that shrink cleanly off-screen on release with zero translucent ghosts.
 */
export const blurVeil = defineShape({
  name: 'blur-veil',
  about: 'Whole-screen optical defocus haze and peripheral bokeh clouds: c0 mid-field blur mist, c1 outer defocus wash, c2 soft bokeh bloom.',
  params: {
    /** Overall blur depth and density, 0..1.4. */
    strength: 0.72,
    /** Clear central focus radius (0 blurs evenly across the frame, higher values open a clear centre). */
    focus: 0.38,
    /** Feathering width and bokeh bloom scale, 0.2..2.0. */
    softness: 1.0,
    /** Open/close envelope 0..1 (recedes cleanly to 0 on release so flat themes leave zero ghosts). */
    open: 1.0,
    /** Periodic optical sway phase in radians. */
    sway: 0.0,
    /** Art pixel size (fx.look.theme.pixel) for crisp whole-pixel decisions. */
    px: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  if (p_strength <= 0.004 || p_open <= 0.004) return vec4(0.0);
  vec2 q = (uv - ANCHOR) * vec2(ASPECT, 1.0);
  float r = length(q);
  float reach = length(vec2(ASPECT, 1.0));
  float hard = step(0.5, p_px);
  float cel = max(hard, 1.0 - smoothstep(0.1, 0.4, EDGE));

  float openEnv = clamp(p_open, 0.0, 1.0);
  float str = clamp(p_strength, 0.0, 1.5);
  float fullBlend = 1.0 - smoothstep(0.0, 0.08, p_focus);

  // ---- Soft themes: velvety optical Gaussian defocus wash + large soft peripheral bokeh clouds.
  float focusR = p_focus * 1.06 + (1.0 - openEnv) * reach;
  float feather = 0.26 + 0.52 * max(p_softness, 0.15);
  float radialMask = smoothstep(max(0.0, focusR - feather * 0.38), focusR + feather * 0.98, r);
  float uniformMask = (0.34 + 0.52 * smoothstep(0.04, reach * 0.96, r)) * openEnv;
  float softMask = mix(radialMask, uniformMask, fullBlend);

  vec2 seedOff = vec2(fract(PLAY * 17.1) * 8.0, fract(PLAY * 31.7) * 8.0);
  vec2 drift = vec2(cos(p_sway), sin(p_sway)) * 0.22;
  vec2 nc = q * (1.55 / max(0.55, 0.65 + 0.35 * p_softness)) + drift + seedOff;
  float cloud = 0.62 * vnoise(nc) + 0.38 * vnoise(nc * 2.1 + vec2(6.7, 3.9));

  // Six large photographic out-of-focus bokeh orbs resting naturally in the blurred periphery.
  float softBokeh = 0.0;
  float flatOrbPri = 0.0;
  float flatOrbAcc = 0.0;
  float flatOrbRim = 0.0;
  float baseOrbR = (0.14 + 0.085 * clamp(p_softness, 0.2, 2.0)) * (0.65 + 0.35 * min(str, 1.3)) * openEnv;
  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    float a0 = fi * 1.0471975 + fract(PLAY * 5.3 + fi * 0.37) * 0.55 + 0.12 * sin(p_sway + fi);
    float ringDist = mix(0.58 + 0.48 * p_focus, 0.34 + 0.56 * fract(fi * 0.618 + PLAY), fullBlend);
    ringDist *= (0.86 + 0.24 * mod(fi, 2.0));
    // During release, orbs drift gently outward as they shrink shut.
    ringDist += (1.0 - openEnv) * 0.35;
    vec2 center = vec2(cos(a0) * ASPECT * 0.92, sin(a0) * 0.92) * ringDist;
    float orbR = baseOrbR * (0.78 + 0.46 * fract(fi * 0.43 + PLAY * 2.1));
    float d = length(q - center) - orbR;
    // Soft photographic circle of confusion: soft interior + subtle bright caustic rim.
    float orbGlow = exp(-max(d, 0.0) / max(0.06, 0.11 * p_softness)) * (0.48 + 0.42 * smoothstep(orbR * 0.3, -orbR * 0.1, d));
    float orbRim = exp(-pow(abs(d / max(0.028, 0.045 * p_softness)), 2.0)) * 0.45;
    softBokeh = max(softBokeh, (orbGlow + orbRim) * openEnv);

    // Flat/pixel themes: crisp unmuddied bokeh circles alternating c0 (primary) and c2 (accent) fills.
    float flatR = orbR * 0.88;
    float dF = length(q - center) - flatR;
    float visF = step(0.045, flatR);
    float fillF = mix(fillw(dF, 0.06), step(dF, 0.0), hard) * visF;
    float rimF = mix(fillw(abs(dF) - 0.022, 0.05), step(abs(dF), 0.026), hard) * visF;
    float isAlt = step(0.5, mod(fi, 2.0));
    flatOrbPri = max(flatOrbPri, fillF * (1.0 - isAlt));
    flatOrbAcc = max(flatOrbAcc, fillF * isAlt);
    flatOrbRim = max(flatOrbRim, rimF);
  }

  float softA = clamp((softMask * (0.24 + 0.34 * min(str, 1.3)) * (0.82 + 0.34 * cloud) + softBokeh * (0.16 + 0.24 * min(str, 1.3))) * openEnv, 0.0, 0.64);

  // ---- Flat/pixel themes: crisp corner defocus crescents (c1) + alternating clean bokeh circles (c0 & c2).
  float cornerDepth = (0.16 + 0.20 * min(str, 1.3) + 0.14 * (1.0 - clamp(p_focus / 0.85, 0.0, 1.0))) * openEnv;
  float cornerReach = reach * (1.05 - cornerDepth);
  float outerCorner = step(cornerReach, r) * step(0.06, cornerDepth);
  float flatOrbAny = max(flatOrbPri, flatOrbAcc);
  float flatMask = max(outerCorner, max(flatOrbAny, flatOrbRim));
  float flatA = flatMask * (hard > 0.5 ? 1.0 : 0.96);

  float a = mix(softA, flatA, cel);
  if (a <= 0.004) return vec4(0.0);

  // Soft-theme smooth optical colour grading.
  float secW = smoothstep(focusR + 0.05, reach * 0.92, r) * 0.82;
  float accW = clamp(softBokeh * 0.72 + smoothstep(0.64, 0.92, cloud) * 0.32, 0.0, 0.78);
  vec3 softCol = mix(mix(c0, c1, clamp(secW, 0.0, 1.0)), c2, accW);

  // Flat-theme crisp unmuddied palette: corners in c1, primary orbs in c0, accent orbs in c2, crisp contrasting rims.
  vec3 flatCol = c1;
  flatCol = mix(flatCol, c0, flatOrbPri);
  flatCol = mix(flatCol, c2, flatOrbAcc);
  vec3 rimTint = mix(c2, c0, flatOrbAcc);
  flatCol = mix(flatCol, rimTint, flatOrbRim * 0.92);

  return vec4(mix(softCol, flatCol, cel), a);
}`,
});

/**
 * Chromatic double-vision out-of-focus aperture arcs framing the blur field.
 * Two softly offset defocused arcs separate laterally with `p_split`, reading as blurred / double vision
 * in soft, toon and pixel themes while shrinking cleanly to zero thickness on stop.
 */
export const defocusRings = defineShape({
  name: 'defocus-rings',
  about: 'Double-vision out-of-focus optical arcs: c0 primary offset blur arc, c1 secondary counter-arc, c2 chromatic overlap highlight.',
  params: {
    /** Overall strength and ring prominence, 0..1.4. */
    strength: 0.72,
    /** Central focus zone radius guiding the arc diameter, 0..0.9. */
    focus: 0.38,
    /** Softness / blur width of the defocus arcs, 0.2..2.0. */
    softness: 1.0,
    /** Double-vision separation distance of the twin arcs, 0..1.5 (0 keeps them concentric). */
    split: 0.55,
    /** Open/close scale 0..1 for clean shrink-out on stop. */
    open: 1.0,
    /** Periodic sway phase in radians. */
    sway: 0.0,
    /** Art pixel size (fx.look.theme.pixel). */
    px: 0,
    /** 1 when recoloured on its own so c2 stays within the part's colour. */
    own: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  if (p_strength <= 0.004 || p_open <= 0.004) return vec4(0.0);
  vec2 q = (uv - ANCHOR) * vec2(ASPECT, 1.0);
  float hard = step(0.5, p_px);
  float cel = max(hard, 1.0 - smoothstep(0.1, 0.4, EDGE));
  float openEnv = clamp(p_open, 0.0, 1.0);
  float str = clamp(p_strength, 0.0, 1.5);

  // Wide optical lens-blur arcs tracking focusZone so the central view stays airy and open.
  float baseR = 0.50 + p_focus * 0.54 + (1.0 - openEnv) * 0.28;
  float sep = p_split * 0.22 * (0.72 + 0.28 * cos(p_sway)) * openEnv;
  vec2 axis = vec2(cos(p_sway * 0.5), sin(p_sway * 0.5) * 0.32);
  vec2 off = axis * sep;

  vec2 qA = q - off;
  vec2 qB = q + off;
  float rA = length(qA);
  float rB = length(qB);
  float rOut = length(q - off * 0.45);

  // Gentle left/right crescent weighting so the split reads as lateral double-vision smear rather than a stiff bullseye.
  float sideA = 0.58 + 0.42 * smoothstep(-0.35, 0.55, -qA.x / max(rA, 0.05));
  float sideB = 0.58 + 0.42 * smoothstep(-0.35, 0.55, qB.x / max(rB, 0.05));

  float wBase = (0.042 + 0.054 * min(str, 1.3)) * (0.62 + 0.46 * clamp(p_softness, 0.2, 2.0)) * openEnv;
  float dA = abs(rA - baseR);
  float dB = abs(rB - (baseR * 1.14));
  float dOut = abs(rOut - (baseR * 1.36));

  // Soft themes: wide Gaussian point-spread defocus arcs.
  float wSoft = max(0.028, wBase * 1.85);
  float softA = exp(-(dA * dA) / (wSoft * wSoft)) * sideA;
  float softB = exp(-(dB * dB) / (wSoft * wSoft * 1.2)) * sideB;
  float softOut = exp(-(dOut * dOut) / (wSoft * wSoft * 1.7)) * 0.52;

  // Flat/pixel themes: crisp graphic double-vision crescent bands (solid opacity inside, shrinking width to 0 on stop).
  float wFlat = max(hard * 0.032, wBase * 0.54);
  float vis = step(0.016, wBase);
  float arcMaskA = step(0.45, sideA + 0.12);
  float arcMaskB = step(0.45, sideB + 0.12);
  float flatA = mix(fillw(dA - wFlat * 0.5, 0.05), step(dA, wFlat * 0.52), hard) * vis * arcMaskA;
  float flatB = mix(fillw(dB - wFlat * 0.46, 0.05), step(dB, wFlat * 0.46), hard) * vis * arcMaskB;
  float flatOut = mix(fillw(dOut - wFlat * 0.32, 0.05), step(dOut, wFlat * 0.34), hard) * vis;

  float mA = mix(softA, flatA, cel);
  float mB = mix(softB, flatB, cel);
  float mOut = mix(softOut, flatOut, cel);

  float combined = max(max(mA, mB), mOut);
  float alpha = mix(clamp(combined * (0.34 + 0.32 * min(str, 1.3)) * openEnv, 0.0, 0.68), combined * (hard > 0.5 ? 1.0 : 0.96), cel);
  if (alpha <= 0.004) return vec4(0.0);

  float total = max(mA + mB + mOut * 0.75, 0.001);
  vec3 col = (c0 * mA + c1 * (mB + mOut * 0.75)) / total;
  float overlap = clamp(mA * mB * 1.7, 0.0, 1.0);
  col = mix(col, c2, overlap * (p_own > 0.5 ? 0.32 : 0.7));
  return vec4(col, alpha);
}`,
});

/**
 * Optical bokeh lens-flare cluster (world-space quad via fx.shape, part 'focusGlow').
 * Draws three softly glowing out-of-focus bokeh discs hugging the focal perimeter so the centre
 * stays open and airy while giving unmistakable photographic bokeh depth at every scale.
 */
export const lensBloom = defineShape({
  name: 'lens-bloom',
  about: 'A wide cluster of soft out-of-focus bokeh circles around the focal ring: c0 primary bokeh discs, c1 luminous rims, c2 specular glint orb.',
  params: {
    /** Overall bokeh disc radius in uv units. */
    radius: 0.68,
    /** Ring/rim thickness in uv units. */
    width: 0.09,
    /** Optical blur softness, 0.2..2.0. */
    softness: 1.0,
    /** Double-vision radial separation spread of the bokeh orbs, 0.1..0.7. */
    spread: 0.52,
  },
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  if (p_radius <= 0.04 || p_width <= 0.005) return vec4(0.0);
  float cel = 1.0 - smoothstep(0.1, 0.4, EDGE);

  vec2 q = uv * 1.12;
  float w = min(max(p_width, 1.15 * px), 0.18);
  float sp = clamp(p_spread, 0.22, 0.68);

  // Three asymmetric photographic bokeh discs placed out along the focal perimeter (centre stays clear).
  vec2 cA = vec2(-sp * 0.92, sp * 0.52);
  vec2 cB = vec2(sp * 0.86, -sp * 0.56);
  vec2 cC = vec2(sp * 0.24, sp * 0.92);

  float rA = p_radius * 0.38;
  float rB = p_radius * 0.32;
  float rC = p_radius * 0.24;

  float dA = (length(q - cA) - rA) / 1.12;
  float dB = (length(q - cB) - rB) / 1.12;
  float dC = (length(q - cC) - rC) / 1.12;

  float dRimA = (abs(length(q - cA) - rA) - w * 0.38) / 1.12;
  float dRimB = (abs(length(q - cB) - rB) - w * 0.35) / 1.12;
  float dRimC = (abs(length(q - cC) - rC) - w * 0.32) / 1.12;
  float dRim = min(dRimA, min(dRimB, dRimC));

  // Soft themes: silky luminous photographic bokeh discs (no hard dark rings).
  float haloR = min(0.24, 0.075 + 0.07 * p_softness);
  float softFillA = exp(-max(dA, 0.0) / haloR) * (0.45 + 0.35 * (1.0 - smoothstep(-0.04, 0.05, dA)));
  float softFillB = exp(-max(dB, 0.0) / haloR) * (0.42 + 0.34 * (1.0 - smoothstep(-0.04, 0.05, dB)));
  float softFillC = exp(-max(dC, 0.0) / haloR) * (0.48 + 0.36 * (1.0 - smoothstep(-0.04, 0.05, dC)));
  float softFill = max(softFillA, max(softFillB, softFillC));
  float softRim = exp(-pow(abs(dRim / max(0.025, 0.045 * p_softness)), 2.0)) * 0.58;
  float softA = clamp(max(softFill * 0.68, softRim * 0.72), 0.0, 0.78);

  // Flat/pixel themes: crisp inked bokeh circles sitting around the blurred ring.
  float flatRim = fill(dRim);
  float flatDiscC = fill(dC);
  float flatA = max(flatRim, flatDiscC);

  float a = mix(softA, flatA, cel);
  if (a <= 0.004) return vec4(0.0);

  float rimW = mix(softRim, flatRim, cel);
  float glintW = mix(softFillC, flatDiscC, cel);
  vec3 col = mix(c0, c1, clamp(rimW * 0.78, 0.0, 1.0));
  col = mix(col, c2, clamp(glintW * 0.76, 0.0, 1.0));
  float inkD = min(dRim, dC) * max(1.0, 0.16 / max(w / 1.12, 1e-4));
  return vec4(mix(col, inked(col, inkD), cel), a);
}`,
});
