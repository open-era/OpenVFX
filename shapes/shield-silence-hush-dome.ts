import type { ShapeDef } from '../core/index.ts';

/**
 * Hand-drawn pale chalk circle on forum flagstones that traces smoothly around 0..2pi,
 * then flashes bright with radial stone notches as the circle closes and anchors the hush dome.
 */
export const chalkForumRing: ShapeDef = {
  name: 'hush-chalk-forum-ring',
  about: 'Chalk circle drawn around stone flagstones with radial compass notches and closure glow.',
  thin: '',
  params: {
    sweep: 1.0,
    glow: 1.0,
    flash: 0.0,
    open: 1.0,
  },
  glsl: `
    vec4 shape(vec2 uv) {
      float op = clamp(p_open, 0.0, 1.0);
      if (op <= 0.01) return vec4(0.0);

      vec2 q = uv / max(op, 0.08);
      float quadMask = (1.0 - smoothstep(0.80, 0.96, abs(uv.x))) * (1.0 - smoothstep(0.80, 0.96, abs(uv.y)));

      float sw = clamp(p_sweep, 0.0, 1.0);
      float gl = clamp(p_glow, 0.25, 2.0);
      float fl = clamp(p_flash, 0.0, 1.5);

      float r = length(q);
      // Angle 0..1 around the circle starting from left (-pi) clockwise
      float ang = fract((atan(q.y, q.x) + 3.14159265) / 6.2831853);
      float drawn = sw >= 0.995 ? 1.0 : step(ang, sw);

      // Subtle organic chalk hand-drawn grain along the circle radius
      float chalkWobble = 0.012 * sin(ang * 43.98) + 0.008 * cos(ang * 81.68);
      float R = 0.68 + chalkWobble;

      // Primary drawn chalk ring + fine inner secondary scribe ring
      float outerRing = abs(r - R) - (0.048 + 0.018 * fl);
      float innerRing = abs(r - (R - 0.145)) - 0.024;

      // 8 carved forum stone compass notches around the ring
      float spokeA = abs(fract(ang * 8.0 + 0.5) - 0.5) / 8.0 * 6.2831853 * max(r, 0.2);
      float notch = max(spokeA - 0.030, abs(r - (R - 0.075)) - 0.082);

      // Leading chalk drawing tip spark while sweep < 1
      float tipAng = sw * 6.2831853 - 3.14159265;
      vec2 tipPos = vec2(cos(tipAng), sin(tipAng)) * R;
      float tipD = length(q - tipPos) - 0.075;
      float tipGlow = halo(length(q - tipPos), 0.19) * (1.0 - smoothstep(0.92, 1.0, sw));

      if (EDGE < 0.15) {
        // Crisp open arcane chalk ring on flagstones (no muddy solid pancake fill or Bayer dither!)
        float ringCov = fillw(outerRing, 0.35) * drawn;
        float innerCov = fillw(innerRing, 0.30) * drawn;
        float notchCov = fillw(notch, 0.30) * drawn;
        float tipCov = fillw(tipD, 0.30) * step(sw, 0.96);

        float cov = max(max(ringCov, innerCov), max(notchCov, tipCov));
        if (cov < 0.02) return vec4(0.0);

        float shapeD = min(min(outerRing, innerRing), notch);
        vec3 col = c1;
        col = mix(col, c0, clamp(ringCov + tipCov, 0.0, 1.0));
        col = mix(col, c2, clamp(notchCov * 0.92 + ringCov * fl * 0.55 + tipCov * 0.65, 0.0, 1.0));
        col = inked(col, shapeD);
        return vec4(col, cov * quadMask);
      }

      float drawnSoft = sw >= 0.995
        ? 1.0
        : (1.0 - smoothstep(sw - 0.04, sw + 0.01, ang)) * smoothstep(0.0, 0.025, ang);
      float ringCore = fillw(outerRing, 0.45) * drawnSoft;
      float ringHalo = halo(max(outerRing, 0.0), 0.18 * (0.7 + 0.3 * gl)) * drawnSoft * (0.65 + 0.45 * gl);
      float innerHalo = halo(max(innerRing, 0.0), 0.09) * drawnSoft * 0.60;
      float notchHalo = halo(max(notch, 0.0), 0.09) * drawnSoft * (0.65 + 0.5 * fl);
      float poolSoft = (1.0 - smoothstep(R - 0.25, R + 0.04, r)) * smoothstep(0.2, 0.95, sw) * 0.36;

      vec3 col = c0 * (ringCore * 1.15 + ringHalo * 0.85)
               + c1 * (poolSoft + innerHalo * 0.85)
               + c2 * (notchHalo + ringHalo * fl * 0.65 + tipGlow * 1.2);
      float a = clamp((ringCore + ringHalo * 0.78 + innerHalo * 0.52 + notchHalo * 0.65 + poolSoft + tipGlow) * op * quadMask, 0.0, 1.0);
      return vec4(col / max(a, 0.08), a);
    }
  `,
};

/**
 * Rising hemispherical silence dome lifting upward from its chalk ring base (uv.y = -0.52),
 * with curved elliptical base lip hugging the chalk circle, bent-light refraction meridian ribs,
 * curved glass specular highlight, glowing Fresnel outer rim, and apex seal.
 */
export const silenceHushDome: ShapeDef = {
  name: 'hush-silence-dome',
  about: 'Hemispherical silence dome lifting from its chalk base with curved light-bending ribs and Fresnel rim.',
  thin: '',
  params: {
    rise: 1.0,
    bands: 4.0,
    rim: 1.0,
    seal: 0.0,
    open: 1.0,
  },
  glsl: `
    vec4 shape(vec2 uv) {
      float op = clamp(p_open, 0.0, 1.0);
      float rs = clamp(p_rise, 0.0, 1.0);
      if (op <= 0.01 || rs <= 0.01) return vec4(0.0);

      // Anchor dome equator neatly at baseY = -0.46 so the curved front lip hugs the elliptical chalk ring
      vec2 base = vec2(0.0, -0.46);
      vec2 q = (uv - base) / max(op, 0.08);
      float quadMask = (1.0 - smoothstep(0.80, 0.96, abs(uv.x))) * (1.0 - smoothstep(0.80, 0.96, abs(uv.y)));

      float R = 0.76;
      float hScale = max(0.14, rs);
      // Curved perspective front equator dipping gently along the elliptical chalk ring
      float eqCurve = -0.22 * sqrt(max(0.0, 1.0 - clamp((q.x * q.x) / (R * R), 0.0, 1.0)));

      // Scale vertical dome rise from low lens (rs -> 0) to full tall hemisphere (rs = 1)
      vec2 domeP = vec2(q.x, max(0.0, q.y) / hScale);
      float rad = length(domeP);

      // Hemispherical dome signed distance bounded below by the curved chalk equator lip
      float bottomD = eqCurve - q.y;
      float domeD = max(rad - R, bottomD);
      float inside = 1.0 - smoothstep(-0.02, 0.02, domeD);

      // Fresnel rim band curving along the upper hemispherical shell + curved front base lip
      float rimW = (0.058 + 0.045 * clamp(p_rim, 0.4, 2.0));
      float upperRimD = max(abs(rad - (R - rimW * 0.45)) - rimW * 0.55, bottomD);
      float baseLipD = max(abs(q.y - eqCurve) - rimW * 0.42, abs(q.x) - R);
      float rimD = min(upperRimD, baseLipD);

      // Bent-light meridian ribs curving gracefully from the chalk ring base to the dome apex
      float nb = max(2.0, floor(p_bands + 0.5));
      float latH = sqrt(max(0.02, R * R - domeP.y * domeP.y));
      float lon = clamp(domeP.x / latH, -1.0, 1.0);
      float ribWave = abs(sin(lon * 3.14159265 * (nb * 0.5)));
      float ribMask = (1.0 - smoothstep(0.08, 0.24, ribWave)) * inside * smoothstep(eqCurve, eqCurve + 0.14, q.y);

      // Smooth curved glass refraction highlight crescent hugging the upper-left dome shoulder
      float specAng = atan(domeP.y, -domeP.x);
      float specArc = (1.0 - smoothstep(0.025, 0.085, abs(rad - R * 0.76)));
      float specSpan = smoothstep(0.38, 0.58, specAng) * (1.0 - smoothstep(1.06, 1.30, specAng));
      float specCrescent = specArc * specSpan * inside;

      // Horizontal acoustic hush-wave band bending light midway up the dome
      float bandY = R * (0.40 + 0.18 * sin(rs * 3.14159265));
      float hBandD = max(abs(domeP.y - bandY) - 0.036, rad - R);

      // Apex keystone crown glint locking at top of dome once rise approaches 1
      vec2 apex = vec2(0.0, R * hScale);
      float apexD = length(q - apex) - (0.082 + 0.048 * p_seal);
      float apexGlow = halo(length(q - apex), 0.28) * clamp(p_seal, 0.0, 1.5);

      if (EDGE < 0.15) {
        float shellCov = fillw(domeD, 0.45);
        float apexCov = fillw(apexD, 0.35) * smoothstep(0.35, 0.9, rs);
        float cov = max(shellCov, apexCov);
        if (cov < 0.02) return vec4(0.0);

        float rimCov = fillw(rimD, 0.35) * shellCov;
        float hBandCov = fillw(hBandD, 0.32) * shellCov;
        float ribCov = smoothstep(0.40, 0.62, ribMask) * shellCov;
        float specCov = smoothstep(0.35, 0.6, specCrescent) * shellCov;

        // Distinct 3-role cel-shaded architectural dome: c1 (secondary) hushed shell, c2 (accent) bent-light ribs/band/crescent, c0 (primary) Fresnel rim & apex
        vec3 col = c1;
        col = mix(col, c2, clamp(ribCov * 0.9 + hBandCov * 0.92 + specCov * 0.85, 0.0, 1.0));
        col = mix(col, c0, clamp(rimCov * 0.95 + apexCov * 0.95, 0.0, 1.0));
        col = inked(col, min(domeD, apexD));
        return vec4(col, cov * quadMask);
      }

      // Soft / neon theme: luminous hushed Fresnel glass dome bending courtyard light
      float fresnel = pow(clamp(rad / R, 0.0, 1.0), 1.8) * inside;
      float shellBody = inside * (0.28 + 0.38 * fresnel);
      float rimCore = fillw(rimD, 0.5) * 0.92;
      float rimHalo = halo(max(rimD, 0.0), 0.20) * 0.72;
      float ribLight = ribMask * (0.50 + 0.35 * fresnel);
      float hBandGlow = halo(max(hBandD, 0.0), 0.11) * inside * 0.72;

      vec3 col = c1 * shellBody
               + c0 * (rimCore + rimHalo * 0.85 + apexGlow * 0.65)
               + c2 * (ribLight * 0.95 + hBandGlow + specCrescent * 0.55 + apexGlow * 0.85);
      float a = clamp((shellBody + rimCore * 0.85 + rimHalo * 0.62 + ribLight * 0.55 + hBandGlow * 0.6 + apexGlow * 0.5) * op * quadMask, 0.0, 1.0);
      return vec4(col / max(a, 0.08), a);
    }
  `,
};
