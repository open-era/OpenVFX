// Custom fragment shapes for nature.folding-fan-making: the segmented bamboo stalk being pared down,
// the steel splitting blade sliding along the cleft, and the outer crest arc tying the fanned ribs together.
import { defineShape } from '../core/define.ts';

/**
 * A vertical bamboo culm with raised node joints and a downward-traveling split cleft.
 * Above p_splitY the culm narrows as strips peel off; below p_splitY it stays intact down to the pivot base.
 * c0 is the main bamboo body, c1 the deeper rind & node rings, c2 the pale fresh-split inner pith seam.
 */
export const fanBambooStalk = defineShape({
  name: 'fan-bamboo-stalk',
  about: 'A segmented bamboo stalk with node rings and a downward split cleft that narrows as ribs peel away.',
  params: {
    width: 0.62,
    remain: 1,
    splitY: 0.9,
    glow: 0.5,
  },
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float y = uv.y;
  float lenMask = abs(y) - 0.90;

  // Natural bamboo taper from base to tip, plus three crisp raised node joints along the culm.
  float taper = 1.0 - 0.14 * (0.5 + 0.5 * y);
  float n1 = exp(-pow(abs((y + 0.52) * 15.0), 2.0));
  float n2 = exp(-pow(abs((y + 0.02) * 15.0), 2.0));
  float n3 = exp(-pow(abs((y - 0.48) * 15.0), 2.0));
  float node = clamp(n1 + n2 + n3, 0.0, 1.0);

  // Above the traveling blade cleft, the stalk narrows rapidly as outer strips peel away;
  // below the cleft it stays fuller until p_remain closes it down cleanly.
  float aboveCleft = smoothstep(p_splitY - 0.10, p_splitY + 0.22, y);
  float baseKeep = mix(1.0, 0.34, aboveCleft);
  float hw = p_width * 0.5 * max(p_remain, 0.0) * taper * (1.0 + 0.18 * node) * baseKeep;
  float live = step(max(0.75 * px, 0.008), hw);

  // Rounded-end culm signed distance.
  vec2 q = vec2(abs(uv.x) - hw, max(lenMask, 0.0));
  float d = length(max(q, vec2(0.0))) + min(max(q.x, lenMask), 0.0);

  // Longitudinal fiber grain, node ring ridges, and bright fresh pith seam at the split cleft.
  float rimShade = smoothstep(hw * 0.30, hw * 0.98, abs(uv.x));
  float grain = 0.5 + 0.5 * sin(uv.x / max(hw, 0.05) * 7.5);
  float seamW = max(hw * 0.30, 0.5 * px);
  float seam = (1.0 - smoothstep(seamW * 0.4, seamW * 1.35, abs(uv.x))) * smoothstep(p_splitY - 0.26, p_splitY + 0.08, y);
  float biteGlow = exp(-pow(abs((y - p_splitY) * 5.2), 2.0)) * (1.0 - smoothstep(0.0, hw * 1.2, abs(uv.x)));

  vec3 col = mix(c0, c1, clamp(rimShade * 0.62 + node * 0.78 + grain * 0.12, 0.0, 1.0));
  col = mix(col, c2, clamp(seam * 0.72 + biteGlow * 0.9, 0.0, 1.0));

  float inkD = d * max(1.0, 0.11 / max(hw, 1e-3));
  float bodyA = fillw(d, max(hw * 1.8, 0.06)) * live;
  float haloA = EDGE * 0.34 * p_glow * halo(max(d, 0.0), 0.11) * live;
  float a = max(bodyA, haloA);
  return vec4(inked(col, inkD), a);
}`,
});

/**
 * A craftsman's angled steel bamboo-splitting knife (natakiri profile) biting into the cleft on its inner tip
 * and extending cleanly to the side, with a gleaming beveled edge and sliding specular flash.
 * c0 is the steel blade flat, c1 the deeper spine and tang, c2 the razor cutting bevel and specular glint.
 */
export const fanSplittingBlade = defineShape({
  name: 'fan-splitting-blade',
  about: 'A craftsman steel splitting blade with a sharp wedge point, bright cutting bevel and sliding glint.',
  params: {
    open: 1,
    glint: 0.2,
    glow: 0.65,
    side: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float sc = max(p_open, 0.0);
  float live = step(0.05, sc);
  float sgn = p_side < 0.0 ? -1.0 : 1.0;

  // Anchor scaling at the sharp inner cutting tip (-0.82, 0.0) so it enters and withdraws cleanly from the cleft.
  vec2 tip = vec2(-0.82, 0.0);
  vec2 uvFlipped = vec2(uv.x * sgn, uv.y);
  vec2 p = (uvFlipped - tip) / max(sc, 1e-3) + tip;

  // Sleek tapered knife blade from tip x = -0.82 to handle tang x = +0.86.
  float t = clamp((p.x + 0.82) / 1.68, 0.0, 1.0);
  float topEdge = mix(0.03, 0.34, smoothstep(0.0, 0.28, t)) * (1.0 - 0.22 * smoothstep(0.68, 1.0, t));
  float botEdge = mix(-0.02, -0.22, smoothstep(0.0, 0.18, t)) + 0.12 * smoothstep(0.76, 1.0, t);

  float dxLeft = -0.82 - p.x;
  float dxRight = p.x - 0.86;
  float dyTop = p.y - topEdge;
  float dyBot = botEdge - p.y;
  float d = max(max(dxLeft, dxRight), max(dyTop, dyBot));

  // Lower edge is the gleaming razor cutting bevel; upper back is darker forged spine.
  float span = max(topEdge - botEdge, 0.05);
  float spineFrac = smoothstep(botEdge + span * 0.38, topEdge - span * 0.06, p.y);
  float bevelDist = abs(p.y - (botEdge + 0.04));
  float edgeLine = 1.0 - smoothstep(0.0, 0.09, bevelDist);
  float glintBand = exp(-pow(abs((p.x - p_glint) * 4.2), 2.0)) * (0.5 + 0.5 * edgeLine);
  float tipFlash = exp(-length((p - tip) * vec2(3.2, 4.5)));

  vec3 col = mix(c0, c1, spineFrac * 0.75);
  col = mix(col, c2, clamp(edgeLine * 0.65 + glintBand * 0.8 + tipFlash * 0.85, 0.0, 1.0));

  float inkD = d * max(1.0, 0.12 / max(sc * 0.26, 1e-3));
  float bodyA = fillw(d * sc, max(sc * 0.36, 0.06)) * live * step(0.65 * px, sc * 0.22);
  float haloA = EDGE * 0.38 * p_glow * halo(max(d * sc, 0.0), 0.12) * live;
  float a = max(bodyA, haloA);
  return vec4(inked(col, inkD), a);
}`,
});

/**
 * A crisp scalloped crest arc sweeping along the outer tips of the opened bamboo fan ribs,
 * echoing the pleated outer rim of a folding fan with fine rib-tip notches.
 * c0 is the main outer crest, c1 the inner pleated rib ticks, c2 the leading sweep highlight.
 */
export const fanRibCrest = defineShape({
  name: 'fan-rib-crest',
  about: 'A gently scalloped crest arc sweeping along the tips of the fanned bamboo ribs with rib notches.',
  params: {
    radius: 0.86,
    width: 0.068,
    spread: 2.2,
    progress: 1,
    ribs: 8,
    glow: 0.55,
    yScale: 0.62,
    yOff: 0.48,
  },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x, uv.y * p_yScale + p_yOff);
  float px = max(PIXEL * p_yScale, 0.7071 * length(fwidth(q)));
  float halfW = p_width * 0.5;
  float live = step(0.008, halfW) * step(0.03, p_progress);
  float drawW = max(halfW, 0.65 * px);

  float r = length(q);
  float ang = atan(q.x, q.y);
  float halfSpan = max(p_spread * 0.5, 0.15);
  float activeSpan = halfSpan * clamp(p_progress, 0.0, 1.0);

  // Subtle pleated scallop between each rib tip so the crest reads as a true folding fan rim.
  float ribPos = (ang / max(halfSpan, 1e-3) * 0.5 + 0.5) * max(p_ribs - 1.0, 1.0);
  float pleat = 0.015 * cos(ribPos * 6.2831853);
  float targetR = p_radius + pleat;

  float clampedAng = clamp(ang, -activeSpan, activeSpan);
  vec2 onArc = vec2(sin(clampedAng), cos(clampedAng)) * targetR;
  float dArc = length(q - onArc) - drawW;

  // Taper the arc gracefully at both outer ends.
  float endFade = 1.0 - 0.42 * smoothstep(0.76, 1.0, abs(ang) / max(activeSpan, 1e-3));
  float d = dArc + drawW * (1.0 - endFade) * 0.45;

  float notchDist = abs(fract(ribPos + 0.5) - 0.5);
  float notch = 1.0 - smoothstep(0.05, 0.22, notchDist);

  float tipDist = abs(abs(ang) - activeSpan);
  float lead = exp(-tipDist * 7.5) * (1.0 - smoothstep(0.72, 1.0, p_progress));
  float innerRim = smoothstep(targetR + halfW * 0.5, targetR - halfW * 0.8, r);

  vec3 col = mix(c0, c1, clamp(innerRim * 0.55 + notch * 0.55, 0.0, 1.0));
  col = mix(col, c2, clamp(lead * 0.85 + notch * 0.28, 0.0, 1.0));

  float inkD = d * max(1.0, 0.11 / max(halfW, 1e-3));
  // fillw keeps this thin rim razor-crisp in soft neon themes instead of blurring it across the quad.
  float bodyA = fillw(d, max(p_width * 1.15, 0.035)) * live;
  float haloA = EDGE * 0.30 * p_glow * halo(max(d, 0.0), p_width * 0.85 + 0.018) * live;
  float a = max(bodyA, haloA);
  return vec4(inked(col, inkD), a);
}`,
});
