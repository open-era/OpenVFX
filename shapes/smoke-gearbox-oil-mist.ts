// Custom shapes for smoke.gearbox-oil-mist:
// - `breatherVentPipe`: machined crankcase breather pipe stub, bolted flange collar and oil-warm throat pulsing in sync with the idle cycle.
// - `oilMistPlume`: curling, rising column of layered translucent oil-mist puffs thickening mid-plume and thinning into soft rafter haze.
// Both are 100% WGSL-portable (fixed loop bounds <= 6, no discard/while, guarded divisions) and strictly periodic in U.
import { defineShape } from '../core/define.ts';

const MIST_HELPERS = `
float mistRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

vec4 mistOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
`;

export const breatherVentPipe = defineShape({
  name: 'breather-vent-pipe',
  about:
    'Machined crankcase breather pipe nozzle with bolted flange collar and pulsing warm oil-mist mouth: c0 steel body, c1 oil-warm bore glow, c2 flange highlight.',
  params: {
    /** Whole idle puff cycles per period (1..3) so the loop closes seamlessly. */
    cycles: 2,
    /** Amber oil-tint warmth at the breather filter mouth (0.15..1.0). */
    amber: 0.72,
  },
  glsl: `${MIST_HELPERS}
vec4 shape(vec2 uv) {
  float cyc = max(1.0, floor(p_cycles + 0.5));
  float idle = 0.5 + 0.5 * cos(U * 6.2831853 * cyc);

  // Industrial crankcase breather assembly: bolted mounting base + vertical stem + ribbed hex collar + flared top mouth (fits inside |uv| <= 0.66).
  float dBase = mistRoundBox(uv - vec2(0.0, -0.34), vec2(0.46, 0.10), 0.045);
  float dStem = mistRoundBox(uv - vec2(0.0, -0.10), vec2(0.26, 0.28), 0.06);
  float dCollar = mistRoundBox(uv - vec2(0.0, 0.08), vec2(0.40, 0.11), 0.048);
  float dLip = mistRoundBox(uv - vec2(0.0, 0.28), vec2(0.32, 0.085), 0.045);
  float dBody = min(min(dBase, dStem), min(dCollar, dLip));
  if (dBody > 0.20) return vec4(c0, 0.0);

  // Top elliptical breather bore opening emitting warm glowing oil vapor (isotropic mouth glow so halo stays round, never a wide flat shelf).
  vec2 boreP = (uv - vec2(0.0, 0.32)) / vec2(0.25, 0.08);
  float dBore = (length(boreP) - 1.0) * 0.08;
  float dMouthHalo = length((uv - vec2(0.0, 0.32)) * vec2(1.0, 1.35)) - 0.16;

  float bodyA = fillw(dBody, 0.45);
  float mouthGlow = EDGE * (0.34 + 0.24 * idle) * halo(max(dMouthHalo, 0.0), 0.24);
  float a = max(bodyA, mouthGlow);
  if (a < 0.002) return vec4(c0, 0.0);

  // Cylindrical machined shading across x + bright flange/collar highlights + mounting bolt dots on base lugs.
  float cyl = 0.5 + 0.5 * cos(clamp(uv.x / 0.40, -1.0, 1.0) * 3.14159265);
  float spec = pow(max(0.0, 1.0 - abs(uv.x + 0.12) / 0.17), 2.2);
  float collarMask = fillw(dCollar, 0.35);
  float boreMask = fillw(dBore, 0.3);
  float boltDot = (1.0 - smoothstep(0.025, 0.065, length(vec2(abs(uv.x) - 0.34, uv.y + 0.34))));

  vec3 metalCol = mix(c0 * 0.62, c0, 0.35 + 0.65 * cyl);
  metalCol = mix(metalCol, c2, clamp(spec * 0.72 + collarMask * 0.36 + boltDot * 0.85, 0.0, 1.0));
  vec3 boreCol = mix(c0 * 0.42, mix(c1, c2, 0.48 * p_amber), clamp(0.45 + 0.55 * idle, 0.0, 1.0));
  vec3 col = mix(metalCol, boreCol, boreMask);

  vec3 outCol = mix(mix(c1, c2, 0.45), inked(col, dBody), bodyA);
  return vec4(outCol, a);
}`,
});

export const oilMistPlume = defineShape({
  name: 'oil-mist-plume',
  about:
    'A curling, rising plume of layered oil-mist puffs climbing from the breather pipe and thinning near the rafters: c0 amber mist glow, c1 smoky crankcase body, c2 workshop backlight rim.',
  params: {
    /** Whole idle puff cycles per period (1..3) so the loop closes seamlessly. */
    cycles: 2,
    /** Puff thickness & vapor density multiplier (0.45..1.85). */
    density: 1,
    /** Warm amber backlit oil-haze share vs deeper smoky vapour (0.15..1.0). */
    amber: 0.72,
    /** Side-to-side curl amplitude (0.25..1.85). */
    curl: 1,
  },
  glsl: `${MIST_HELPERS}
vec4 shape(vec2 uv) {
  float invAsp = 1.0 / max(ASPECT, 0.25);
  vec2 p = vec2(uv.x, uv.y * invAsp);
  float maxY = invAsp * 0.80;
  float cyc = max(1.0, floor(p_cycles + 0.5));
  float phaseU = U * cyc;
  float dens = clamp(p_density, 0.4, 2.0);
  float amb = clamp(p_amber, 0.1, 1.0);
  float curlA = clamp(p_curl, 0.2, 2.0);

  vec4 acc = vec4(0.0);

  // 6 staggered rising oil-mist puffs: born tight at the breather pipe, curling smoothly upward in a lazy S-wave,
  // thickening mid-plume, then drifting slightly and thinning into soft rafter haze before the top border.
  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    float t = fract(phaseU + fi / 6.0);
    float h = hash21(vec2(fi * 4.13 + 0.7, floor(PLAY * 83.0) + 1.5));

    float yPos = mix(-0.74, 0.66, pow(t, 0.90)) * maxY;
    // Lazy S-curl + gentle upper-rafter drift kept strictly inside |x| <= 0.52 so halos never touch the quad border.
    float sway = sin(t * 6.2831853 + fi * 1.0472 + PLAY * 6.2831853) * (0.06 + 0.22 * pow(t, 1.1)) * curlA;
    float rafterDrift = 0.14 * pow(t, 2.2) * (h - 0.35);
    float xPos = clamp(sway + rafterDrift, -0.50, 0.50);

    float env = sin(t * 3.14159265);
    float swell = pow(env, 0.70) * (0.58 + 0.52 * sin(t * 3.14159265 * 0.85));
    float baseR = mix(0.092, 0.25, pow(t, 0.72)) * (0.76 + 0.28 * dens) * (0.36 + 0.64 * env);
    float rad = clamp(baseR, 0.02, 0.26);

    // Soft billowy cloud puff silhouette (smooth organic roundness for both soft neon haze and cel-shaded toon smoke).
    vec2 q = p - vec2(xPos, yPos);
    float ang = atan(q.y, q.x);
    float lobe = 1.0 + 0.055 * sin(ang * 3.0 + fi * 1.9 + t * 3.5) + 0.04 * cos(ang * 4.0 - fi * 2.3);
    float dPuff = length(q) - rad * lobe;

    float flatCut = EDGE < 0.2 ? step(0.038, rad) : 1.0;
    float bodyA = fillw(dPuff, 0.52) * flatCut;
    float softHaze = EDGE * 0.42 * min(dens, 1.5) * halo(max(dPuff, 0.0), rad * 0.62 + 0.032) * env;
    float puffA = max(bodyA * (EDGE < 0.2 ? 0.96 : (0.58 + 0.26 * min(dens, 1.5)) * swell), softHaze);

    if (puffA > 0.002) {
      // Balanced 3-tone workshop-lit vapor shading:
      // c1 (secondary): deeper smoky underside of each puff
      // c0 (primary): warm glowing amber oil-mist core
      // c2 (accent): crisp backlit workshop-lamp rim crowning the upper-left curve of every curling puff!
      float topLit = smoothstep(-rad * 0.65, rad * 0.78, q.y - q.x * 0.35);
      float rimCrest = smoothstep(-rad * 0.48, -rad * 0.02, dPuff) * smoothstep(-0.1, 0.75, topLit);
      float warmMix = clamp((0.26 + 0.56 * topLit) * (0.35 + 0.65 * amb) * (1.0 - 0.30 * t), 0.0, 1.0);

      vec3 col = mix(c1, c0, EDGE < 0.2 ? smoothstep(0.36, 0.56, warmMix) : warmMix);
      float accMix = clamp(rimCrest * (0.52 + 0.48 * amb) * (0.72 + 0.28 * (1.0 - t)), 0.0, 1.0);
      col = mix(col, c2, EDGE < 0.2 ? smoothstep(0.30, 0.50, accMix) : accMix * 0.88);

      if (EDGE < 0.2 && bodyA > 0.35) {
        col = inked(col, dPuff);
      }
      acc = mistOver(vec4(col, puffA), acc);
    }
  }

  return acc;
}`,
});
