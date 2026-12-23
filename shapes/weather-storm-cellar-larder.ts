import type { ShapeDef } from '../core/index.ts';

/**
 * Quart glass cellar preserving/pickle jar with rounded shoulders, threaded glass neck,
 * ribbed metal screw lid, rippling rainwater pool at the bottom, and curved glass reflections
 * & condensation frost controlled by `clarity` and `water`.
 */
export const cellarPickleJar: ShapeDef = {
  name: 'cellar-pickle-jar',
  about: 'Quart glass preserving jar with metal screw lid, curved reflections and rippling bottom rainwater pool.',
  thin: '',
  params: {
    clarity: 1.0,
    water: 0.32,
    phase: 0.0,
    open: 1.0,
  },
  glsl: `
    float sdBox(vec2 p, vec2 b) {
      vec2 d = abs(p) - b;
      return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
    }

    vec4 shape(vec2 uv) {
      float op = clamp(p_open, 0.0, 1.0);
      if (op <= 0.01) return vec4(0.0);

      vec2 q = uv / max(op, 0.08);
      float quadMask = (1.0 - smoothstep(0.80, 0.96, abs(uv.x))) * (1.0 - smoothstep(0.80, 0.96, abs(uv.y)));

      float cl = clamp(p_clarity, 0.25, 2.0);
      float wLvl = clamp(p_water, 0.1, 0.6);
      float ph = p_phase * 6.2831853;

      // 1. Main glass jar body (rounded quart cylinder) + sloped shoulder + neck
      float bodyD = sdBox(q - vec2(0.0, -0.14), vec2(0.47, 0.44)) - 0.13;
      float shoulderD = sdBox(q - vec2(0.0, 0.34), vec2(0.33, 0.12)) - 0.08;
      float neckD = sdBox(q - vec2(0.0, 0.48), vec2(0.32, 0.06)) - 0.025;
      float glassD = min(min(bodyD, shoulderD), neckD);
      float insideGlass = 1.0 - smoothstep(-0.015, 0.015, glassD);

      // Thick glass wall rim & misty condensation collar controlled by clarity
      float rimThick = mix(0.075, 0.032, clamp((cl - 0.3) / 1.5, 0.0, 1.0));
      float glassRimD = abs(glassD + rimThick * 0.7) - rimThick;

      // 2. Ribbed metal preserving screw lid on top
      float lidD = sdBox(q - vec2(0.0, 0.60), vec2(0.37, 0.088)) - 0.026;
      float lidBand = sdBox(q - vec2(0.0, 0.515), vec2(0.39, 0.024)) - 0.012;
      float lidAll = min(lidD, lidBand);
      float lidRibs = smoothstep(0.55, 0.85, sin(q.x * 46.0)) * step(0.51, q.y) * step(q.y, 0.68);

      // 3. Rippling rainwater pool gathered at the bottom of the jar
      float poolTopY = mix(-0.60, -0.14, wLvl);
      float ripple = 0.020 * sin(q.x * 11.0 - ph) + 0.012 * cos(q.x * 18.0 + ph * 2.0);
      float poolD = max(glassD + 0.042, q.y - (poolTopY + ripple));
      float meniscusD = max(glassD + 0.042, abs(q.y - (poolTopY + ripple)) - 0.026);

      // 4. Curved vertical glass reflections + bright diagonal glass glare (grows bolder with clarity)
      float reflW = mix(0.018, 0.048, clamp((cl - 0.3) / 1.5, 0.0, 1.0));
      float reflL = sdBox(q - vec2(-0.43, -0.09), vec2(reflW, 0.34)) - 0.018;
      float reflR = sdBox(q - vec2(0.44, -0.14), vec2(reflW * 0.55, 0.24)) - 0.014;
      float reflD = min(reflL, reflR);
      float lidSpec = sdBox(q - vec2(-0.14, 0.61), vec2(0.12, 0.03)) - 0.015;

      // Tiny condensation beads clinging along the underside of the lid collar
      float beadX = fract((q.x + 0.28) * 5.0) - 0.5;
      float lidBeads = length(vec2(beadX / 5.0, q.y - 0.44)) - 0.024;
      lidBeads = max(lidBeads, abs(q.x) - 0.28);

      float allD = min(glassD, lidAll);

      if (EDGE < 0.15) {
        float jarCov = fillw(allD, 0.42);
        if (jarCov < 0.02) return vec4(0.0);

        float lidCov = fillw(lidAll, 0.32);
        float rimCov = fillw(glassRimD, 0.32) * (1.0 - lidCov);
        float poolCov = fillw(poolD, 0.35) * (1.0 - lidCov);
        float menCov = fillw(meniscusD, 0.28) * (1.0 - lidCov);
        float reflCov = fillw(reflD, 0.28) * (1.0 - lidCov);
        float beadCov = fillw(lidBeads, 0.25) * (1.0 - lidCov);
        float lSpecCov = fillw(lidSpec, 0.25) * lidCov;

        // Clean pure cel roles (no muddy c1/c2 mix!): crisp accent glass, secondary rainwater pool, primary lid & reflections
        vec3 col = c2;
        col = mix(col, c1, clamp(poolCov + rimCov * clamp(0.82 - 0.35 * cl, 0.15, 0.78), 0.0, 1.0));
        col = mix(col, c0, clamp(lidCov + menCov * 0.85 + reflCov * 0.92 + beadCov * 0.88 + lSpecCov, 0.0, 1.0));
        col = mix(col, c1, lidRibs * lidCov * 0.32);
        col = inked(col, allD);
        return vec4(col, jarCov * quadMask);
      }

      // Soft / neon theme: translucent luminous glass jar with gleaming rim, metal lid & bottom pool
      float bodyTint = insideGlass * clamp(0.44 - 0.16 * cl, 0.10, 0.42);
      float rimCore = fillw(glassRimD, 0.45) * (0.62 + 0.32 * cl);
      float rimHalo = halo(max(glassRimD, 0.0), 0.16) * (0.44 + 0.26 * cl);
      float lidCore = fillw(lidAll, 0.4) * 0.94;
      float lidHalo = halo(max(lidAll, 0.0), 0.15) * 0.48;
      float poolCore = fillw(poolD, 0.55) * 0.60;
      float menGlow = halo(max(meniscusD, 0.0), 0.10) * 0.88;
      float reflGlow = halo(max(reflD, 0.0), 0.09) * (0.48 + 0.42 * cl);
      float beadGlow = halo(max(lidBeads, 0.0), 0.07) * 0.75;

      vec3 col = c1 * (bodyTint + poolCore + rimHalo * 0.35)
               + c0 * (lidCore + lidHalo * 0.7 + reflGlow * 0.92 + beadGlow * 0.6 + lidRibs * lidCore * 0.2)
               + c2 * (rimCore * 0.88 + rimHalo * 0.68 + menGlow + reflGlow * 0.45 + beadGlow * 0.5);
      float a = clamp((bodyTint + rimCore * 0.86 + rimHalo * 0.58 + lidCore + lidHalo * 0.45 + poolCore + menGlow * 0.65 + reflGlow * 0.62 + beadGlow * 0.4) * op * quadMask, 0.0, 1.0);
      return vec4(col / max(a, 0.08), a);
    }
  `,
};

/**
 * Plump captive storm rain cloud hovering inside the upper quart jar, breathing gently
 * with rounded cumulus puffs, darker rain belly, and luminous storm-rim highlights.
 */
export const jarRainCloud: ShapeDef = {
  name: 'cellar-jar-rain-cloud',
  about: 'Small captive rain cloud hovering behind the jar glass with cumulus puffs and inner glow.',
  thin: '',
  params: {
    phase: 0.0,
    sway: 1.0,
    open: 1.0,
  },
  glsl: `
    vec4 shape(vec2 uv) {
      float op = clamp(p_open, 0.0, 1.0);
      if (op <= 0.01) return vec4(0.0);

      vec2 q = uv / max(op, 0.08);
      float quadMask = (1.0 - smoothstep(0.78, 0.96, abs(uv.x))) * (1.0 - smoothstep(0.78, 0.96, abs(uv.y)));

      float ph = p_phase * 6.2831853;
      float sw = clamp(p_sway, 0.2, 2.0);
      float pulse1 = 0.045 * sw * sin(ph);
      float pulse2 = 0.038 * sw * cos(ph);

      // Five plump overlapping cumulus lobes forming an unmistakable miniature rain cloud
      float cMid = length((q - vec2(0.0, 0.15 + pulse1)) * vec2(0.92, 1.02)) - 0.36;
      float cL   = length((q - vec2(-0.35, -0.02 + pulse2)) * vec2(0.98, 1.08)) - 0.28;
      float cR   = length((q - vec2(0.35, -0.01 - pulse2)) * vec2(0.98, 1.08)) - 0.27;
      float cLowL = length((q - vec2(-0.17, -0.15)) * vec2(0.84, 1.32)) - 0.25;
      float cLowR = length((q - vec2(0.17, -0.15)) * vec2(0.84, 1.32)) - 0.25;

      float cloudD = min(min(cMid, min(cL, cR)), min(cLowL, cLowR));
      cloudD = max(cloudD, -0.33 - q.y);

      float topMask = smoothstep(-0.14, 0.24, q.y);
      float bellyMask = 1.0 - smoothstep(-0.32, -0.06, q.y);
      float innerShimmer = 0.5 + 0.5 * sin(ph * 2.0 + q.x * 3.5);

      if (EDGE < 0.15) {
        float cov = fillw(cloudD, 0.42);
        if (cov < 0.02) return vec4(0.0);

        float belly = step(q.y, -0.08);
        vec3 col = mix(c0, c1, belly * 0.85);
        col = inked(col, cloudD);
        return vec4(col, cov * quadMask);
      }

      float fill = fillw(cloudD, 0.72);
      float aura = halo(max(cloudD, 0.0), 0.26) * (0.58 + 0.26 * innerShimmer);
      vec3 bodyCol = mix(c1, c0, topMask * 0.86);
      bodyCol = mix(bodyCol, c2, bellyMask * 0.42 + innerShimmer * 0.22);

      vec3 col = bodyCol * (fill + aura * 0.65) + c2 * (aura * 0.52);
      float a = clamp((fill * 0.95 + aura * 0.74) * op * quadMask, 0.0, 1.0);
      return vec4(col / max(a, 0.08), a);
    }
  `,
};
