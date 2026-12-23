// Shapes for water.waterbed-wobble-ripples: a framed waterbed headboard, a glossy waving vinyl mattress, and reflected bounce arcs.
import { defineShape } from '../core/define.ts';

/**
 * The wooden waterbed frame with a prominent bevelled headboard rail along the top (+y) edge, side rails,
 * and subtle corner posts. Shrinks cleanly at start and end so flat themes show zero ghost.
 */
export const waterbedFrame = defineShape({
  name: 'waterbed-frame',
  about: 'A rounded wooden waterbed frame with a thick bevelled headboard across the top edge.',
  params: { shrink: 1, wobble: 0 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  if (p_shrink <= 0.04) return vec4(0.0);
  vec2 q = uv / p_shrink;

  // Slight sway of the bed frame when the water rolls against the headboard
  q.y -= p_wobble * 0.015;

  // Outer wooden perimeter frame
  vec2 outerQ = abs(q - vec2(0.0, -0.02)) - vec2(0.84, 0.72);
  float dOuter = length(max(outerQ, 0.0)) + min(max(outerQ.x, outerQ.y), 0.0) - 0.08;

  // Inner cutout where the vinyl mattress sits
  vec2 innerQ = abs(q - vec2(0.0, -0.05)) - vec2(0.75, 0.61);
  float dInner = length(max(innerQ, 0.0)) + min(max(innerQ.x, innerQ.y), 0.0) - 0.05;
  float dRails = max(dOuter, -dInner);

  // Prominent headboard bar along the top (+y) edge with rounded corner finials
  vec2 headQ = abs(q - vec2(0.0, 0.76)) - vec2(0.88, 0.11);
  float dHead = length(max(headQ, 0.0)) + min(max(headQ.x, headQ.y), 0.0) - 0.05;

  vec2 postQ = vec2(abs(abs(q.x) - 0.87), abs(q.y - 0.78)) - vec2(0.055, 0.14);
  float dPosts = length(max(postQ, 0.0)) + min(max(postQ.x, postQ.y), 0.0) - 0.03;

  float dFrame = min(min(dRails, dHead), dPosts) * p_shrink;
  float body = fillw(dFrame, 0.45);

  // Carved headboard decorative panel inlay in accent (c1) + top bevel highlight in core (c2)
  vec2 panQ = abs(q - vec2(0.0, 0.76)) - vec2(0.76, 0.068);
  float dPan = (length(max(panQ, 0.0)) + min(max(panQ.x, panQ.y), 0.0) - 0.02) * p_shrink;
  float inlay = fillw(dPan, 0.28) * body;

  float topSheen = smoothstep(0.82, 0.91, q.y) * body;
  float grain = 0.92 + 0.08 * sin(q.x * 16.0 + sin(q.y * 12.0));

  vec3 wood = c0 * grain;
  wood = mix(wood, c1, inlay * 0.88);
  wood = mix(wood, c2, topSheen * 0.36);
  vec3 filledRgb = inked(wood, dFrame * max(1.2, 0.34 / max(p_shrink, 0.25)));

  if (EDGE < 0.2) {
    return vec4(filledRgb, body);
  }
  float edgeFade = 1.0 - smoothstep(0.88, 1.0, max(abs(uv.x), abs(uv.y)));
  float bloom = EDGE * 0.28 * halo(max(dFrame, 0.0), 0.14) * edgeFade;
  float cover = max(body, bloom);
  vec3 rgb = mix(c0, filledRgb, clamp(body / max(cover, 0.001), 0.0, 1.0));
  return vec4(rgb, cover);
}`,
});

/**
 * The glossy vinyl waterbed surface with a slow crescent dip at the bottom sit edge, concentric outward-rolling
 * wave rings, and exact method-of-images reflected ripples bouncing back off the top headboard before flattening.
 */
export const waterbedVinyl = defineShape({
  name: 'waterbed-vinyl',
  about: 'A glossy vinyl waterbed surface with an edge crescent dip, outward rolling rings and headboard bounce ripples.',
  params: {
    wavePos: 0.6,
    spacing: 0.42,
    dip: 1,
    bounce: 0.85,
    energy: 1,
    shrink: 1,
  },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  if (p_shrink <= 0.04) return vec4(0.0);
  vec2 q = uv / p_shrink;

  // Inner vinyl mattress rectangle matching the frame cutout, with front sit-edge bowing gently inward
  float edgeBow = exp(-pow(abs(q.x / 0.44), 2.0)) * 0.07 * p_dip * p_energy * step(q.y, -0.35);
  vec2 mq = abs(q - vec2(0.0, -0.05 + edgeBow * 0.5)) - vec2(0.75, 0.61 - edgeBow * 0.5);
  float dMat = (length(max(mq, 0.0)) + min(max(mq.x, mq.y), 0.0) - 0.05) * p_shrink;
  float body = fillw(dMat, 0.45);

  // Sit-edge crescent dip centred along the bottom edge
  vec2 dipCenter = vec2(0.0, -0.71);
  vec2 dp = q - dipCenter;
  float rOut = length(vec2(dp.x * 0.88, dp.y * 1.06));

  // Headboard reflection plane at y = 0.61 -> mirror source at y = 2 * 0.61 - (-0.71) = 1.93
  vec2 mirrorCenter = vec2(0.0, 1.93);
  vec2 mp = q - mirrorCenter;
  float rBounce = length(vec2(mp.x * 0.88, mp.y * 1.06));

  // Frequency from ring spacing (smaller spacing -> tighter rings)
  float freq = 6.2831853 / max(p_spacing * 0.68, 0.14);

  // Outgoing concentric rings rolling from the crescent dip toward the headboard
  float outLead = smoothstep(p_wavePos + 0.18, p_wavePos - 0.06, rOut);
  float outTrail = smoothstep(p_wavePos - 1.45, p_wavePos - 0.55, rOut);
  float outEnv = outLead * outTrail * exp(-rOut * 0.46) * p_energy;
  float wOut = sin((rOut - p_wavePos) * freq) * outEnv;

  // Reflected rings bouncing softly back off the headboard
  float bLead = smoothstep(p_wavePos + 0.24, p_wavePos - 0.08, rBounce);
  float bTrail = smoothstep(p_wavePos - 1.75, p_wavePos - 0.55, rBounce);
  float bEnv = bLead * bTrail * exp(-max(0.0, rBounce - 1.2) * 0.38) * max(p_energy, 0.35 * (1.0 - smoothstep(1.25, 2.4, p_wavePos)) * step(1.2, p_wavePos)) * p_bounce * 1.25;
  float wBounce = sin((rBounce - p_wavePos) * freq) * bEnv;

  // Slow crescent dip hollow at the bottom sit edge
  float dipHollow = exp(-pow(abs(rOut / (0.3 + 0.15 * p_dip)), 2.0)) * p_dip * p_energy;
  float dipRim = smoothstep(0.16, 0.35, rOut) * (1.0 - smoothstep(0.35, 0.6, rOut)) * step(-0.74, q.y) * p_dip * p_energy;

  // Glossy vinyl sheen: bright crests (c1 core), reflected bounce highlights (c2 accent), deep troughs (shaded c0)
  float crestOut = smoothstep(0.24, 0.8, wOut);
  float crestBounce = smoothstep(0.16, 0.72, wBounce);
  float trough = smoothstep(0.25, 0.85, -(wOut + wBounce));

  // Diagonal bedside-lamp glossy vinyl highlight band that warps subtly with the wave height
  float warp = (wOut + wBounce) * 0.16;
  float lampBand = (1.0 - smoothstep(0.0, 0.42, abs((q.x * 0.55 - q.y * 0.75) + 0.12 + warp))) * 0.28;

  // Base vinyl colour (c0 primary), deepened in dip hollow and wave troughs
  vec3 vinyl = c0 * (1.0 - 0.28 * trough - 0.32 * clamp(dipHollow, 0.0, 1.0));
  vinyl = mix(vinyl, c1, clamp(lampBand + crestOut * 0.7 + dipRim * 0.45, 0.0, 0.88));
  vinyl = mix(vinyl, c2, clamp(crestBounce * 0.92 + dipRim * 0.48, 0.0, 0.94));

  // Crisp cel-stepped highlights on flat themes so outgoing & bounce rings read cleanly in toon & pixel
  if (EDGE < 0.2) {
    float flatOut = step(0.28, wOut);
    float flatBounce = step(0.2, wBounce);
    float flatDipRim = step(0.32, dipRim);
    float flatDip = step(0.45, dipHollow);
    vec3 flatCol = c0 * (1.0 - 0.22 * flatDip);
    flatCol = mix(flatCol, c1, flatOut * 0.76);
    flatCol = mix(flatCol, c2, max(flatBounce, flatDipRim * 0.85) * 0.94);
    return vec4(inked(flatCol, dMat * max(1.2, 0.34 / max(p_shrink, 0.25))), body);
  }

  vec3 filledRgb = inked(vinyl, dMat * max(1.2, 0.34 / max(p_shrink, 0.25)));
  float edgeFade = 1.0 - smoothstep(0.86, 1.0, max(abs(uv.x), abs(uv.y)));
  float bloom = EDGE * (0.2 + 0.25 * p_energy) * halo(max(dMat, 0.0), 0.14) * edgeFade;
  float cover = max(body, bloom);
  vec3 rgb = mix(c0, filledRgb, clamp(body / max(cover, 0.001), 0.0, 1.0));
  return vec4(rgb, cover);
}`,
});

/**
 * A crisp reflected ripple crescent peeling softly off the headboard back across the waterbed.
 */
export const waterbedBounceArc = defineShape({
  name: 'waterbed-bounce-arc',
  about: 'A curved reflected ripple crest rolling back off a waterbed headboard.',
  params: { radius: 0.55, width: 0.09, span: 0.95 },
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float w = p_width * 0.5;
  if (w < 0.003) return vec4(0.0);
  if (EDGE < 0.2 && w < 0.65 * px) return vec4(0.0);

  // Arc centred above the top edge (headboard mirror) curving gently downward
  vec2 c = uv - vec2(0.0, 0.92);
  float r = length(vec2(c.x * 0.68, c.y));
  float ang = atan(c.x * 0.68, -c.y);
  float dArc = abs(r - p_radius) - max(w, 0.7 * PIXEL);
  float dSpan = abs(ang) - p_span;
  // Taper ends cleanly into rounded crescent tips
  float endTaper = clamp(1.0 - abs(ang) / max(p_span, 0.1), 0.0, 1.0);
  float d = max(abs(r - p_radius) - max(w * (0.25 + 0.75 * endTaper), 0.65 * PIXEL), dSpan * p_radius);

  float solid = fillw(d, 0.35);
  float edgeFade = 1.0 - smoothstep(0.85, 1.0, max(abs(uv.x), abs(uv.y)));
  float bloom = EDGE * 0.5 * halo(max(d, 0.0), p_width * 1.8 + 0.04) * edgeFade;
  float cover = EDGE < 0.2 ? solid : max(solid, bloom);

  float hot = smoothstep(w, 0.0, abs(r - p_radius));
  vec3 base = mix(c0, c1, 0.25 + 0.45 * hot * endTaper);
  float inkD = d * max(1.0, 0.14 / max(w, 0.001));
  vec3 rgb = mix(c0, inked(base, inkD), clamp(solid / max(cover, 0.001), 0.0, 1.0));
  return vec4(rgb, cover);
}`,
});
