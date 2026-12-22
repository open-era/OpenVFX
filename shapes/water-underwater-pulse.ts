// Underwater pulse shapes: a bioluminescent light orb with wavy light rays, an expanding wavy pulse
// ring, and a pulsing pool of light on the seabed. Soft themes glow softly; flat themes (toon, pixel,
// generated) switch to crisp solid fills via `soft = smoothstep(0.22, 0.42, EDGE)` so no half-transparent
// ghost or checker patch is ever drawn.
import { defineShape } from '../core/define.ts';

/**
 * The pulsing underwater light itself: a hot c1 core inside a c0 body with a c2 rim and wavy light
 * rays that bend like light refracted through water, plus two quiet ripple shells.
 */
export const underwaterPulse = defineShape({
  name: 'underwater-pulse',
  about: 'A pulsing underwater light orb: hot c1 centre, c0 body, c2 rim and wavy radiating light rays.',
  params: {
    /** Base radius of the orb body in quad uv. */
    radius: 0.58,
    /** Share of the body radius taken by the hot c1 core. */
    core: 0.42,
    /** Number of wavy light rays; 0 for none. */
    rays: 6,
    /** Reach of the wavy rays as a fraction of the quad. */
    rayLen: 0.86,
    /** Half-width of each ray near its base, in quad uv. */
    rayWidth: 0.085,
    /** Sideways S-bend of the rays, 0 for straight spokes. */
    wobble: 0.5,
    /** Current pulse level, 0..1: swells the body and brightens halo and rays. */
    swell: 0.5,
    /** Constant per-play rotation angle, in turns. */
    phase: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float soft = smoothstep(0.22, 0.42, EDGE);
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float turn = ang - p_phase * 6.2831853;
  float edgeFade = 1.0 - smoothstep(0.86, 0.995, r);

  // The pulse swells the luminous body and brightens its halo and rays.
  float bodyR = p_radius * (0.80 + 0.22 * p_swell);
  float coreR = bodyR * p_core * (0.88 + 0.26 * p_swell);
  float glowR = p_radius * (1.34 + 0.38 * p_swell);

  // Wavy light rays folded analytically around the orb (no loops).
  float hasRays = step(0.5, p_rays);
  float nRays = max(1.0, floor(p_rays + 0.5));
  float cell = 6.2831853 / nRays;
  float k = floor(turn / cell + 0.5);
  float ra = k * cell + p_phase * 6.2831853;
  float along = uv.x * cos(ra) + uv.y * sin(ra);
  float across = abs(-uv.x * sin(ra) + uv.y * cos(ra));
  float wave = sin(along * 9.0 + p_phase * 12.0 + k * 1.7 + U * 6.2831853) * p_wobble * 0.045;
  float startR = bodyR * 0.7;
  float lenR = mix(startR, p_rayLen, 0.72 + 0.28 * p_swell);
  float span = max(lenR - startR, 0.01);
  float tf = clamp((along - startR) / span, 0.0, 1.0);
  float halfW = p_rayWidth * (0.55 + 0.45 * p_swell) * pow(1.0 - tf, 1.4) + 0.006;
  float off = across - wave;
  float dRay = max(abs(off) - halfW, max(startR - along, along - lenR));
  float rayCrisp = fillw(dRay, 0.14) * hasRays * edgeFade;
  float rayGlow = soft * hasRays * 0.6 * halo(max(dRay, 0.0), 0.06) * edgeFade * (0.5 + 0.5 * p_swell);

  // Soft halo around the orb.
  float dBody = r - bodyR;
  float haloA = soft * (0.58 + 0.38 * p_swell) * halo(max(dBody, 0.0), max(glowR - bodyR, 0.05)) * edgeFade;

  // Two ripple shells around the orb: crisp in flat themes, quiet in soft ones.
  float shell1 = stroke(r - bodyR * (1.30 + 0.20 * p_swell), 0.012 + 0.012 * p_swell);
  float shell2 = stroke(r - bodyR * (1.64 + 0.28 * p_swell), 0.009 + 0.008 * p_swell);
  float shells = max(shell1, shell2 * 0.72) * mix(1.0, 0.35, soft) * edgeFade;

  // Solid luminous body: c2 rim -> c0 body -> c1 hot core, inked on flat themes.
  float bodyA = fill(dBody);
  float coreMask = fillw(r - coreR, max(coreR * 0.8, 0.04));
  vec3 bodyCol = mix(c2, c0, 1.0 - smoothstep(bodyR * 0.45, bodyR, r));
  bodyCol = mix(bodyCol, c1, coreMask);
  bodyCol = inked(bodyCol, dBody);

  // Combine rays, halo, shells and body.
  float rayA = max(rayCrisp, rayGlow);
  vec3 rayCol = mix(c0, c2, tf);
  vec3 glowCol = mix(c0, c2, clamp(smoothstep(bodyR, max(glowR, bodyR + 0.05), r), 0.0, 1.0));
  float underA = max(haloA, rayA * 0.92);
  vec3 underCol = mix(glowCol, rayCol, clamp(rayA / max(underA, 1e-4), 0.0, 1.0));
  float shellA = shells * 0.85;
  underCol = mix(underCol, mix(c1, c0, 0.35), clamp(shellA / max(max(underA, shellA), 1e-4), 0.0, 1.0));
  underA = max(underA, shellA);
  float cover = max(bodyA, underA);
  vec3 col = mix(underCol, bodyCol, clamp(bodyA / max(cover, 1e-4), 0.0, 1.0));
  return vec4(col, clamp(cover, 0.0, 1.0));
}`,
});

/**
 * A wavy pulse ring: expands outward from the light (camera-facing) or ripples across the seabed
 * (space: 'ground'). c0 is the band, c1 its hot inner edge, c2 the soft outer trail.
 */
export const pulseWave = defineShape({
  name: 'pulse-wave',
  about: 'An expanding wavy pulse ring: c0 band, c1 hot inner edge, c2 soft outer trail.',
  params: {
    /** Ring radius as a fraction of the quad half-size. */
    radius: 0.5,
    /** Full ring thickness as a fraction of the quad half-size; 0 vanishes cleanly in every theme. */
    width: 0.07,
    /** Depth of the wavy rim wobble, 0 for a perfect circle. */
    wobble: 0.35,
    /** Number of lobes around the wavy rim. */
    lobes: 5,
    /** Fade of the soft bloom over the ring's life; flat themes keep their crisp band until width is 0. */
    fade: 1,
    /** Constant per-play phase, in turns. */
    phase: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float soft = smoothstep(0.22, 0.42, EDGE);
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float wob = 1.0 + p_wobble * (0.10 * sin(ang * p_lobes + p_phase * 6.2831853)
    + 0.055 * sin(ang * (p_lobes * 2.0 + 1.0) - p_phase * 9.0));
  float R = p_radius * wob;
  float edgeFade = 1.0 - smoothstep(0.86, 0.995, r);
  float halfW = p_width * 0.5;
  float rw = r - R;
  float d = abs(rw) - halfW;
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float crisp = stroke(rw, max(halfW, 0.75 * PIXEL)) * step(0.75 * px, halfW) * edgeFade;
  float bloom = soft * 0.85 * halo(max(d, 0.0), max(halfW * 2.6 + 0.05, 0.06)) * edgeFade;
  // Trailing inner ripple, slightly tighter and thinner.
  float rw2 = r - R * 0.86;
  float halfW2 = halfW * 0.55;
  float crisp2 = stroke(rw2, max(halfW2, 0.75 * PIXEL)) * step(0.75 * px, halfW2) * edgeFade;
  float fadeK = mix(1.0, p_fade, soft);
  float cover = max(max(crisp, crisp2 * 0.55), bloom) * fadeK;
  vec3 col = mix(c0, c1, clamp(1.0 - abs(rw) / max(halfW + 0.02, 0.03), 0.0, 1.0));
  col = mix(col, c2, 0.4 * soft * smoothstep(R, R * 1.35, r));
  return vec4(col, clamp(cover, 0.0, 1.0));
}`,
});

/**
 * The pool of pulsing light cast on the seabed below the floating orb: a wavy-rimmed glow with
 * concentric ripple bands that the swell pushes outward. Soft themes draw a soft pool; flat themes
 * draw a crisp solid pool with ink rim.
 */
export const seabedPool = defineShape({
  name: 'seabed-pool',
  about: 'A pulsing pool of light on the seabed: wavy rim, concentric ripples, c0 rim, c1 body, c2 ripples.',
  params: {
    /** Pool radius as a fraction of the quad half-size. */
    radius: 0.78,
    /** Current pulse level, 0..1: widens and brightens the pool. */
    swell: 0.5,
    /** Depth of the wavy rim wobble, 0 for a perfect circle. */
    wobble: 0.32,
    /** Constant per-play phase, in turns. */
    phase: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float soft = smoothstep(0.22, 0.42, EDGE);
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float wob = 1.0 + p_wobble * (0.10 * sin(ang * 3.0 + p_phase * 6.2831853)
    + 0.06 * sin(ang * 5.0 - p_phase * 8.0));
  float R = p_radius * wob * (0.72 + 0.28 * p_swell);
  float d = r - R;
  float edgeFade = 1.0 - smoothstep(0.88, 0.995, r);

  // Soft pool glow in glowing themes; concentric crisp light rings on the floor in flat themes so the
  // pool never turns into a solid blob under the orb.
  float poolGlow = soft * (0.32 + 0.68 * p_swell) * halo(max(d, 0.0), 0.4) * edgeFade;
  float ring1 = stroke(r - R, max(0.034, 0.03 * R));
  float ring2 = stroke(r - R * 0.64, 0.022);
  float flatPool = max(ring1, ring2 * 0.8);

  // Caustic-like ripple rings across the pool, pushed outward by the swell.
  float rip1 = stroke(r - R * (0.62 + 0.18 * p_swell), 0.020 + 0.014 * p_swell);
  float rip2 = stroke(r - R * (0.34 + 0.12 * p_swell), 0.015 + 0.009 * p_swell);
  float ripple = max(rip1 * 0.85, rip2 * 0.6) * edgeFade;

  vec3 baseCol = mix(c0, c1, clamp(1.0 - r / max(R, 0.05), 0.0, 1.0));
  vec3 col = mix(baseCol, c2, clamp(max(ripple, flatPool * (1.0 - soft) * 0.5) * 0.7, 0.0, 1.0));
  col = inked(col, d);

  float flatA = max(flatPool, ripple * 0.8) * (1.0 - soft) * edgeFade;
  float softA = max(poolGlow, ripple * 0.45 * p_swell) * soft;
  return vec4(col, clamp(max(flatA, softA), 0.0, 1.0));
}`,
});
