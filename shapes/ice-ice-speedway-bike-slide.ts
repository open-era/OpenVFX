import { defineShape } from '../core/define.ts';

/**
 * Spinning ice-speedway rear tyre bristling with radial rows of steel traction studs and a spoked rim.
 * c0: tyre tread & rim face, c1: sidewall & inner hub shadow, c2: gleaming steel ice studs & rim catchlight.
 */
export const studdedTyre = defineShape({
  name: 'studded-tyre',
  about: 'A spinning rear speedway tyre bristling with radial steel ice studs and rotating spokes.',
  thin: '',
  params: {
    studs: 14,
    spin: 2,
    bite: 0.8,
    bloom: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  // Rotate clockwise as the bike drives along +x (bottom tread moves toward -x to kick chips back!).
  float angle = atan(uv.y, uv.x) + U * 6.2831853 * p_spin;
  float studN = max(6.0, floor(p_studs + 0.5));
  float sector = 6.2831853 / studN;
  float aFold = abs(mod(angle + sector * 0.5, sector) - sector * 0.5);

  // Outer rubber tyre carcass ring (radius 0.58, inner rim opening 0.34).
  float tyreD = abs(r - 0.46) - 0.135;
  // Crisp tapered steel ice studs protruding radially from the tread crown (out to radius 0.74).
  float studLen = 0.14 + 0.045 * clamp(p_bite, 0.2, 1.5);
  float studHalfW = 0.038;
  vec2 sp = vec2(r * cos(aFold), r * sin(aFold));
  vec2 pa = sp - vec2(0.56, 0.0);
  vec2 ba = vec2(studLen, 0.0);
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  float studD = length(pa - ba * h) - mix(studHalfW, 0.014, h);

  // Inner alloy wheel hub and 6 crisp rotating speedway spokes.
  float hubD = r - 0.14;
  float rimRing = abs(r - 0.32) - 0.045;
  float spokeSector = 6.2831853 / 6.0;
  float sa = abs(mod(angle + spokeSector * 0.5, spokeSector) - spokeSector * 0.5);
  float spokeDist = r * sin(sa) - 0.03;
  float spokesD = max(spokeDist, max(0.10 - r, r - 0.33));

  float wheelD = min(min(tyreD, studD), min(min(hubD, rimRing), spokesD));
  float cov = fillw(wheelD, 0.36);
  float glowA = EDGE * 0.34 * p_bloom * halo(max(min(tyreD, studD), 0.0), 0.12);
  float a = max(cov, glowA);

  // Distinct colour regions: tread sidewall (c0/c1), bright alloy rim & gleaming steel studs (c2).
  float isStud = fillw(studD, 0.36);
  float isRim = fillw(min(rimRing, hubD), 0.38);
  float treadBand = smoothstep(0.36, 0.57, r);
  vec3 rubber = mix(c1, c0, 0.35 + 0.65 * treadBand);
  // Subtle contact-bite highlight near the bottom of the tyre where studs dig into the ice.
  float bottomGlow = (1.0 - smoothstep(-0.62, -0.2, uv.y)) * (1.0 - smoothstep(0.0, 0.35, abs(uv.x)));
  vec3 col = mix(rubber, c2, clamp(isStud * 0.94 + isRim * 0.50 + bottomGlow * 0.35, 0.0, 1.0));
  vec3 haloCol = mix(c0, c2, 0.45);

  return vec4(mix(haloCol, inked(col, wheelD), cov), a);
}`,
});

/**
 * Frozen oval track ice patch on the ground with organic scraped contour and scrolling parallel white stud scratches.
 * c0: grooved ice surface, c1: deeper rut shadow, c2: crisp sunlit white stud scratches.
 */
export const iceGroovePatch = defineShape({
  name: 'ice-groove-patch',
  about: 'A scraped frozen ice patch on the ground scored with scrolling parallel stud scratch grooves.',
  thin: '',
  params: {
    studs: 14,
    bite: 0.8,
    scroll: 2,
    bloom: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  // Subtle organic hand-scraped ice sheet contour so it reads as frozen track rather than a plain ellipse.
  float edgeRad = 0.72 + 0.042 * sin(ang * 3.0 + 0.4) + 0.026 * cos(ang * 5.0 - 0.8);
  float d = r - edgeRad;
  float cov = fillw(d, 0.45);
  float glowA = EDGE * 0.32 * p_bloom * halo(max(d, 0.0), 0.14);
  float a = max(cov, glowA);

  // Scrolling parallel scratch grooves running backward (-x) from the studded tyre contact zone.
  float scrollPhase = U * p_scroll * 6.2831853;
  float rows = 3.0 + floor(clamp(p_studs, 8.0, 22.0) * 0.25);
  float grooveBand = 0.5 + 0.5 * cos(uv.y * rows * 5.4);
  float scratchDash = 0.5 + 0.5 * sin(uv.x * 16.0 + scrollPhase + floor(uv.y * 6.0) * 2.1);
  // Strongest scratches across the central track rut (|uv.y| < 0.46) and trailing behind x < 0.5.
  float rutMask = (1.0 - smoothstep(0.10, 0.58, abs(uv.y))) * (1.0 - smoothstep(-0.35, 0.60, uv.x));
  float biteAmt = clamp(p_bite * 0.75, 0.2, 1.0);
  float whiteScratch = smoothstep(0.56 - 0.22 * biteAmt, 0.88, grooveBand * (0.55 + 0.45 * scratchDash)) * rutMask;
  float rutDepth = (1.0 - smoothstep(0.05, 0.42, abs(uv.y))) * (0.35 + 0.45 * biteAmt);

  vec3 iceCol = mix(c0, c1, clamp(0.22 + rutDepth * 0.55 + r * 0.28, 0.0, 0.85));
  iceCol = mix(iceCol, c2, clamp(whiteScratch * 0.96, 0.0, 0.96));
  vec3 haloCol = mix(c0, c2, 0.4);

  return vec4(mix(haloCol, inked(iceCol, d), cov), a);
}`,
});

/**
 * Crisp contact-bite frost burst flaring right where the steel studs chew into the ice patch.
 * c0: bright frost bite core, c1: outer spray aura, c2: hot sunlit ice glint.
 */
export const iceBiteFlash = defineShape({
  name: 'ice-bite-flash',
  about: 'A directional jagged frost-bite glint flaring at the tyre-to-ice contact patch.',
  thin: '',
  params: {
    bite: 0.8,
    pulse: 0.5,
    bloom: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = vec2(uv.x * 0.85, uv.y * 1.15);
  float r = length(p);
  float ang = atan(p.y, p.x);
  float spikes = 0.5 + 0.5 * sin(ang * 7.0 + U * 6.2831853 * 3.0);
  float rad = (0.36 + 0.22 * clamp(p_bite, 0.2, 1.5)) * (0.8 + 0.2 * p_pulse) * (0.72 + 0.34 * spikes);
  float d = r - rad;

  float cov = fillw(d, 0.44);
  float glowA = EDGE * 0.5 * p_bloom * halo(max(d, 0.0), 0.16);
  float a = max(cov, glowA);

  float inner = smoothstep(rad, 0.0, r);
  vec3 col = mix(c1, mix(c0, c2, inner * 0.75), clamp(inner * 1.3, 0.0, 1.0));
  vec3 haloCol = mix(c0, c2, 0.5);

  return vec4(mix(haloCol, inked(col, d), cov), a);
}`,
});
