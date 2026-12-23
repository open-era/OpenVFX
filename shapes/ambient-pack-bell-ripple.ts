// Shapes for ambient.pack-bell-ripple: a curved caravan leather girth strap with brass rivets and dancing glow,
// a row of crisp hanging brass bells shivering in step rhythm, and curved acoustic chime ripples below the strap.
import { defineShape } from '../core/define.ts';

/** Curved sagging leather girth strap with stitched edges, brass studs and a dancing step-synced light ripple. */
export const leatherGirthStrap = defineShape({
  name: 'leather-girth-strap',
  about: 'A curved caravan leather girth strap: c1 stitched leather band, c0 brass rivets and c2 dancing light ripple sweeping along the strap.',
  params: {
    /** Whole step-shiver cycles per loop period. */
    cycles: 2.0,
    /** Strength and width of the dancing glow running along the strap. */
    glowAmt: 1.0,
    /** Vertical step-bounce amplitude (0 for calm reduced motion). */
    motion: 1.0,
    /** Soft glow strength in soft-edged themes. */
    bloom: 0.45,
  },
  thin: '',
  glsl: `float strapCurveY(float x, float bounce) {
  return 0.2 + 0.34 * x * x + bounce;
}
vec4 shape(vec2 uv) {
  float cyc = max(1.0, floor(p_cycles + 0.5));
  float phase = 6.2831853 * cyc * U;
  float bounce = p_motion * 0.032 * sin(phase);

  // Clamp along strap span (-0.78..+0.78) so ends stay safely inside the quad.
  float sx = clamp(uv.x, -0.78, 0.78);
  float sy = strapCurveY(sx, bounce);
  float slope = 0.68 * sx;
  float dy = (uv.y - sy) / sqrt(1.0 + slope * slope);
  float dxEnd = max(abs(uv.x) - 0.78, 0.0);
  float dCenter = length(vec2(dxEnd, dy));

  float halfThick = 0.088 + 0.024 * smoothstep(0.58, 0.78, abs(uv.x));
  float dStrap = dCenter - halfThick;

  // Decorative brass studs spaced evenly along the curved leather strap.
  float studSpacing = 0.24;
  float studX = clamp(floor(uv.x / studSpacing + 0.5) * studSpacing, -0.72, 0.72);
  float dStud = length(uv - vec2(studX, strapCurveY(studX, bounce))) - 0.036;

  // Stitched trim grooves along top & bottom edges of the leather strap.
  float stitch = (1.0 - smoothstep(0.0, 0.018, abs(abs(dy) - halfThick * 0.62)));
  // Dancing light wave travelling smoothly along the strap in exact periodic lockstep with cycles.
  float wavePos = 0.5 + 0.5 * sin(uv.x * 5.2 - phase);
  float waveSharp = pow(wavePos, 2.4) * clamp(p_glowAmt, 0.25, 2.0);
  float crossShade = 1.0 - 0.38 * pow(abs(clamp(dy / max(halfThick, 0.01), -1.0, 1.0)), 2.0);

  // Deep c1 leather base -> c0 brass studs & stitched trim -> c2 dancing strap light ripple.
  vec3 col = c1 * (0.76 + 0.3 * crossShade);
  col = mix(col, c0, clamp(stitch * 0.5 + fillw(dStud, 0.14) * 0.95, 0.0, 1.0));
  col = mix(col, c2, clamp(waveSharp * 0.58, 0.0, 0.88));

  float bodyA = fill(dStrap);
  float quadFade = 1.0 - smoothstep(0.84, 0.97, length(uv));
  // Tight, restrained halo so neon preserves crisp separation between the leather strap and the hanging bells.
  float glowA = EDGE * 0.3 * p_bloom * clamp(p_glowAmt, 0.3, 1.9) * (0.35 + 0.65 * wavePos) * halo(max(dStrap, 0.0), 0.085) * quadFade;
  float a = max(bodyA, glowA);
  vec3 outCol = mix(c2, inked(col, dStrap), clamp(bodyA / max(a, 0.001), 0.0, 1.0));
  return vec4(outCol, a);
}`,
});

/** Row of 3..7 sculpted hanging caravan bells shivering rhythmically beneath the curved girth strap. */
export const hangingBellRow = defineShape({
  name: 'hanging-bell-row',
  about: 'A row of small hanging brass bells beneath a curved strap: c0 bright bell domes, c1 shadowed loops and rim accents, c2 bright shiver glints.',
  params: {
    /** Number of hanging bells (3..7). */
    count: 5.0,
    /** Whole step-shiver cycles per loop period. */
    cycles: 2.0,
    /** Swing/shiver amplitude of each bell. */
    swing: 1.0,
    /** 1 for shivering motion, 0 for calm reduced-motion hold. */
    motion: 1.0,
    /** Soft glow strength in soft-edged themes. */
    bloom: 0.58,
  },
  thin: '',
  glsl: `float strapCurveY2(float x, float bounce) {
  return 0.2 + 0.34 * x * x + bounce;
}
vec4 shape(vec2 uv) {
  float cnt = clamp(floor(p_count + 0.5), 3.0, 7.0);
  float cyc = max(1.0, floor(p_cycles + 0.5));
  float basePhase = 6.2831853 * cyc * U;
  float bounce = p_motion * 0.032 * sin(basePhase);
  float bellScale = clamp(1.22 - 0.068 * cnt, 0.74, 1.06);

  float dMin = 10.0;
  vec3 bestCol = c0;
  float bestShimmer = 0.0;

  // Fixed 7-step loop (WGSL-portable, no break, <= 8 steps).
  for (int i = 0; i < 7; i++) {
    float fi = float(i);
    if (fi < cnt) {
      float frac = (fi / max(cnt - 1.0, 1.0)) * 2.0 - 1.0;
      float bx = frac * 0.65;
      // Clear breathing space beneath the strap so each bell silhouette pops sharply in neon, toon and pixel.
      float by = strapCurveY2(bx, bounce) - 0.105;

      // Travelling rhythmic shiver wave rippling down the row of bells on every step.
      float bPhase = basePhase - fi * 0.78;
      float shiver = sin(bPhase) * (0.72 + 0.28 * cos(bPhase * 2.0));
      float tilt = p_motion * 0.36 * clamp(p_swing, 0.3, 1.9) * shiver;
      float glintPeak = 0.35 + 0.65 * abs(sin(bPhase));

      vec2 loc = rot2(-tilt) * (uv - vec2(bx, by)) / bellScale;

      // Hanging brass loop ring at loc (0, 0).
      float dLoop = abs(length(loc - vec2(0.0, -0.02)) - 0.045) - 0.018;

      // Flared bell body extending downward from y = -0.06 to y = -0.31.
      float yBell = clamp(-loc.y - 0.06, 0.0, 0.25) / 0.25;
      float bellR = 0.068 + 0.078 * pow(yBell, 1.45);
      float dDome = max(abs(loc.x) - bellR, max(loc.y + 0.06, -0.31 - loc.y)) - 0.015;
      // Flared bottom lip rim + swinging clapper bead below mouth.
      float dLip = length(vec2(max(abs(loc.x) - 0.146, 0.0), loc.y + 0.31)) - 0.026;
      float clapX = p_motion * 0.048 * clamp(p_swing, 0.3, 1.9) * sin(bPhase - 0.45);
      float dClapper = length(loc - vec2(clapX, -0.355)) - 0.038;

      float dBell = min(min(dLoop, min(dDome, dLip)), dClapper) * bellScale;
      if (dBell < dMin) {
        dMin = dBell;
        // Bright c0 bell dome contrasting sharply against the c1 leather strap, with luminous c2 shiver glints!
        float spec = exp(-pow(abs((loc.x + 0.038) * 14.0), 2.0));
        float sideShade = 1.0 - 0.35 * pow(abs(clamp(loc.x / max(bellR, 0.02), -1.0, 1.0)), 2.0);
        float lipMask = 1.0 - smoothstep(-0.01, 0.01, dLip - dDome);
        float clapMask = 1.0 - smoothstep(-0.01, 0.01, dClapper - min(dDome, dLip));
        float loopMask = 1.0 - smoothstep(-0.01, 0.01, dLoop - dDome);

        vec3 col = mix(c1 * 0.85, c0 * (0.78 + 0.28 * sideShade), 0.78);
        col = mix(col, c2, clamp(spec * 0.78 * glintPeak + lipMask * 0.6 * glintPeak, 0.0, 0.96));
        col = mix(col, c1 * 0.8, clamp(loopMask * 0.8, 0.0, 1.0));
        col = mix(col, c2, clamp(clapMask * 0.92, 0.0, 1.0));
        bestCol = col;
        bestShimmer = glintPeak;
      }
    }
  }

  float bodyA = fill(dMin);
  float quadFade = 1.0 - smoothstep(0.84, 0.97, length(uv));
  float glowA = EDGE * 0.44 * p_bloom * bestShimmer * halo(max(dMin, 0.0), 0.068) * quadFade;
  float a = max(bodyA, glowA);
  float inkD = dMin * 1.35;
  vec3 outCol = mix(c0, inked(bestCol, inkD), clamp(bodyA / max(a, 0.001), 0.0, 1.0));
  return vec4(outCol, a);
}`,
});

/** Rhythmic curved acoustic bell-chime ripple arcs expanding downward below the shivering bell row. */
export const bellChimeRipples = defineShape({
  name: 'bell-chime-ripples',
  about: 'Expanding curved acoustic bell-chime ripple arcs pulsing downward in step rhythm: c0 lead chime arc, c1 inner harmonic and c2 outer echo.',
  params: {
    /** Whole step-shiver cycles per loop period. */
    cycles: 2.0,
    /** Reach scale of the expanding ripple arcs. */
    reach: 1.0,
    /** Strength of the chime arc thickness. */
    strength: 1.0,
    /** Soft glow strength in soft-edged themes. */
    bloom: 0.62,
  },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float cyc = max(1.0, floor(p_cycles + 0.5));
  float t1 = fract(cyc * U);
  float t2 = fract(cyc * U + 0.5);

  vec2 q = uv - vec2(0.0, 0.06);
  float r = length(q);
  float ang = atan(q.y, q.x) + 1.5707963;
  ang = atan(sin(ang), cos(ang));

  float maxR = clamp(0.7 * p_reach, 0.36, 0.8);
  float halfA = 1.26;
  float dCone = (abs(ang) - halfA) * max(r, 0.2);
  float dQuad = length(uv) - 0.84;

  float r1 = 0.2 + (maxR - 0.2) * (1.0 - pow(1.0 - t1, 2.2));
  float w1 = 0.066 * clamp(p_strength, 0.4, 1.6) * sin(t1 * 3.1415926);
  float d1 = max(max(abs(r - r1) - w1 * 0.5, dCone), dQuad);
  float a1 = smoothstep(0.003, 0.01, w1) * max(fill(d1), EDGE * 0.5 * p_bloom * halo(max(d1, 0.0), w1 * 1.4 + 0.02));

  float r2 = 0.2 + (maxR - 0.2) * (1.0 - pow(1.0 - t2, 2.2));
  float w2 = 0.052 * clamp(p_strength, 0.4, 1.6) * sin(t2 * 3.1415926);
  float d2 = max(max(abs(r - r2) - w2 * 0.5, (abs(ang) - halfA * 0.86) * max(r, 0.2)), dQuad);
  float a2 = smoothstep(0.003, 0.01, w2) * max(fill(d2), EDGE * 0.44 * p_bloom * halo(max(d2, 0.0), w2 * 1.4 + 0.02));

  float quadFade = 1.0 - smoothstep(0.84, 0.97, length(uv));
  float a = max(a1, a2) * quadFade;
  float which = step(a1, a2);
  vec3 col = mix(mix(c0, c1, smoothstep(0.0, halfA, abs(ang)) * 0.55), mix(c1, c2, 0.55), which);
  float dMin = min(d1, d2);
  float wMin = max(max(w1, w2), 0.004);
  float inkD = dMin * max(1.6, 0.24 / wMin);
  return vec4(inked(col, inkD), a);
}`,
});
