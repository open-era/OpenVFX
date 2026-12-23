// A fracturing boss core: a glowing energy orb split by jagged fissures that widen as pressure builds,
// then pinches into a blinding pinpoint right before detonation. Uses c0 (primary), c1 (core), c2 (secondary).
import { defineShape } from '../core/define.ts';

export const bossCrack = defineShape({
  name: 'boss-crack',
  about:
    'A glowing core splitting with jagged cracks of c1 through a c0/c2 shell. Animate progress from 0 to 1 to widen the fissures, and pinch from 0 to 1 to collapse into a hot pinpoint.',
  params: {
    /** Outer shell radius in uv units (leave margin <= 0.72 so glow never clips the quad). */
    radius: 0.56,
    /** Fracture progress 0..1: cracks lengthen, widen and brighten the core. */
    progress: 0.5,
    /** Number of radial fracture fissures (4..10). */
    cracks: 7,
    /** Pre-detonation implosion pinch 0..1: draws the shell tight into a blazing centre. */
    pinch: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float cracks = max(3.0, floor(p_cracks + 0.5));
  float rad = p_radius * mix(1.0, 0.34, p_pinch);
  // Subtle outward pressure swell as cracks build, cut cleanly by pinch.
  rad *= 1.0 + 0.14 * p_progress * (1.0 - p_pinch);

  // Smooth circular outer boundary so toon/pixel ink outlines stay crisp with zero seams.
  float dBody = r - rad;
  float bodyA = fill(dBody);

  // Radial angular cells for jagged fracture fissures radiating from the centre.
  float s = fract(SEED) * 37.0 + 3.0;
  float ang = atan(uv.y, uv.x) + SEED * 6.2831853;
  float turn = fract(ang / 6.2831853);
  float cell = floor(turn * cracks);
  float cellAng = 6.2831853 / cracks;
  float localAng = (fract(turn * cracks) - 0.5) * cellAng;

  // Deterministic per-crack angle jitter and radial reach inside its cell.
  float h0 = hash21(vec2(cell, s));
  float h1 = hash21(vec2(cell + 13.0, s + 5.0));
  float jitter = (h0 - 0.5) * 0.34 * cellAng;
  // Staggered crack appearance: cracks open one after another as p_progress climbs.
  float born = smoothstep(h1 * 0.62, min(1.0, h1 * 0.62 + 0.24), p_progress);
  float crackLen = rad * (0.45 + 0.75 * born) * (1.0 - 0.45 * p_pinch);

  // Continuous radial zigzag (vanishes at r = 0, small amplitude so cracks stay well inside their cell).
  float jag = (sin(r * 16.0 + cell * 2.3 + s) * 0.6 + sin(r * 29.0 - cell * 3.7) * 0.35) * 0.08 * r;
  float perp = abs((localAng - jitter) * r + jag);
  // Keep crack confined to its angular sector and radial reach.
  float along = 1.0 - smoothstep(crackLen * 0.78, max(crackLen, 0.001), r);
  float crackW = mix(0.018, 0.062, p_progress) * (1.0 - 0.35 * p_pinch) * born;
  float dCrack = perp - crackW;
  float crackCore = fillw(dCrack, 0.14) * along * born;
  float crackHalo = EDGE * 0.75 * halo(max(dCrack, 0.0), 0.11) * along * born;

  // Inner unstable pressure nucleus: swells and turns pure c1 at climax pinch.
  float coreR = rad * mix(0.24, 0.62, p_progress * 0.7 + p_pinch * 0.5);
  float coreA = fill(r - coreR);

  // Shell colour: deeper c2 rim, glowing c0 mid-body, white-hot c1 cracks and nucleus.
  float radialT = clamp(r / max(rad, 0.001), 0.0, 1.0);
  vec3 shellCol = mix(c0, c2, smoothstep(0.25, 0.95, radialT));
  float hot = clamp(max(coreA * (0.55 + 0.45 * p_progress + 0.45 * p_pinch), crackCore), 0.0, 1.0);
  vec3 insideCol = mix(shellCol, c1, hot);
  insideCol = mix(insideCol, c1, p_pinch * 0.7);
  insideCol = inked(insideCol, dBody);

  // Outer aura on soft themes; kept tight inside the quad so edges never clip.
  float outerGlow = EDGE * (0.45 + 0.45 * p_progress) * halo(max(dBody, 0.0), 0.24 * (1.0 - 0.35 * p_pinch));
  float spillA = max(outerGlow, crackHalo * (0.5 + 0.5 * p_progress));
  vec3 spillCol = mix(c0, c1, clamp(crackHalo * 1.1 + p_pinch * 0.6, 0.0, 1.0));

  // Crisp crack tips poking slightly past the shell rim.
  float tipA = crackCore * (1.0 - bodyA) * (1.0 - smoothstep(0.65, 0.85, r));
  float fgA = max(bodyA, tipA);
  vec3 fgCol = bodyA >= tipA ? insideCol : c1;

  float a = fgA + spillA * (1.0 - fgA);
  vec3 rgb = (fgCol * fgA + spillCol * spillA * (1.0 - fgA)) / max(a, 1e-4);
  // Soft fade near the quad boundary as an extra safeguard against quad clipping.
  a *= 1.0 - smoothstep(0.86, 0.97, r);
  return vec4(rgb, a);
}`,
});
