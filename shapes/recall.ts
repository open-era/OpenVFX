// Shapes for teleport.recall: a self-tracing floor recall circle, a ring of arcane rune glyphs that ignite one by one,
// an overhead gathering beacon crown, and an ascending departure column of light.
import { defineShape } from '../core/define.ts';

const RUNE_HELPERS = `
float sdSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}
`;

/**
 * Floor recall circle that traces itself clockwise from the top: outer ring, inner contraction guide ring,
 * cardinal anchor ticks, and a bright leading tip while tracing.
 */
export const recallCircle = defineShape({
  name: 'recall-circle',
  about: 'Self-tracing floor recall circle with inner contraction ring, cardinal ticks, and a bright tracing tip.',
  params: {
    radius: 0.78,
    inner: 0.56,
    width: 0.06,
    trace: 1,
    bloom: 1,
    pool: 0.16,
    pulse: 0,
    ticks: 4,
  },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float cw = fract(0.25 - atan(uv.y, uv.x) / 6.2831853);
  float tr = clamp(p_trace, 0.0, 1.0);
  float full = step(0.998, tr);
  float endA = 1.5707963 - tr * 6.2831853;

  // Exact circular-arc distance with rounded caps while tracing, seamless full ring at trace = 1.
  vec2 cap0 = vec2(0.0, p_radius);
  vec2 cap1 = vec2(cos(endA), sin(endA)) * p_radius;
  float arcRaw = mix(min(length(uv - cap0), length(uv - cap1)), abs(r - p_radius), max(full, step(cw, tr)));
  float wOut = max(p_width, 1.2 * PIXEL);
  float dOut = arcRaw - wOut * 0.5;

  // Inner concentric contraction ring, tracing slightly behind the outer ring.
  float trIn = clamp((tr - 0.08) / 0.92, 0.0, 1.0);
  float fullIn = step(0.998, trIn);
  float endInA = 1.5707963 - trIn * 6.2831853;
  vec2 icap0 = vec2(0.0, p_inner);
  vec2 icap1 = vec2(cos(endInA), sin(endInA)) * p_inner;
  float innerRaw = mix(min(length(uv - icap0), length(uv - icap1)), abs(r - p_inner), max(fullIn, step(cw, trIn)));
  float wIn = max(p_width * 0.74, 1.15 * PIXEL);
  float dIn = mix(1.0, innerRaw - wIn * 0.5, step(0.01, trIn));

  // Cardinal waypoint ticks bridging inner and outer rings.
  float nT = max(2.0, floor(p_ticks + 0.5));
  float tIdx = floor(cw * nT + 0.5);
  float tCw = fract(tIdx / nT);
  float tAng = 1.5707963 - tCw * 6.2831853;
  vec2 tDir = vec2(cos(tAng), sin(tAng));
  vec2 tPerp = vec2(-tDir.y, tDir.x);
  float along = dot(uv, tDir);
  float across = abs(dot(uv, tPerp));
  float tickSpan = max(0.0, max(p_inner - along, along - p_radius));
  float dTickRaw = length(vec2(across, tickSpan)) - max(p_width * 0.44, 0.95 * PIXEL);
  float tickOn = max(full, step(tCw, tr));
  float dTick = mix(1.0, dTickRaw, tickOn);

  // Leading hot spark tip while tracing.
  float tipOn = (1.0 - full) * step(0.02, tr);
  float dTip = length(uv - cap1) - wOut * 1.15;

  float covOut = fillw(dOut, 0.25);
  float covIn = fillw(dIn, 0.25);
  float covTick = fillw(dTick, 0.25);
  float covTip = fillw(dTip, 0.25) * tipOn;

  // Soft-theme travelling pulse, pool, and glow halo; flat themes stay crisp and solid.
  float wave = 0.5 + 0.5 * cos((cw - p_pulse) * 6.2831853);
  float glowOut = EDGE * p_bloom * 0.52 * halo(max(dOut, 0.0), wOut * 2.2 + 0.045) * (1.0 - smoothstep(0.92, 1.0, r));
  float glowIn = EDGE * p_bloom * 0.32 * halo(max(dIn, 0.0), wIn * 1.8 + 0.035) * (1.0 - smoothstep(0.92, 1.0, r));
  float glowTip = EDGE * p_bloom * 0.85 * halo(max(dTip, 0.0), 0.14) * tipOn;
  float poolFill = p_pool * EDGE * fill(r - p_radius) * (0.25 + 0.75 * smoothstep(0.0, p_radius, r)) * smoothstep(0.15, 0.9, tr);

  float solidCov = max(max(covOut, covIn), max(covTick, covTip));
  float cover = max(solidCov, max(max(glowOut, glowIn), max(glowTip, poolFill)));

  // Ink scaling keeps thin bands from turning all-ink in toon themes.
  float hotOut = EDGE * (1.0 - clamp(abs(arcRaw) / max(wOut * 0.5, 0.001), 0.0, 1.0)) * (0.45 + 0.35 * wave);
  vec3 colOut = inked(mix(c0, c2, hotOut), dOut * max(1.0, 0.1 / max(wOut, 0.0001)));
  vec3 colIn = inked(c1, dIn * max(1.0, 0.11 / max(wIn, 0.0001)));
  vec3 colTick = c1;

  // Layer colours cleanly: inner/ticks in secondary (c1), outer ring in primary (c0), tracing tip in core (c2).
  vec3 rgb = mix(c1, c0, clamp(glowOut / max(glowOut + glowIn + poolFill, 0.0001), 0.0, 1.0));
  rgb = mix(rgb, colIn, covIn);
  rgb = mix(rgb, colTick, covTick);
  rgb = mix(rgb, colOut, covOut);
  rgb = mix(rgb, c2, clamp(covTip + glowTip * 0.8, 0.0, 1.0));
  return vec4(rgb, clamp(cover, 0.0, 1.0));
}`,
});

/**
 * Ring of distinct geometric arcane runes placed around the floor circle that ignite one by one
 * according to `lit` (0..1), with a travelling highlight wave during the channel.
 */
export const recallRunes = defineShape({
  name: 'recall-runes',
  about: 'Ring of geometric arcane rune glyphs around a floor circle that ignite sequentially.',
  params: {
    ring: 0.66,
    count: 6,
    glyph: 0.095,
    lit: 1,
    turn: 0,
    wave: 0,
    bloom: 1,
  },
  glsl: `${RUNE_HELPERS}
vec4 shape(vec2 uv) {
  float nR = max(1.0, floor(p_count + 0.5));
  float cell = 6.2831853 / nR;
  float spinA = p_turn * U * 6.2831853;
  float cwA = mod(1.5707963 - atan(uv.y, uv.x) + spinA + 6.2831853, 6.2831853);
  float idx = floor(cwA / cell);
  float midCw = (idx + 0.5) * cell;
  float midA = 1.5707963 - midCw + spinA;

  // Local tangential/radial frame at this rune's slot.
  vec2 radDir = vec2(cos(midA), sin(midA));
  vec2 tanDir = vec2(-radDir.y, radDir.x);
  vec2 rel = uv - radDir * p_ring;

  // Sequential ignition: each rune lights as p_lit passes its slot index.
  float slotPos = idx / nR;
  float litRaw = clamp((p_lit * nR - idx) * 1.45, 0.0, 1.0) * step(0.001, p_lit);
  // On flat themes, unlit runes stay off and snap in by scale so no half-transparent ghosts appear.
  float runeScale = mix(smoothstep(0.0, 0.45, litRaw), 0.72 + 0.28 * smoothstep(0.0, 0.6, litRaw), step(0.2, EDGE));
  float gSize = p_glyph * max(runeScale, 0.001);
  vec2 q = vec2(dot(rel, tanDir), dot(rel, radDir)) / max(gSize, 0.001);

  // Four distinct geometric recall glyphs chosen by slot index (branchless blend).
  float kind = floor(mod(idx, 4.0) + 0.5);
  // 0: Beacon rune (vertical pillar + twin side arms)
  float d0 = min(
    sdSeg(q, vec2(-0.18, -0.84), vec2(-0.18, 0.84)),
    min(sdSeg(q, vec2(-0.18, 0.84), vec2(0.58, 0.24)), sdSeg(q, vec2(-0.18, 0.16), vec2(0.52, -0.34)))
  );
  // 1: Homeward diamond rune (diamond + twin legs)
  float d1 = min(
    min(sdSeg(q, vec2(0.0, 0.86), vec2(0.64, 0.16)), sdSeg(q, vec2(0.64, 0.16), vec2(0.0, -0.44))),
    min(
      min(sdSeg(q, vec2(0.0, -0.44), vec2(-0.64, 0.16)), sdSeg(q, vec2(-0.64, 0.16), vec2(0.0, 0.86))),
      min(sdSeg(q, vec2(-0.26, -0.24), vec2(-0.62, -0.84)), sdSeg(q, vec2(0.26, -0.24), vec2(0.62, -0.84)))
    )
  );
  // 2: Ascending fork rune (pillar + upward V)
  float d2 = min(
    sdSeg(q, vec2(0.0, -0.86), vec2(0.0, 0.86)),
    min(sdSeg(q, vec2(0.0, -0.02), vec2(-0.64, 0.74)), sdSeg(q, vec2(0.0, -0.02), vec2(0.64, 0.74)))
  );
  // 3: Portal hourglass rune (side pillars + cross)
  float d3 = min(
    min(sdSeg(q, vec2(-0.56, -0.76), vec2(-0.56, 0.76)), sdSeg(q, vec2(0.56, -0.76), vec2(0.56, 0.76))),
    min(sdSeg(q, vec2(-0.56, 0.76), vec2(0.56, -0.76)), sdSeg(q, vec2(-0.56, -0.76), vec2(0.56, 0.76)))
  );

  float dNorm = d0 * step(kind, 0.5)
    + d1 * step(0.5, kind) * step(kind, 1.5)
    + d2 * step(1.5, kind) * step(kind, 2.5)
    + d3 * step(2.5, kind);

  // Tight softening keeps each rune's strokes crisp and legible even in soft neon glow.
  float strokeW = max(gSize * mix(0.26, 0.19, step(0.2, EDGE)), 0.9 * PIXEL);
  float dGlyph = dNorm * gSize - strokeW;
  float glyphOn = mix(step(0.18, litRaw), 1.0, step(0.2, EDGE));
  float covGlyph = fillw(dGlyph, 0.045) * glyphOn;

  // Travelling highlight wave during channel, plus ignition flare on the most recently lit rune.
  float wDiff = abs(fract(slotPos - p_wave + 0.5) - 0.5) * 2.0;
  float waveGlow = (1.0 - smoothstep(0.0, 0.32, wDiff)) * litRaw;
  float igniteFlash = (1.0 - smoothstep(0.0, 0.45, abs(p_lit * nR - idx - 0.5))) * step(p_lit, 0.99);
  float hotMix = clamp(max(waveGlow * 0.75, igniteFlash * 0.92), 0.0, 1.0);

  // Focused halo around lit rune strokes so they glow without blurring into solid blobs.
  float glowA = EDGE * p_bloom * 0.52 * halo(max(dGlyph, 0.0), p_glyph * 0.6 + 0.016) * litRaw * (1.0 - smoothstep(0.92, 1.0, length(uv)));
  float dimFactor = mix(1.0, 0.2 + 0.8 * litRaw, step(0.2, EDGE));
  float cover = max(covGlyph * dimFactor, glowA);

  vec3 litCol = mix(c0, c1, hotMix);
  vec3 bodyCol = mix(c2, litCol, litRaw);
  vec3 rgb = mix(c0, bodyCol, clamp(covGlyph / max(cover, 0.0001), 0.0, 1.0));
  return vec4(rgb, clamp(cover, 0.0, 1.0));
}`,
});

/**
 * Overhead gathering beacon crown where thin rising streams of motes converge above the character.
 */
export const recallCrown = defineShape({
  name: 'recall-crown',
  about: 'Overhead four-point beacon star and orbiting halo ring where recall motes gather.',
  params: {
    star: 0.48,
    ring: 0.74,
    width: 0.095,
    spin: 0,
    bloom: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  vec2 q = abs(rot2(p_spin * 6.2831853) * uv);
  // Crisp four-point star SDF (diamond-pinched axes).
  float s = max(p_star, 0.001);
  float dStar = (pow(max(q.x, 1e-4), 0.65) + pow(max(q.y, 1e-4), 0.65) - pow(s, 0.65)) * 0.75 * pow(s, 0.35);

  float w = max(p_width, 1.15 * PIXEL);
  float dRing = abs(r - p_ring) - w * 0.5;

  float covStar = fillw(dStar, 0.3);
  float covRing = fillw(dRing, 0.25);
  float solidCov = max(covStar, covRing);

  float glowStar = EDGE * p_bloom * 0.82 * halo(max(dStar, 0.0), 0.46) * (1.0 - smoothstep(0.88, 1.0, r));
  float glowRing = EDGE * p_bloom * 0.42 * halo(max(dRing, 0.0), w * 2.0 + 0.04) * (1.0 - smoothstep(0.9, 1.0, r));
  float cover = max(solidCov, max(glowStar, glowRing));

  vec3 starCol = inked(mix(c1, c0, smoothstep(0.0, s * 0.72, r)), dStar * max(1.0, 0.14 / max(s, 0.001)));
  vec3 ringCol = inked(c2, dRing * max(1.0, 0.12 / max(w, 0.0001)));
  vec3 rgb = mix(c0, c2, clamp(glowRing / max(glowStar + glowRing, 0.0001), 0.0, 1.0));
  rgb = mix(rgb, ringCol, covRing);
  rgb = mix(rgb, starCol, covStar);
  return vec4(rgb, clamp(cover, 0.0, 1.0));
}`,
});

/**
 * Ascending vertical departure column and curved rising collar ring that ignites when recall completes.
 */
export const recallColumn = defineShape({
  name: 'recall-column',
  about: 'Ascending vertical teleport column with flared base, tapered tip, layered core, and curved rising ring.',
  params: {
    beam: 0.44,
    top: 1,
    ringY: 0,
    ringW: 0.12,
    bloom: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  // Vertical window from curved floor base (-0.94) up to tapered spire tip (yHigh).
  float yHigh = mix(-0.82, 0.96, clamp(p_top, 0.0, 1.0));
  float hSpan = max(0.06, yHigh + 0.94);
  float hFrac = clamp((uv.y + 0.94) / hSpan, 0.0, 1.0);

  // Subtle base flare hugging the floor circle + clean pointed taper over the top 22% of the beam.
  float baseFlare = 1.0 + 0.24 * pow(1.0 - hFrac, 4.0);
  float tipPinch = 1.0 - smoothstep(0.76, 1.0, hFrac);
  float halfW = max(p_beam * baseFlare * (0.28 + 0.72 * tipPinch), 0.001);

  // Gently curved floor base so the column seats onto the circular ring rather than a hard flat cut.
  float baseCurve = -0.94 + 0.09 * clamp((uv.x * uv.x) / max(halfW * halfW, 0.02), 0.0, 1.0);
  float dY = max(baseCurve - uv.y, uv.y - yHigh);
  float dBeam = max(abs(uv.x) - halfW, dY);

  // Inner sheath and bright centre core bands.
  float dSheath = max(abs(uv.x) - halfW * 0.62, dY);
  float dCore = max(abs(uv.x) - halfW * 0.28, dY);

  // Curved elliptical collar ring wrapping around the column as the floor ring ascends.
  float ringFrac = clamp((p_ringY + 0.94) / hSpan, 0.0, 1.0);
  float ringPinch = 1.0 - smoothstep(0.62, 1.0, ringFrac);
  float collarW = min(0.92, p_beam * (0.28 + 0.72 * ringPinch) * 1.38);
  float xNorm = uv.x / max(collarW, 0.01);
  float arcY = p_ringY + 0.1 * (xNorm * xNorm - 0.55);
  float bandHalf = max(p_ringW * 0.46, 0.95 * PIXEL);
  float dBand = max(abs(uv.y - arcY) - bandHalf, abs(uv.x) - collarW);

  float beamOn = step(0.02, p_beam) * step(0.03, p_top);
  float covBeam = fillw(dBeam, 0.3) * beamOn;
  float covSheath = fillw(dSheath, 0.26) * beamOn;
  float covCore = fillw(dCore, 0.22) * beamOn;
  float covBand = fillw(dBand, 0.25) * beamOn * step(0.01, p_ringW) * step(p_ringY, yHigh - 0.06);

  // Soft-theme vertical energy striations and outer bloom; flat themes stay crisp layered bands.
  float streak = 0.78 + 0.22 * vnoise(vec2(uv.x * 6.0, uv.y * 2.2 - fract(U) * 6.0));
  float edgeFade = (1.0 - smoothstep(0.86, 1.0, abs(uv.x))) * (1.0 - smoothstep(0.9, 1.0, abs(uv.y)));
  float glowBeam = EDGE * p_bloom * 0.65 * halo(max(dBeam, 0.0), p_beam * 0.85 + 0.13) * edgeFade * beamOn;
  float glowBand = EDGE * p_bloom * 0.75 * halo(max(dBand, 0.0), 0.15) * edgeFade * beamOn * step(0.01, p_ringW) * step(p_ringY, yHigh - 0.06);

  float solidCov = max(covBeam, covBand);
  float cover = max(solidCov, max(glowBeam, glowBand));

  vec3 baseCol = inked(c0, dBeam * max(1.0, 0.13 / max(halfW, 0.001)));
  vec3 col = mix(baseCol, c1, covSheath);
  col = mix(col, c2, covCore);
  col = mix(col, col * streak, step(0.2, EDGE));
  vec3 bandCol = inked(mix(c0, c2, 0.72), dBand * max(1.0, 0.12 / max(bandHalf, 0.001)));
  col = mix(col, bandCol, covBand);
  col = mix(col, c2, clamp(glowBand * 0.55, 0.0, 1.0));
  vec3 rgb = mix(c0, col, clamp(solidCov / max(cover, 0.0001), 0.0, 1.0));
  return vec4(rgb, clamp(cover, 0.0, 1.0));
}`,
});
