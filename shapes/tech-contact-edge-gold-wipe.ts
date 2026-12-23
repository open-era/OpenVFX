// Custom shapes for tech.contact-edge-gold-wipe: a retro PCB edge connector with a row of gold contact fingers
// cleared from dull tarnish to gleaming burnished gold, plus a tilted sliding paper cleaning card.
import { defineShape } from '../core/define.ts';

/**
 * A horizontal bank of retro cartridge gold contact fingers seated inside a recessed slot frame.
 * Ahead of `p_wipe` (-1..1 along the bank) the fingers wear a dull tarnish film (`c1` mixed over `c0`);
 * behind `p_wipe` they gleam bright gold (`c0`) with a pale cleared-metal specular stripe (`c2`).
 * Generous inner quad padding keeps geometry and glow comfortably inside [-0.9, 0.9] so nothing clips.
 */
export const goldContactBank = defineShape({
  name: 'gold-contact-bank',
  about: 'A row of gold edge-connector contact fingers wiped from dull tarnish to a gleaming cleared stripe.',
  params: {
    fingers: 8,
    wipe: 0,
    tarnish: 0.7,
    shine: 0.8,
    scale: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float flatMode = step(EDGE, 0.2);
  float s = max(p_scale, 0.001);
  vec2 q = uv / s;

  // Outer PCB slot bar sits comfortably inside [-0.82, 0.82] x [-0.52, 0.52]
  float barW = 0.80;
  float barH = 0.44;
  vec2 b = abs(q) - vec2(barW - 0.08, barH - 0.08);
  float dBar = (length(max(b, vec2(0.0))) + min(max(b.x, b.y), 0.0) - 0.08) * s;

  // Row of vertical rounded-tip contact fingers across [-0.72, 0.72]
  float count = max(p_fingers, 2.0);
  float rowSpan = 1.44;
  float pitch = rowSpan / count;
  float fx = clamp(q.x, -0.72 + pitch * 0.5, 0.72 - pitch * 0.5);
  float cellIdx = floor((q.x + 0.72) / pitch);
  float cellCenter = -0.72 + (clamp(cellIdx, 0.0, count - 1.0) + 0.5) * pitch;
  float fingerHalfW = pitch * 0.34;
  float fingerHalfH = 0.30;
  vec2 fp = vec2(abs(q.x - cellCenter) - max(fingerHalfW - 0.02, 0.005), abs(q.y) - (fingerHalfH - 0.03));
  float dFinger = (length(max(fp, vec2(0.0))) + min(max(fp.x, fp.y), 0.0) - 0.025) * s;

  // Wipe coordinate mapped smoothly across [-0.82, +0.82]
  float wipeX = p_wipe * 0.84;
  // 1 behind the card (cleaned!), 0 ahead of the card (still tarnished)
  float cleaned = smoothstep(wipeX + 0.08, wipeX - 0.06, q.x);
  // Bright polish crest right behind the wiper edge
  float crest = exp(-pow(abs((q.x - (wipeX - 0.08)) / 0.14), 2.0)) * step(-0.78, wipeX);
  // Horizontal cleared-metal reflection stripe running across the middle of the cleaned fingers
  float stripeBand = exp(-pow(abs((q.y - 0.02) / (0.09 + 0.06 * p_shine)), 2.0)) * cleaned;

  float vis = step(0.08, p_scale);
  float cBar = fill(dBar) * vis;
  // Use fillw scaled to finger width so individual gold fingers stay sharp and luminous in soft themes too
  float cFinger = fillw(dFinger, max(fingerHalfW * 2.4 * s, 0.08)) * vis;

  // Soft outer gleam along the cleaned portion of the contact strip (soft themes only)
  float bloom = (1.0 - flatMode) * EDGE * (0.35 + 0.32 * p_shine) * (0.25 + 0.75 * cleaned + 0.5 * crest) * vis
    * halo(max(dBar, 0.0), 0.09 + 0.05 * p_shine)
    * (1.0 - smoothstep(0.84, 0.98, max(abs(uv.x), abs(uv.y))));

  float cover = max(cBar, bloom);

  // PCB slot housing in deep secondary (c1); gold fingers transition from tarnished (mix c0/c1) to gleaming gold (c0) + specular stripe (c2)
  vec3 boardCol = c1;
  vec3 dullGold = mix(c0, c1, 0.42 + 0.36 * p_tarnish);
  vec3 cleanGold = mix(c0, c2, clamp(0.18 + 0.55 * p_shine * stripeBand + 0.42 * crest, 0.0, 0.92));
  vec3 fingerCol = mix(dullGold, cleanGold, cleaned);

  // Crisp stepped stripe on flat themes so the cleared band reads immediately in toon & pixel
  float flatStripe = step(0.45, stripeBand) * flatMode;
  fingerCol = mix(fingerCol, c2, flatStripe * 0.65);

  float inkBar = dBar * 1.1;
  float inkFinger = dFinger * max(1.0, 0.09 / max(fingerHalfW * s, 0.02));
  vec3 inkedBoard = inked(boardCol, inkBar);
  vec3 inkedFinger = inked(fingerCol, inkFinger);

  vec3 bodyRgb = mix(inkedBoard, inkedFinger, clamp(cFinger, 0.0, 1.0));
  vec3 glowRgb = mix(c0, c2, 0.45);
  vec3 rgb = mix(glowRgb, bodyRgb, clamp(cBar / max(cover, 1e-4), 0.0, 1.0));

  return vec4(rgb, clamp(cover, 0.0, 1.0));
}`,
});

/**
 * A thin paper cleaning card tilted slightly forward as it slides along the contact fingers.
 * Draws a crisp beveled card sheet (`c0`), a bright paper wiping edge (`c1`), and a subtle folded grip band (`c2`).
 */
export const cleaningCard = defineShape({
  name: 'cleaning-card',
  about: 'A thin tilted paper cleaning card with a bright beveled wiping edge and folded grip strip.',
  params: {
    tilt: 0.22,
    scale: 1,
    sheen: 0.8,
  },
  glsl: `vec4 shape(vec2 uv) {
  float flatMode = step(EDGE, 0.2);
  float s = max(p_scale, 0.001);
  vec2 q = rot2(-p_tilt) * (uv / s);

  // Sleek card rectangle comfortably inside [-0.72, 0.72] so rotated corners & glow never touch the quad border
  vec2 cardHalf = vec2(0.28, 0.56);
  vec2 b = abs(q) - (cardHalf - vec2(0.04));
  float dCard = (length(max(b, vec2(0.0))) + min(max(b.x, b.y), 0.0) - 0.04) * s;

  // Bright lower wiping edge where the card meets the gold fingers
  float edgeMask = (1.0 - smoothstep(-0.52, -0.30, q.y));
  // Subtle folded grip crease near the top of the card
  float gripBand = smoothstep(0.18, 0.22, q.y) * (1.0 - smoothstep(0.32, 0.36, q.y));

  float vis = step(0.08, p_scale);
  float solid = fill(dCard) * vis;
  float bloom = (1.0 - flatMode) * EDGE * (0.35 + 0.25 * p_sheen) * vis
    * halo(max(dCard, 0.0), 0.08)
    * (1.0 - smoothstep(0.76, 0.94, max(abs(uv.x), abs(uv.y))));

  float cover = max(solid, bloom);

  vec3 col = mix(c0, c2, gripBand * 0.72);
  col = mix(col, c1, clamp(edgeMask * (0.55 + 0.35 * p_sheen), 0.0, 0.95));

  float inkD = dCard * 1.15;
  vec3 inkedCard = inked(col, inkD);
  vec3 rgb = mix(c1, inkedCard, clamp(solid / max(cover, 1e-4), 0.0, 1.0));

  return vec4(rgb, clamp(cover, 0.0, 1.0));
}`,
});
