import type { ShapeDef } from '../core/index.ts';

/**
 * Empty alpine chairlift chair hanging from its steel grip clamp at the top (uv = 0, 0.72),
 * swinging around the grip pivot via `rot2(p_swing)` with bold hanger mast, slatted double
 * bench backrest & seat, armrests, safety bar, and hanging footrest rail.
 */
export const chairliftSeat: ShapeDef = {
  name: 'chairlift-seat',
  about: 'Empty chairlift chair with top cable grip clamp, hanger arm, slatted seat and safety bar.',
  thin: '',
  params: {
    swing: 0.0,
    open: 1.0,
    gleam: 0.5,
  },
  glsl: `
    float sdBox(vec2 p, vec2 b) {
      vec2 d = abs(p) - b;
      return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
    }

    float sdSeg(vec2 p, vec2 a, vec2 b) {
      vec2 pa = p - a, ba = b - a;
      float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
      return length(pa - ba * h);
    }

    vec4 shape(vec2 uv) {
      float op = clamp(p_open, 0.0, 1.0);
      if (op <= 0.01) return vec4(0.0);

      vec2 pivot = vec2(0.0, 0.70);
      vec2 q = (uv - pivot) / max(op, 0.08) + pivot;
      float quadMask = (1.0 - smoothstep(0.80, 0.96, abs(uv.x))) * (1.0 - smoothstep(0.80, 0.96, abs(uv.y)));

      // Top steel cable grip clamp stays level on the haul rope at pivot
      float gripBody = sdBox(q - pivot, vec2(0.16, 0.075)) - 0.025;
      float gripPin = length(q - (pivot + vec2(0.0, -0.05))) - 0.062;
      float gripD = min(gripBody, gripPin);

      // Swing the hanger mast & chair bench around the top grip pivot
      vec2 p = rot2(p_swing) * (q - pivot) + pivot;

      // Bold vertical steel hanger mast & curved side bail entering chair back
      float mast = sdSeg(p, vec2(0.0, 0.66), vec2(0.0, 0.16)) - 0.044;
      float braceL = sdSeg(p, vec2(0.0, 0.18), vec2(-0.26, -0.04)) - 0.036;
      float braceR = sdSeg(p, vec2(0.0, 0.18), vec2(0.26, -0.04)) - 0.036;
      float frameD = min(mast, min(braceL, braceR));

      // Bold slatted double backrest & bench seat
      float slatTop = sdBox(p - vec2(0.0, -0.06), vec2(0.36, 0.068)) - 0.022;
      float slatMid = sdBox(p - vec2(0.0, -0.21), vec2(0.36, 0.065)) - 0.022;
      float benchSeat = sdBox(p - vec2(0.0, -0.37), vec2(0.39, 0.078)) - 0.026;
      float seatD = min(min(slatTop, slatMid), benchSeat);

      // Side armrests & hanging footrest rail below the bench
      float armL = sdBox(p - vec2(-0.38, -0.23), vec2(0.042, 0.17)) - 0.015;
      float armR = sdBox(p - vec2(0.38, -0.23), vec2(0.042, 0.17)) - 0.015;
      float footStem = sdSeg(p, vec2(0.0, -0.43), vec2(0.0, -0.61)) - 0.028;
      float footBar = sdSeg(p, vec2(-0.27, -0.61), vec2(0.27, -0.61)) - 0.032;
      float metalD = min(min(gripD, frameD), min(min(armL, armR), min(footStem, footBar)));

      // Overhead / lowered alpine safety bar accent rail across chair front
      float safetyBar = sdSeg(p, vec2(-0.37, -0.14), vec2(0.37, -0.14)) - 0.028;
      float snowRim = sdSeg(p, vec2(-0.35, -0.30), vec2(0.35, -0.30)) - 0.024;
      float accentD = min(safetyBar, snowRim);

      float bodyD = min(min(metalD, seatD), accentD);
      float gripGlint = halo(length(q - pivot), 0.25) * clamp(p_gleam, 0.0, 1.5);

      if (EDGE < 0.15) {
        float cov = fillw(bodyD, 0.42);
        if (cov < 0.02) return vec4(0.0);

        float isSeat = fillw(seatD - 0.006, 0.32);
        float isAccent = fillw(accentD - 0.008, 0.28);

        vec3 col = c1;
        col = mix(col, c0, isSeat);
        col = mix(col, c2, clamp(isAccent * 0.92 + gripGlint * 0.45, 0.0, 1.0));
        col = inked(col, bodyD);
        return vec4(col, cov * quadMask);
      }

      // Soft / neon theme: luminous painted chair with crisp steel frame & glowing safety bar
      float cov = fillw(bodyD, 0.45);
      float aura = halo(max(bodyD, 0.0), 0.18) * 0.56;
      float isSeat = fillw(seatD, 0.4);
      float isAccent = fillw(accentD, 0.35);

      vec3 bodyCol = mix(c1, c0, isSeat);
      bodyCol = mix(bodyCol, c2, clamp(isAccent * 0.85 + gripGlint * 0.65, 0.0, 1.0));

      vec3 col = bodyCol * (cov + aura * 0.68) + c2 * (gripGlint * 0.85 + aura * 0.25);
      float a = clamp((cov + aura * 0.76 + gripGlint * 0.35) * op * quadMask, 0.0, 1.0);
      return vec4(col / max(a, 0.08), a);
    }
  `,
};

/**
 * Cast snow shadow of an empty chairlift chair projected flat onto the snow slope beneath,
 * stretching slightly with swing angle and carrying a crisp frosted snow-piste rim.
 */
export const snowChairShadow: ShapeDef = {
  name: 'chairlift-snow-shadow',
  about: 'Cast shadow of a swinging chairlift chair sliding across the snow slope beneath.',
  thin: '',
  params: {
    stretch: 1.0,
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

      float st = clamp(p_stretch, 0.65, 1.6);
      vec2 q = uv / max(op, 0.08);
      q.x /= st;
      float quadMask = (1.0 - smoothstep(0.78, 0.96, abs(uv.x))) * (1.0 - smoothstep(0.78, 0.96, abs(uv.y)));

      // Bold elongated chair-bench shadow + stem shadow projected across the snow
      float seatSh = sdBox(q - vec2(0.0, -0.06), vec2(0.46, 0.19)) - 0.085;
      float backSh = sdBox(q - vec2(0.0, 0.18), vec2(0.40, 0.095)) - 0.055;
      float stemSh = sdBox(q - vec2(0.0, 0.37), vec2(0.075, 0.17)) - 0.032;
      float shD = min(min(seatSh, backSh), stemSh);
      float rimD = abs(shD - 0.06) - 0.048;

      if (EDGE < 0.15) {
        float fill = fillw(shD, 0.55);
        float rim = fillw(rimD, 0.45) * (1.0 - fill);
        float cov = max(fill, rim * 0.9);
        if (cov < 0.02) return vec4(0.0);

        vec3 col = mix(c0, c1, rim);
        col = inked(col, shD);
        return vec4(col, cov * quadMask);
      }

      float core = fillw(shD, 0.85) * 0.82;
      float softGlow = halo(max(shD, 0.0), 0.28) * 0.62;
      float rimGlow = halo(max(rimD, 0.0), 0.16) * 0.55;

      vec3 col = c0 * (core + softGlow) + c1 * rimGlow;
      float a = clamp((core + softGlow * 0.82 + rimGlow * 0.48) * op * quadMask, 0.0, 1.0);
      return vec4(col / max(a, 0.08), a);
    }
  `,
};

/**
 * Groomed alpine snow piste bed beneath the chairlift line with parallel ski-groomer
 * corduroy stripes and soft sunlit snowbanks along both edges.
 */
export const snowPisteBed: ShapeDef = {
  name: 'chairlift-snow-piste',
  about: 'Groomed alpine snow piste bed beneath the chairlift with parallel ski tracks.',
  thin: '',
  params: {
    phase: 0.0,
    open: 1.0,
  },
  glsl: `
    float sdSeg(vec2 p, vec2 a, vec2 b) {
      vec2 pa = p - a, ba = b - a;
      float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
      return length(pa - ba * h);
    }

    vec4 shape(vec2 uv) {
      float op = clamp(p_open, 0.0, 1.0);
      if (op <= 0.01) return vec4(0.0);

      vec2 q = uv / max(op, 0.08);
      float quadMask = (1.0 - smoothstep(0.78, 0.96, abs(uv.x))) * (1.0 - smoothstep(0.78, 0.96, abs(uv.y)));

      float bedD = sdSeg(q, vec2(-0.62, 0.0), vec2(0.62, 0.0)) - 0.26;
      float tr1 = abs(q.y - 0.11) - 0.028;
      float tr2 = abs(q.y + 0.11) - 0.028;
      float tracks = max(min(tr1, tr2), abs(q.x) - 0.66);

      // Gentle snow-crystal shimmer wave synced seamlessly to loop phase
      float wave = 0.5 + 0.5 * sin(q.x * 6.2831853 - p_phase * 6.2831853);

      if (EDGE < 0.15) {
        float bed = fillw(bedD, 0.65);
        if (bed < 0.02) return vec4(0.0);
        float tr = fillw(tracks, 0.35) * bed;
        vec3 col = mix(c0, c1, tr * 0.72);
        col = inked(col, bedD);
        return vec4(col, bed * quadMask);
      }

      float bedCore = fillw(bedD, 0.9) * 0.34;
      float bedGlow = halo(max(bedD, 0.0), 0.28) * 0.32;
      float trGlow = halo(max(tracks, 0.0), 0.12) * (0.48 + 0.24 * wave);

      vec3 col = c0 * (bedCore + bedGlow) + c1 * trGlow;
      float a = clamp((bedCore + bedGlow + trGlow * 0.58) * op * quadMask, 0.0, 1.0);
      return vec4(col / max(a, 0.08), a);
    }
  `,
};
