// Beacon shapes: an elevated lit lamp orb, its swelling halo and glint rays, a grounded sanctuary base pad,
// and a gentle downward wash of light falling onto the surroundings.
// All four shapes avoid loops and branches that break derivatives or WGSL, and switch cleanly between
// soft glowing themes (EDGE > 0.2) and crisp solid flat themes (toon, pixel) with zero translucent ghosts.
import { defineShape } from '../core/define.ts';

/**
 * The beacon lamp itself: a glowing faceted orb with a hot core (c1), radiant body (c0), and a distinct
 * outer bezel/corona ring (c2) so all colour roles read crisply in soft, toon, and pixel themes.
 */
export const beaconLamp = defineShape({
  name: 'beacon-lamp',
  about: 'A lit beacon lantern orb: hot c1 centre, c0 inner body, c2 outer bezel ring and subtle facet lobes.',
  params: {
    /** Outer radius of the bezel in quad uv (leave margin outside for neon bloom). */
    radius: 0.6,
    /** Share of the radius taken by the c2 bezel ring. */
    bezel: 0.34,
    /** Current pulse level, 0..1. */
    pulse: 0,
    /** Constant per-play rotation angle, in radians. */
    phase: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float soft = smoothstep(0.15, 0.4, EDGE);
  float r = length(uv);
  float ang = atan(uv.y, uv.x) - p_phase;

  // Subtle 4-lobed lantern silhouette so the beacon reads as a crafted lamp rather than a plain dot.
  float lobe = 1.0 + 0.06 * cos(ang * 4.0);
  float outerR = p_radius * (0.92 + 0.1 * p_pulse) * lobe;
  float innerR = outerR * (1.0 - p_bezel);
  float coreR = innerR * (0.46 + 0.16 * p_pulse);

  float dOuter = r - outerR;
  float dInner = r - innerR;
  float dCore = r - coreR;

  // Crisp small 4-point star glint inside the core.
  vec2 q = rot2(-p_phase) * uv;
  float starR = coreR * 1.28;
  float dStar = min(
    max(abs(q.x) - starR, abs(q.y) - starR * 0.22),
    max(abs(q.y) - starR, abs(q.x) - starR * 0.22)
  );
  float dHot = min(dCore, dStar);

  float bodyA = fill(dOuter);
  float innerMask = fillw(dInner, max(outerR * 0.5, 0.05));
  float hotMask = fillw(dHot, max(coreR * 0.8, 0.04));

  // Colour layers from outer bezel (c2) -> radiant body (c0) -> hot core (c1).
  vec3 col = mix(c2, c0, innerMask);
  col = mix(col, c1, hotMask);
  col = inked(col, dOuter);

  // Soft outer glow on glowing themes only, tapered cleanly to 0 before the quad edge.
  float edgeFade = 1.0 - smoothstep(0.82, 0.98, r);
  float glowA = soft * (0.62 + 0.34 * p_pulse) * halo(max(dOuter, 0.0), 0.30 + 0.14 * p_pulse) * edgeFade;
  float cover = max(bodyA, glowA);
  vec3 glowCol = mix(c2, c0, smoothstep(outerR + 0.24, outerR, r));
  vec3 outCol = mix(glowCol, col, clamp(bodyA / max(cover, 1e-4), 0.0, 1.0));
  return vec4(outCol, cover);
}`,
});

/**
 * The swelling halo and radiating glint rays around the beacon lamp.
 * On soft themes: a warm luminous radial bloom swelling smoothly outward + sharp glint rays (no hard outer wire ring).
 * On flat themes: crisp solid pulsing diamond-star glint rays + a compact inner faceted corona (zero ghosts/checkers).
 */
export const beaconHalo = defineShape({
  name: 'beacon-halo',
  about: 'A swelling luminous halo and radiating glint rays around a beacon light: c0 accent rays, c1 primary bloom, c2 core tips.',
  params: {
    /** Outer reach of the swelling bloom (soft) / inner corona (flat), in quad uv. */
    radius: 0.64,
    /** Number of radiating glint rays; 0 for none. */
    rays: 4,
    /** Reach of the rays from centre, in quad uv. */
    rayLen: 0.88,
    /** Half-width of each ray near its base, in quad uv. */
    rayWidth: 0.11,
    /** Current pulse swell, 0..1. */
    swell: 0,
    /** Constant per-play rotation angle, in radians. */
    phase: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float soft = smoothstep(0.15, 0.4, EDGE);
  float flatMask = 1.0 - soft;
  float r = length(uv);
  float ang = atan(uv.y, uv.x) - p_phase;
  float edgeFade = 1.0 - smoothstep(0.84, 0.99, r);

  // Analytical polar-folded glint rays (zero loops). Active when p_rays >= 0.5.
  float hasRays = step(0.5, p_rays);
  float nRays = max(1.0, floor(p_rays + 0.5));
  float cell = 6.2831853 / nRays;
  float k = floor(ang / cell + 0.5);
  float ra = k * cell + p_phase;
  float cr = cos(ra);
  float sr = sin(ra);
  float along = uv.x * cr + uv.y * sr;
  float across = abs(-uv.x * sr + uv.y * cr);

  // Sleek tapered diamond-needle rays radiating cleanly from the lamp.
  float startR = 0.14;
  float span = max(p_rayLen - startR, 0.01);
  float frac = clamp((along - startR) / span, 0.0, 1.0);
  float taper = (1.0 - frac) * smoothstep(0.0, 0.14, frac);
  float halfW = max(p_rayWidth * taper, PIXEL * 0.65 * step(0.08, taper));
  float dRay = max(across - halfW, max(startR - along, along - p_rayLen));
  float rayBody = hasRays * fillw(dRay, max(p_rayWidth * 1.4, 0.04)) * step(0.02, p_rayLen - startR);
  float rayGlow = hasRays * soft * (0.48 + 0.38 * p_swell) * halo(max(dRay, 0.0), 0.09 + 0.06 * p_swell) * edgeFade * step(startR * 0.5, along);

  // Compact scalloped diamond corona tucked just around the lamp (keeps halo readable even when rays == 0).
  float coronaScale = mix(0.46, 0.36, hasRays);
  float coronaR = p_radius * coronaScale * (0.86 + 0.24 * p_swell) * (1.0 + 0.12 * cos((ang + 0.785398) * 4.0));
  float dCorona = r - coronaR;
  float coronaBody = flatMask * fill(dCorona);

  // Soft themes: warm, swelling luminous halo bloom (primary inner -> accent outer), zero hard ring edge!
  float bloomR = max(0.25, p_radius * (0.72 + 0.26 * p_swell));
  float bloomFall = clamp(1.0 - r / bloomR, 0.0, 1.0);
  float bloomA = soft * (0.34 + 0.42 * p_swell) * pow(bloomFall, 1.85) * edgeFade;
  // A delicate feathered wave crest inside the bloom that swells outward with the pulse.
  float crestR = p_radius * (0.34 + 0.34 * p_swell);
  float crestA = soft * (0.18 + 0.30 * p_swell) * exp(-pow(abs((r - crestR) / 0.16), 2.0)) * edgeFade;

  float solidA = max(rayBody, coronaBody);
  float glowA = max(max(bloomA, crestA), rayGlow);
  float cover = max(solidA, glowA);

  // Colouring: c0 (accent) for glint rays & corona, c2 (core) along ray spines, c1 (primary) for the soft inner halo bloom.
  vec3 rayCol = mix(c0, c2, (1.0 - frac) * 0.45);
  vec3 coronaCol = inked(c0, dCorona);
  vec3 solidCol = mix(coronaCol, inked(rayCol, dRay * 1.5), clamp(rayBody / max(solidA, 1e-4), 0.0, 1.0));
  vec3 bloomCol = mix(c0, c1, smoothstep(bloomR * 0.85, bloomR * 0.18, r));
  vec3 glowCol = mix(bloomCol, c0, clamp(max(rayGlow, crestA * 0.65) / max(glowA, 1e-4), 0.0, 1.0));
  vec3 outCol = mix(glowCol, solidCol, clamp(solidA / max(cover, 1e-4), 0.0, 1.0));
  return vec4(outCol, cover);
}`,
});

/**
 * The lit floor pad around the base (0, 0), drawn in ground space: an outer c0 (secondary) anchor ring,
 * a breathing inner c1 (primary) ring, four cardinal landmark notches in c2 (accent), and a warm floor
 * light pool on soft themes.
 */
export const beaconBase = defineShape({
  name: 'beacon-base',
  about: 'A grounded beacon floor pad: outer c0 ring, inner c1 ring, cardinal c2 ticks, and a soft light pool.',
  params: {
    /** Outer anchor ring radius, in quad uv. */
    radius: 0.72,
    /** Outer anchor ring thickness, in quad uv. */
    width: 0.12,
    /** Number of cardinal landmark ticks around the ring. */
    ticks: 4,
    /** Current pulse level, 0..1. */
    pulse: 0,
    /** Constant per-play rotation angle, in radians. */
    phase: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float soft = smoothstep(0.15, 0.4, EDGE);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float r = length(uv);
  float edgeFade = 1.0 - smoothstep(0.86, 0.99, r);

  // Outer anchor ring in c0 (secondary). Consistent threshold keeps ring and ticks disappearing together when shrinking.
  float ow = p_width * 0.5;
  float ringKeep = step(0.55 * px, ow);
  float dOuter = abs(r - p_radius) - max(ow, PIXEL * 0.65);
  float outerSolid = fill(dOuter) * ringKeep;

  // Inner luminous ring in c1 (primary), breathing gently with the pulse.
  float innerR = p_radius * (0.44 + 0.06 * p_pulse);
  float iw = p_width * 0.46;
  float dInner = abs(r - innerR) - max(iw, PIXEL * 0.6);
  float innerSolid = fill(dInner) * ringKeep;

  // Four cardinal compass notches crossing the outer ring in c2 (accent).
  float nTicks = max(1.0, floor(p_ticks + 0.5));
  float cell = 6.2831853 / nTicks;
  float ang = atan(uv.y, uv.x) - p_phase;
  float k = floor(ang / cell + 0.5);
  float ta = k * cell + p_phase;
  float ct = cos(ta);
  float st = sin(ta);
  float along = uv.x * ct + uv.y * st;
  float across = abs(-uv.x * st + uv.y * ct);
  float tickIn = p_radius - p_width * 0.95;
  float tickOut = p_radius + p_width * 1.1;
  float tickW = max(p_width * 0.48, PIXEL * 0.75);
  float dTick = max(across - tickW, max(tickIn - along, along - tickOut));
  float tickSolid = fillw(dTick, max(p_width * 1.5, 0.05)) * ringKeep;

  // Soft floor light pool and ring bloom on glowing themes only (zero on flat themes!).
  float poolA = soft * (0.32 + 0.24 * p_pulse) * pow(clamp(1.0 - r / (p_radius + 0.16), 0.0, 1.0), 1.45);
  float rimGlow = soft * (0.42 + 0.28 * p_pulse) * halo(max(dOuter, 0.0), p_width * 1.8 + 0.08) * edgeFade;

  float solidA = max(max(outerSolid, innerSolid), tickSolid);
  float cover = max(solidA, max(poolA, rimGlow));

  // Keep ink thin on slender rings so toon never turns them all-black.
  float oInk = max(1.0, 0.11 / max(ow, 1e-4));
  float iInk = max(1.0, 0.11 / max(iw, 1e-4));
  vec3 outerCol = inked(c0, dOuter * oInk);
  vec3 innerCol = inked(c1, dInner * iInk);
  vec3 tickCol = inked(c2, dTick * 1.4);

  vec3 solidCol = outerCol;
  solidCol = mix(solidCol, innerCol, clamp(innerSolid / max(max(outerSolid, innerSolid), 1e-4), 0.0, 1.0));
  solidCol = mix(solidCol, tickCol, clamp(tickSolid / max(solidA, 1e-4), 0.0, 1.0));
  vec3 glowCol = mix(c0, c1, smoothstep(p_radius, 0.08, r));
  vec3 outCol = mix(glowCol, solidCol, clamp(solidA / max(cover, 1e-4), 0.0, 1.0));
  return vec4(outCol, cover);
}`,
});

/**
 * The gentle glow falling from the elevated beacon light down onto its base and surroundings.
 * On soft themes: a smooth downward bell/cone of spilled light (c0 near the lamp, c1 toward the floor).
 * On flat themes: a single sleek tapered vertical plumb-glint diamond connecting lamp to base (zero stick-figure legs,
 * zero translucent paint, zero checkerboard).
 */
export const beaconWash = defineShape({
  name: 'beacon-wash',
  about: 'A gentle downward wash of light falling from the beacon lamp onto the floor: c0 upper glow, c1 lower spill.',
  params: {
    /** How wide the wash spreads toward the floor, 0..1 in quad uv. */
    spread: 0.72,
    /** Current pulse level, 0..1. */
    pulse: 0,
    /** Overall strength multiplier, 0..1. */
    strength: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float soft = smoothstep(0.15, 0.4, EDGE);
  float flatMask = 1.0 - soft;
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  // Vertical coordinate h: 0 at the ground base (uv.y = -1), 1 at the lamp (uv.y = +1).
  float h = clamp((uv.y + 1.0) * 0.5, 0.0, 1.0);
  float coneW = mix(p_spread * 0.86, 0.16, pow(h, 0.82));

  // Soft-theme continuous downward light bell, fading cleanly before all four quad borders.
  float rx = abs(uv.x) / max(coneW, 0.06);
  float horz = exp(-rx * rx * 2.0) * (1.0 - smoothstep(0.80, 0.98, abs(uv.x)));
  float vert = smoothstep(0.02, 0.22, h) * (1.0 - smoothstep(0.76, 0.98, h));
  float softA = soft * p_strength * (0.38 + 0.34 * p_pulse) * horz * vert;

  // Flat-theme sleek centered vertical plumb-glint diamond between lamp and base: clean, solid, never stick-figure legs.
  float vEnv = clamp(sin(clamp((h - 0.14) / 0.72, 0.0, 1.0) * 3.1415926), 0.0, 1.0);
  float outerHalfW = max((0.068 + 0.024 * p_pulse) * p_strength * vEnv, PIXEL * 0.7 * step(0.15, vEnv));
  float innerHalfW = outerHalfW * 0.45;
  float dOuter = max(abs(uv.x) - outerHalfW, max(0.14 - h, h - 0.86));
  float dInner = max(abs(uv.x) - innerHalfW, max(0.24 - h, h - 0.76));
  float outerA = flatMask * fillw(dOuter, 0.08) * step(0.65 * px, outerHalfW) * step(0.05, p_strength);
  float innerMask = fillw(dInner, 0.06) * step(0.65 * px, innerHalfW);

  float cover = max(softA, outerA);
  vec3 softCol = mix(c1, c0, smoothstep(0.15, 0.85, h));
  vec3 flatCol = inked(mix(c1, c0, innerMask), dOuter * 1.4);
  vec3 outCol = mix(softCol, flatCol, clamp(outerA / max(cover, 1e-4), 0.0, 1.0));
  return vec4(outCol, cover);
}`,
});
