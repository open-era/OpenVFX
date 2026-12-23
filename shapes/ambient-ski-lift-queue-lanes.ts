import type { ShapeDef } from '../core/index.ts';

/**
 * Packed snow ski-lift queue lane bed with twin groomed snow tracks, weighted stanchion
 * base-cuff footprints on both ends, and a tension snap ripple along the snow floor.
 */
export const snowLaneTrack: ShapeDef = {
  name: 'ski-snow-lane-track',
  about: 'Packed snow queue lane bed with circular stanchion snow-cuff footprints and sliding rope trough.',
  thin: '',
  params: {
    unspool: 1.0,
    snap: 0.0,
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
      if (op <= 0.005) return vec4(0.0);

      vec2 q = uv / max(op, 0.08);
      float quadMask = (1.0 - smoothstep(0.80, 0.96, abs(uv.x))) * (1.0 - smoothstep(0.80, 0.96, abs(uv.y)));

      float un = clamp(p_unspool, 0.0, 1.0);
      float sn = clamp(p_snap, 0.0, 1.0);

      // Exact alignment with anchor post (-0.62) and hauled post (-0.62 * 0.58 -> +0.62)
      float xL = -0.62;
      float xR = mix(-0.36, 0.62, un);

      // Packed snow oval lane bed stretching between the two posts
      float laneD = sdSeg(q, vec2(xL, 0.0), vec2(xR, 0.0)) - 0.34;
      // Parallel groomed snow tracks running along the lane
      float trackTop = abs(q.y - 0.16) - 0.038;
      float trackBot = abs(q.y + 0.16) - 0.038;
      float trackX = max(xL - q.x, q.x - xR);
      float tracks = max(min(trackTop, trackBot), trackX);

      // Circular snow-cuff rings packed around the anchor base and hauled base
      float cuffL = abs(length((q - vec2(xL, 0.0)) * vec2(1.0, 1.1)) - 0.21) - 0.052;
      float cuffR = abs(length((q - vec2(xR, 0.0)) * vec2(1.0, 1.1)) - 0.21) - 0.052;
      float cuffD = min(cuffL, cuffR);

      // Tension pulse bar along the snow floor when the rope snaps taut
      float centerLine = sdSeg(q, vec2(xL, 0.0), vec2(xR, 0.0)) - (0.048 + 0.062 * sn);

      if (EDGE < 0.15) {
        float bedFill = fillw(laneD, 0.7);
        float trackMask = fillw(tracks, 0.35) * bedFill;
        float cuffMask = fillw(cuffD, 0.35);
        float snapBar = fillw(centerLine, 0.35) * sn;

        float cov = max(bedFill, cuffMask);
        if (cov < 0.02) return vec4(0.0);

        vec3 col = c0;
        col = mix(col, c1, clamp(trackMask * 0.55 + cuffMask * 0.72, 0.0, 1.0));
        col = mix(col, c2, clamp(snapBar * 0.92, 0.0, 1.0));
        col = inked(col, min(laneD, cuffD));
        return vec4(col, cov * quadMask);
      }

      // Soft / neon theme: glowing frosty queue lane with bright snow cuffs & snap ripple
      float bedGlow = halo(max(laneD, 0.0), 0.32) * 0.44;
      float bedCore = fillw(laneD, 0.9) * 0.46;
      float trackGlow = halo(max(tracks, 0.0), 0.12) * 0.52;
      float cuffGlow = halo(max(cuffD, 0.0), 0.16) * 0.88;
      float snapGlow = halo(max(centerLine, 0.0), 0.20) * sn * 0.96;

      vec3 col = c0 * (bedGlow + bedCore)
               + c1 * (trackGlow + cuffGlow * 0.85)
               + c2 * (snapGlow * 1.15 + cuffGlow * 0.32);
      float a = clamp((bedGlow + bedCore + trackGlow * 0.52 + cuffGlow * 0.85 + snapGlow) * op * quadMask, 0.0, 1.0);
      return vec4(col / max(a, 0.08), a);
    }
  `,
};

/**
 * Classic brass ski-lift queue stanchion post: heavy domed weighted pedestal base,
 * bold tapered vertical shaft with metallic collar bands, round finial ball, and side rope hook.
 */
export const brassStanchion: ShapeDef = {
  name: 'ski-brass-stanchion',
  about: 'Weighted brass queue stanchion post with domed base, collar rings, finial ball and side rope hook.',
  thin: '',
  params: {
    hookSide: 1.0,
    gleam: 0.5,
    open: 1.0,
  },
  glsl: `
    float sdBox(vec2 p, vec2 b) {
      vec2 d = abs(p) - b;
      return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
    }

    vec4 shape(vec2 uv) {
      float op = clamp(p_open, 0.0, 1.0);
      if (op <= 0.005) return vec4(0.0);

      // Anchor scale cleanly around bottom pedestal
      vec2 q = (uv - vec2(0.0, -0.60)) / max(op, 0.08) + vec2(0.0, -0.60);
      float quadMask = (1.0 - smoothstep(0.82, 0.96, abs(uv.x))) * (1.0 - smoothstep(0.82, 0.96, abs(uv.y)));

      float side = p_hookSide >= 0.0 ? 1.0 : -1.0;
      float gl = clamp(p_gleam, 0.0, 1.5);

      // 1. Heavy domed pedestal base at bottom
      float footDisk = sdBox(q - vec2(0.0, -0.64), vec2(0.36, 0.082)) - 0.045;
      float domeBase = length((q - vec2(0.0, -0.54)) * vec2(0.90, 1.75)) - 0.25;
      float baseD = min(footDisk, max(domeBase, -0.66 - q.y));

      // 2. Bold vertical tapered shaft
      float taper = mix(0.125, 0.095, clamp((q.y + 0.55) / 1.05, 0.0, 1.0));
      float shaftD = sdBox(q - vec2(0.0, -0.02), vec2(taper, 0.49)) - 0.018;

      // 3. Decorative brass collar rings (lower neck + upper hook collar)
      float collarLow = sdBox(q - vec2(0.0, -0.39), vec2(0.185, 0.045)) - 0.016;
      float collarTop = sdBox(q - vec2(0.0, 0.40), vec2(0.18, 0.052)) - 0.016;
      float collarsD = min(collarLow, collarTop);

      // 4. Chunky brass finial ball on top
      float finialD = length(q - vec2(0.0, 0.59)) - 0.175;

      // 5. Side rope hook eyelet projecting from the upper collar
      vec2 hookCenter = vec2(side * 0.25, 0.40);
      float hookRing = abs(length(q - hookCenter) - 0.10) - 0.044;

      float bodyD = min(min(baseD, shaftD), min(collarsD, min(finialD, hookRing)));

      // Vertical metallic highlight strip along left-centre of post & finial
      float specShaft = exp(-pow(abs((q.x + 0.036) * 14.0), 2.0)) * step(-0.58, q.y) * step(q.y, 0.72);
      float specFinial = exp(-length(q - vec2(-0.055, 0.64)) * 12.0);
      float hookFlash = halo(length(q - hookCenter), 0.30) * gl;

      if (EDGE < 0.15) {
        float cov = fillw(bodyD, 0.42);
        if (cov < 0.02) return vec4(0.0);

        float isBase = fillw(baseD - 0.01, 0.3);
        float isCollar = fillw(min(collarsD, hookRing) - 0.01, 0.28);
        float isSpec = smoothstep(0.42, 0.68, specShaft + specFinial * 1.25);

        vec3 col = c0;
        col = mix(col, c2, isBase * 0.82);
        col = mix(col, c1, clamp(isCollar * 0.72 + isSpec * 0.88 + hookFlash * 0.5, 0.0, 1.0));
        col = inked(col, bodyD);
        return vec4(col, cov * quadMask);
      }

      // Soft / neon theme: luminous metallic post with warm aura & glowing hook eyelet
      float cov = fillw(bodyD, 0.45);
      float aura = halo(max(bodyD, 0.0), 0.24) * (0.52 + 0.26 * gl);
      float isBase = fillw(baseD, 0.4);
      float isCollar = fillw(min(collarsD, hookRing), 0.35);

      vec3 bodyCol = mix(c0, c2, isBase * 0.84);
      bodyCol = mix(bodyCol, c1, clamp(isCollar * 0.55 + specShaft * 0.72 + specFinial * 0.92, 0.0, 1.0));

      vec3 col = bodyCol * (cov + aura * 0.65) + c1 * (hookFlash * 0.95 + aura * 0.35);
      float a = clamp((cov + aura * 0.8 + hookFlash * 0.48) * op * quadMask, 0.0, 1.0);
      return vec4(col / max(a, 0.08), a);
    }
  `,
};
