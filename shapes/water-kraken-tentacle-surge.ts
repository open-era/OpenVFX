// Shapes for water.kraken-tentacle-surge: a massive, muscular, sucker-lined kraken tentacle breaching out of flat
// sea swell and slapping back down, plus a pale dawn glow dome and undulating sea-swell crest at the waterline.
import { defineShape } from '../core/define.ts';

/**
 * A thick, tapering S-curved kraken tentacle rising from the sea waterline, arching its hooked tip high,
 * and whipping forward to slap back onto the waves.
 * c0 is the wet dorsal skin, c1 the deep shadowed ventral flank, c2 the pale sucker cups and dawn rim sheen.
 */
export const krakenTentacle = defineShape({
  name: 'water-kraken-tentacle-surge-arm',
  about: 'A thick tapering S-curved kraken tentacle with rows of pale suckers and wet dawn sheen rising from and slapping into water.',
  thin: '',
  params: {
    /** How high the arm has breached above the waterline (0 submerged .. 1 full height). */
    rise: 1,
    /** Forward/downward slap progress (0 upright/coiled .. 1 slapped down across the swell). */
    slam: 0,
    /** Tip curl strength (0.3 gentle arch .. 1.8 tight coiled hook). */
    curl: 1,
    /** Base thickness multiplier (0.55 slender .. 1.65 massive). */
    thick: 1,
    /** Number of sucker cups along the concave underside. */
    suckers: 8,
    /** Dawn wet rim sheen strength along the dorsal curve. */
    sheen: 1,
    /** Direction lean (-1 or +1) so repeated plays can breach left or right. */
    dir: 1,
    /** Clean vanish scale near end after plunge (1 full .. 0 gone). */
    vis: 1,
  },
  glsl: `vec2 tentaclePt(float s, float rise, float slam, float curl, float dir) {
  // Base anchored just below the waterline (-0.84) so the arm emerges solidly from the sea.
  float h = rise * (1.0 - 0.52 * slam);
  // Sinuous rising S-curve that curls into a hooked kraken tip, then whips in a curved lash onto the swell.
  float sWave = sin(s * 3.14159265);
  float whipCurve = sin(s * 4.2 - slam * 1.4) * 0.14 * (1.0 - 0.4 * slam);
  float archX = dir * (-0.34 + 0.54 * s + sWave * (0.34 * (0.65 + 0.35 * curl)) + whipCurve);
  float hookX = -dir * pow(s, 2.15) * 0.46 * curl;
  float slapX = dir * (-0.32 + 1.12 * s + 0.14 * sin(s * 3.14159265));
  float x = mix(archX + hookX, slapX, slam);

  float archY = -0.84 + s * (1.80 * h) - pow(s, 2.4) * (0.46 * curl * h);
  // Keep a sinuous arched whip-back during the slam so it never flattens into a straight fin.
  float slapY = -0.84 + sin(s * 3.14159265) * (0.52 * rise) - 0.10 * s * rise;
  float y = mix(archY, slapY, slam);
  return vec2(x, y);
}

vec4 shape(vec2 uv) {
  if (p_rise <= 0.05 || p_vis <= 0.14) return vec4(0.0);

  float waterY = -0.80;
  if (uv.y < waterY - 0.12) return vec4(0.0);

  float baseR = 0.255 * p_thick * p_vis;
  float minD = 1e5;
  float bestS = 0.0;
  float bestSide = 0.0;

  vec2 prev = tentaclePt(0.0, p_rise, p_slam, p_curl, p_dir);
  float prevR = baseR;

  // 7-segment exact capsule chain along the spine (<= 8 iterations for WGSL portability).
  for (int i = 1; i <= 7; i++) {
    float s1 = float(i) / 7.0;
    float s0 = float(i - 1) / 7.0;
    vec2 curr = tentaclePt(s1, p_rise, p_slam, p_curl, p_dir);
    float currR = baseR * mix(1.0, 0.18, pow(s1, 0.82));

    vec2 ba = curr - prev;
    vec2 pa = uv - prev;
    float ba2 = max(dot(ba, ba), 1e-5);
    float t = clamp(dot(pa, ba) / ba2, 0.0, 1.0);
    vec2 diff = pa - ba * t;
    float segR = mix(prevR, currR, t);
    float segD = length(diff) - segR;

    if (segD < minD) {
      minD = segD;
      bestS = mix(s0, s1, t);
      vec2 tang = ba * inversesqrt(ba2);
      float crossZ = tang.x * diff.y - tang.y * diff.x;
      bestSide = clamp((crossZ * p_dir) / max(segR, 0.01), -1.0, 1.0);
    }

    prev = curr;
    prevR = currR;
  }

  // Smooth waterline clip so the arm rises cleanly out of and plunges back under the sea.
  float dWater = waterY - uv.y;
  float k = 0.028;
  float hClip = clamp(0.5 + 0.5 * (minD - dWater) / k, 0.0, 1.0);
  float d = mix(dWater, minD, hClip) + k * hClip * (1.0 - hClip);

  float bodyA = fill(d);
  float rimHalo = EDGE * 0.34 * clamp(0.45 + 0.4 * p_sheen, 0.0, 1.0) * halo(max(d, 0.0), 0.085);
  float a = max(bodyA, rimHalo);
  if (a <= 0.001) return vec4(0.0);

  // Muscular cylindrical shading: c0 (primary) across wet dorsal skin, c1 (secondary) across a rich shaded ventral flank.
  float flankShade = (1.0 - smoothstep(-0.62, 0.38, bestSide)) * 0.85 + (1.0 - bestS) * 0.16;
  float muscle = 0.5 + 0.5 * sin(bestS * 22.0 - U * 5.0);
  vec3 skin = mix(c0, c1, clamp(flankShade + 0.14 * muscle, 0.0, 1.0));

  // Crisp rows of pale circular suckers lining the ventral underside (bestSide < -0.1).
  float suCount = max(4.0, floor(p_suckers + 0.5));
  float sPos = bestS * suCount;
  float sCell = fract(sPos) - 0.5;
  float inBand = step(0.08, bestS) * step(bestS, 0.90);
  float cupDist = length(vec2(sCell * 0.58, (bestSide + 0.46) * 0.85));
  float suckerMask = (1.0 - smoothstep(0.18, 0.42, cupDist)) * inBand;
  float suckerRim = (1.0 - smoothstep(0.28, 0.44, cupDist)) * (1.0 - (1.0 - smoothstep(0.08, 0.20, cupDist))) * inBand;
  vec3 col = mix(skin, c2, clamp(suckerMask * 0.86 + suckerRim * 0.38, 0.0, 1.0));

  // Bright pale dawn rim sheen glistening along the sunlit dorsal curve.
  float sheenBand = smoothstep(0.24, 0.82, bestSide) * (0.58 + 0.42 * muscle) * clamp(0.35 + 0.55 * p_sheen, 0.2, 1.0);
  col = mix(col, c2, clamp(sheenBand * 0.78, 0.0, 1.0));

  // White foaming waterline collar where the tentacle breaks the sea surface.
  float collar = (1.0 - smoothstep(0.0, 0.12, abs(uv.y - waterY))) * (1.0 - smoothstep(0.0, 0.18, minD));
  col = mix(col, c2, clamp(collar * 0.65, 0.0, 1.0));

  float inkD = d * max(1.0, 0.55 / max(p_vis, 0.15));
  vec3 finalRgb = mix(c2, inked(col, inkD), clamp(bodyA / max(a, 0.0001), 0.0, 1.0));
  return vec4(finalRgb, a);
}`,
});

/**
 * Pale dawn glow fan rising over an undulating sea-swell crest aligned cleanly with the waterline (uv.y = -0.35).
 * c0 is the pale dawn accent glow, c1 the bright sunrise crest core, c2 the tinted sea swell.
 */
export const dawnSurface = defineShape({
  name: 'water-kraken-tentacle-surge-dawn',
  about: 'A pale dawn glow fan above a sculpted sea-swell crest at the waterline.',
  thin: 'width',
  params: {
    /** Sea-swell crest thickness; animates to 0 at end so flat themes leave no ghost. */
    width: 0.11,
    /** Dawn glow intensity and sky-dome reach, 0.25..2. */
    glow: 1,
    /** Horizontal spread of the swell crest across the waterline, 0.3..0.95. */
    spread: 0.78,
    /** Gentle wave animation phase. */
    wave: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  if (p_width <= 0.01) return vec4(0.0);

  // Waterline sits at wy = -0.35 so the dawn sky dome fills the upper quad cleanly behind the tentacle.
  float wy = -0.35;
  float halfW = p_spread;
  float nx = clamp(uv.x / max(halfW, 0.1), -1.0, 1.0);
  // Sculpted tapered ocean swell crest: arches slightly at the breach centre and tapers to sharp points at both ends.
  float swellCurve = 0.045 * cos(nx * 3.14159265) + 0.022 * sin(uv.x * 9.0 + p_wave * 6.28318);
  float env = pow(max(1.0 - nx * nx, 0.0), 0.65);
  float thick = p_width * env;
  float dx = abs(uv.x) - halfW;
  float dy = abs(uv.y - (wy + swellCurve)) - thick * 0.55;
  float dCrest = length(max(vec2(dx, dy), 0.0)) + min(max(dx, dy), 0.0);

  // Secondary smaller foam wavelet just in front of the main crest.
  float halfW2 = halfW * 0.58;
  float nx2 = clamp(uv.x / max(halfW2, 0.1), -1.0, 1.0);
  float thick2 = p_width * 0.42 * pow(max(1.0 - nx2 * nx2, 0.0), 0.7);
  float dy2 = abs(uv.y - (wy - 0.14 - 0.015 * cos(uv.x * 11.0 - p_wave * 6.28318))) - thick2 * 0.5;
  float dWave2 = length(max(vec2(abs(uv.x) - halfW2, dy2), 0.0)) + min(max(abs(uv.x) - halfW2, dy2), 0.0);

  float dSurf = min(dCrest, dWave2);
  float cut = mix(step(0.85 * px, p_width), 1.0, smoothstep(0.05, 0.25, EDGE));
  float surfA = fillw(dSurf, max(p_width * 2.2, 0.08)) * cut;

  // Soft pale dawn sky glow arching behind the breaching arm (soft themes only, zero smudge on toon/pixel).
  vec2 dome = vec2(uv.x / max(halfW * 1.15, 0.25), (uv.y - wy) / max(0.72 + 0.30 * p_glow, 0.4));
  float above = smoothstep(-0.14, 0.10, uv.y - wy);
  float domeR = length(dome);
  float domeA = EDGE * clamp(0.30 + 0.28 * p_glow, 0.0, 0.85) * pow(clamp(1.0 - domeR, 0.0, 1.0), 1.65) * above * (1.0 - smoothstep(0.76, 0.98, length(uv)));

  float a = max(surfA, domeA);
  if (a <= 0.001) return vec4(0.0);

  float hot = pow(max(1.0 - nx * nx, 0.0), 0.8);
  vec3 surfCol = mix(c0, c1, smoothstep(0.25, 0.85, hot));
  vec3 skyCol = mix(c2, c0, smoothstep(0.0, 0.72, 1.0 - domeR));
  vec3 col = mix(skyCol, surfCol, clamp(surfA / max(a, 0.0001), 0.0, 1.0));
  return vec4(col, a);
}`,
});
