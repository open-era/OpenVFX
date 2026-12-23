// Custom WGSL-portable fragment shapes for earth.salt-bar-stack:
//   - saltSandRamp: sun-rippled desert sand flat with a bold sloped wooden caravan loading ramp and trestle.
//   - saltBarCourse: 3..7 chunky pale chiseled rectangular salt bars sliding down the ramp one at a time,
//     landing on the sand in a flat base row, rocking briefly with damped wobble, and lying still against each neighbour.
//   - saltCourseGlint: crisp desert sun-glint star and horizontal bevel highlight sweeping the settled row.
//
// All colours derive solely from c0, c1, c2 and inked(). Fixed <= 7 step loop; zero break/continue; 100% WGSL-portable.
import { defineShape } from '../core/define.ts';

const SALT_HELPERS = `
float saltBox(vec2 p, vec2 b, float r) {
  vec2 d = abs(p) - b + vec2(r);
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}
vec4 saltOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
`;

/** Sun-rippled desert sand flat with a chunky sloped wooden loading ramp and timber trestle. */
export const saltSandRamp = defineShape({
  name: 'salt-sand-ramp',
  about:
    'A desert sand flat with a chunky sloped wooden caravan loading ramp, cross-cleats and timber trestle: ' +
    'c0 weathered timber ramp and sand shadow, c1 sun-rippled sand bed and timber cleats, c2 sunlit wood groove highlight.',
  params: {
    /** Steepness and height of the wooden loading ramp (0.5..1.6). */
    slope: 1,
    /** 1 for flat/solid themes, 0 for soft themes. */
    solid: 0,
  },
  thin: '',
  glsl: `${SALT_HELPERS}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float sl = clamp(p_slope, 0.45, 1.65);
  vec2 p = uv * 1.22;

  // 1. Broad desert sand flat across the bottom (y ~ -0.74..-0.32)
  float waveY = 0.022 * sin(p.x * 6.5 + 0.8);
  float dSand = saltBox(p - vec2(0.0, -0.53 + waveY * 0.4), vec2(0.90, 0.21), 0.08);

  // 2. Bold wooden loading ramp descending from upper-left onto the left end of the sand flat
  vec2 rampTop = vec2(-0.86, -0.32 + 0.56 * sl);
  vec2 rampBot = vec2(-0.22, -0.34);
  vec2 rampVec = rampBot - rampTop;
  float rampLen = max(length(rampVec), 0.1);
  vec2 rampDir = rampVec / rampLen;
  vec2 rampNorm = vec2(-rampDir.y, rampDir.x);

  float rampHalfT = 0.092;
  vec2 rp = p - 0.5 * (rampTop + rampBot);
  vec2 rampLocal = vec2(dot(rp, rampDir), dot(rp, rampNorm));
  float dRamp = saltBox(rampLocal, vec2(rampLen * 0.5, rampHalfT), 0.028);

  // Sturdy wooden trestle post holding up the high end of the ramp
  float postTopY = rampTop.y - 0.03;
  float postBotY = -0.36;
  float postMidY = 0.5 * (postTopY + postBotY);
  float postHalfH = max(0.05, 0.5 * (postTopY - postBotY));
  float dPost = saltBox(p - vec2(-0.74, postMidY), vec2(0.072, postHalfH), 0.022);
  // Secondary mid-strut for authentic timber ramp silhouette
  float midTopY = mix(rampTop.y, rampBot.y, 0.42) - 0.04;
  float midHalfH = max(0.04, 0.5 * (midTopY - postBotY));
  float dPost2 = saltBox(p - vec2(-0.56, 0.5 * (midTopY + postBotY)), vec2(0.052, midHalfH), 0.018);

  float dAll = min(min(dSand, dRamp), min(dPost, dPost2)) / 1.22;

  // Timber trestle posts behind ramp & sand
  float postMask = fillw(min(dPost, dPost2) / 1.22, 0.25);
  vec3 postCol = mix(c0 * 0.68, c0 * 0.85, smoothstep(-0.36, postTopY, p.y));
  vec4 col = vec4(postCol, postMask * mix(0.96, 1.0, S));

  // Sun-rippled desert sand flat (bold c1 sand bed with warm c0 dune ripples & lower shade)
  float sandMask = fill(dSand / 1.22);
  float ripple = (1.0 - smoothstep(0.16, 0.32, abs(fract((p.x * 2.5 + p.y * 4.2) * 1.3) - 0.5)));
  float sandTop = smoothstep(-0.46, -0.32, p.y);
  float sandBot = (1.0 - smoothstep(-0.74, -0.54, p.y));
  vec3 sandCol = mix(c1, c0, 0.28 * ripple + 0.44 * sandBot);
  sandCol = mix(sandCol, c2, 0.26 * sandTop * (1.0 - S * 0.45));
  col = saltOver(vec4(sandCol, sandMask * mix(0.96, 1.0, S)), col);

  // Weathered wooden loading ramp plank with timber cleats & sunlit slide surface
  float rampMask = fill(dRamp / 1.22);
  float plankTop = smoothstep(-0.02, rampHalfT, rampLocal.y);
  float cleatCell = abs(fract((rampLocal.x + rampLen * 0.5) * 6.0) - 0.5);
  float cleat = (1.0 - smoothstep(0.12, 0.24, cleatCell)) * step(abs(rampLocal.y), rampHalfT * 0.85) * rampMask;
  vec3 rampCol = mix(c0 * 0.78, c0, 0.50 + 0.50 * plankTop);
  rampCol = mix(rampCol, c1, cleat * 0.56);
  rampCol = mix(rampCol, c2, smoothstep(rampHalfT * 0.45, rampHalfT, rampLocal.y) * 0.50 * (1.0 - S * 0.42));
  col = saltOver(vec4(rampCol, rampMask * mix(0.98, 1.0, S)), col);

  // Soft desert sunlight rim halo in soft themes
  float outerHalo = (1.0 - S) * EDGE * 0.26 * halo(max(dAll, 0.0), 0.12);
  if (col.a < 0.01 && outerHalo > 0.005) {
    col = vec4(c1, outerHalo);
  } else {
    col.a = max(col.a, outerHalo);
  }

  return vec4(inked(col.rgb, dAll), col.a);
}`,
});

/** 3..7 chunky pale chiseled rectangular salt bars sliding down the ramp, rocking gently, and settling into a base row. */
export const saltBarCourse = defineShape({
  name: 'salt-bar-course',
  about:
    'Pale rectangular salt bars sliding one by one down the wooden ramp onto the sand, rocking gently and lying flush: ' +
    'c0 pale crystalline salt face, c1 sunlit top bevel and salt flecks, c2 chiseled side shade and contact shadow.',
  params: {
    /** Number of salt bars in the base course (3..7). */
    bars: 5,
    /** Ramp steepness matched to saltSandRamp (0.5..1.6). */
    slope: 1,
    /** Thickness multiplier of each rectangular bar (0.65..1.45). */
    thick: 1,
    /** Rocking wobble amplitude when landing (0..1.8). */
    rock: 1,
    /** Overall animation progress 0..1 across the slide & settle window. */
    progress: 0.65,
    /** Exit scale 0..1 (shrinks cleanly to 0 at end). */
    weight: 1,
    /** 1 for flat/solid themes, 0 for soft themes. */
    solid: 0,
  },
  thin: '',
  glsl: `${SALT_HELPERS}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float wt = clamp(p_weight, 0.0, 1.5);
  if (wt < mix(0.025, 0.24, S)) return vec4(0.0);

  float nBars = clamp(floor(p_bars + 0.5), 3.0, 7.0);
  float sl = clamp(p_slope, 0.45, 1.65);
  float th = clamp(p_thick, 0.55, 1.55);
  float rockAmt = clamp(p_rock, 0.0, 2.0);
  float prog = clamp(p_progress, 0.0, 1.0);
  vec2 p = uv * 1.22;

  // Match ramp geometry from saltSandRamp
  vec2 rampTop = vec2(-0.86, -0.32 + 0.56 * sl);
  vec2 rampBot = vec2(-0.22, -0.34);
  vec2 rampVec = rampBot - rampTop;
  float rampAngle = atan(rampVec.y, rampVec.x);

  // Chunky rectangular salt bar dimensions filling the flat sand base row (-0.18..+0.86)
  float rowSpan = 1.04;
  float barHalfW = min(0.135, (rowSpan / nBars) * 0.475) * (0.55 + 0.45 * wt);
  float barHalfH = (0.115 * th) * wt;
  float sandTopY = -0.32;

  vec4 col = vec4(0.0);
  float bestD = 10.0;
  float bestW = barHalfH;

  // Fixed 7-step loop (<= 8, WGSL-portable, zero break/continue)
  for (int i = 0; i < 7; i++) {
    float fi = float(i);
    float liveBar = step(fi, nBars - 0.5);

    // Staggered arrival: bar 0 slides first to far-right slot; bar n-1 lands closest to the ramp
    float startAt = fi * (0.48 / max(nBars, 1.0));
    float localT = clamp((prog - startAt) / 0.34, 0.0, 1.0) * liveBar;
    float isVisible = step(0.01, localT) * liveBar;

    // Target flat resting x-coordinate in the base course (right to left so each new bar abuts its neighbour)
    float slotFrac = (nBars - 1.0 - fi + 0.5) / nBars;
    float destX = -0.18 + slotFrac * rowSpan;

    // Split motion: 0..0.46 slides down wooden ramp, 0.46..0.74 glides across sand to neighbour, 0.74..1.0 rocks & settles
    float slideU = clamp(localT / 0.46, 0.0, 1.0);
    float glideU = clamp((localT - 0.46) / 0.28, 0.0, 1.0);
    float rockU = clamp((localT - 0.74) / 0.26, 0.0, 1.0);

    float glideEased = 1.0 - pow(1.0 - glideU, 2.2);

    vec2 rampPos = mix(rampTop, rampBot, slideU) + vec2(0.0, barHalfH + 0.085);
    vec2 sandPos = vec2(mix(rampBot.x + barHalfW * 0.5, destX, glideEased), sandTopY + barHalfH);
    vec2 barPos = mix(rampPos, sandPos, step(0.46, localT));

    // Brief damped rock when landing against its neighbour
    float rockWave = sin(rockU * 9.424778) * exp(-rockU * 4.0) * (1.0 - smoothstep(0.85, 1.0, rockU));
    float tilt = localT < 0.46
      ? rampAngle
      : (localT < 0.74 ? mix(rampAngle * 0.48, 0.0, glideEased) : 0.16 * rockAmt * rockWave);
    barPos.y += abs(tilt) * barHalfW * 0.42 * step(0.74, localT);

    // Evaluate rotated rectangular salt bar SDF
    vec2 bp = rot2(-tilt) * (p - barPos);
    float popIn = clamp(localT / 0.09, 0.0, 1.0);
    vec2 bSize = vec2(barHalfW * popIn, barHalfH * popIn);
    float dBar = saltBox(bp, bSize, min(0.024, barHalfH * 0.28)) / 1.22;
    float mBar = fillw(dBar, 0.26) * isVisible;

    if (mBar > 0.002) {
      if (dBar < bestD) {
        bestD = dBar;
        bestW = min(barHalfW, barHalfH);
      }
      // Chiseled crystalline salt face shading: luminous c0 face, bright c1 top bevel, c2 lower edge & crystal vein
      float topBevel = smoothstep(barHalfH * 0.15, barHalfH * 0.85, bp.y);
      float botShade = smoothstep(-barHalfH * 0.2, -barHalfH * 0.9, bp.y);
      float sideShade = smoothstep(barHalfW * 0.35, barHalfW * 0.95, bp.x);
      float strata = (1.0 - smoothstep(0.14, 0.28, abs(fract((bp.y + fi * 0.13) * 14.0) - 0.5))) * 0.18;

      vec3 barCol = mix(c0, c2, clamp(botShade * 0.38 + sideShade * 0.30 + strata, 0.0, 0.65));
      barCol = mix(barCol, c1, clamp(topBevel * (0.56 - 0.24 * S), 0.0, 0.72));
      // Crisp chiseled inner bevel facet
      float dInner = abs(saltBox(bp, bSize * 0.72, 0.012)) / 1.22;
      float innerLine = fillw(dInner - max(0.008, 0.65 * PIXEL), 0.2) * (1.0 - S * 0.42);
      barCol = mix(barCol, c1, innerLine * 0.36);

      col = saltOver(vec4(barCol, mBar * mix(0.96, 1.0, S)), col);
    }

    // Subtle soft-theme crystalline glow around each bar
    float barHalo = (1.0 - S) * EDGE * 0.28 * halo(max(dBar, 0.0), 0.08) * isVisible;
    if (barHalo > 0.005) {
      col = saltOver(vec4(c0, barHalo), col);
    }
  }

  if (col.a < 0.002) return vec4(0.0);
  float inkD = bestD * max(1.0, 0.075 / max(bestW, 1e-4));
  return vec4(inked(col.rgb, inkD), col.a);
}`,
});

/** Crisp desert sun-glint star & horizontal crystal highlight sweeping across the settled salt bar row. */
export const saltCourseGlint = defineShape({
  name: 'salt-course-glint',
  about:
    'A desert sun-glint star and horizontal bevel gleam sweeping across the finished salt bar course: ' +
    'c0 crystal gleam band, c1 bright star core, c2 outer sunlit flare tips.',
  params: {
    /** Horizontal sweep progress 0..1 across the settled row. */
    sweep: 0.5,
    /** Strength/size scale 0..1.8 (shrinks cleanly to 0 at exit). */
    weight: 1,
    /** 1 for flat/solid themes, 0 for soft themes. */
    solid: 0,
  },
  thin: '',
  glsl: `${SALT_HELPERS}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float wt = clamp(p_weight, 0.0, 2.0);
  if (wt < mix(0.025, 0.14, S)) return vec4(0.0);

  float sw = clamp(p_sweep, 0.0, 1.0);
  vec2 p = uv * 1.20;

  // Travelling 4-point desert crystal glint star gliding across the top edge of the salt bar row
  float gx = mix(-0.72, 0.78, sw);
  vec2 gp = p - vec2(gx, 0.0);
  float armLen = (0.32 + 0.16 * sin(sw * 3.14159)) * min(wt, 1.5);
  float armW = max(0.042 * min(wt, 1.3), 0.90 * PIXEL);
  float dStarH = saltBox(gp, vec2(armLen, armW), armW * 0.5);
  float dStarV = saltBox(gp, vec2(armW, armLen * 0.92), armW * 0.5);
  float dStar = min(dStarH, dStarV) / 1.20;

  // Crisp luminous bevel shimmer running along the top face of the course
  float barW = max(0.036 * min(wt, 1.2), 0.85 * PIXEL);
  float dBar = saltBox(p - vec2(0.04, 0.0), vec2(0.76 * sin(sw * 3.14159), barW), barW * 0.5) / 1.20;

  float starMask = fillw(dStar, 0.25);
  float barMask = fillw(dBar, 0.28) * mix(0.58, 0.92, S);
  float softGlow = (1.0 - S) * EDGE * 0.52 * halo(max(dStar, 0.0), 0.15) * min(wt, 1.3);

  float a = max(max(starMask, barMask), softGlow);
  if (a < 0.002) return vec4(0.0);

  vec3 starCol = mix(c0, mix(c1, c2, S * 0.65), (1.0 - smoothstep(0.0, 0.24, length(gp))));
  vec3 rgb = mix(c2, starCol, clamp(starMask / max(a, 1e-4), 0.0, 1.0));
  float inkD = min(dStar, dBar) * max(1.0, 0.11 / max(min(armW, barW), 1e-4));
  return vec4(inked(rgb, inkD), a);
}`,
});
