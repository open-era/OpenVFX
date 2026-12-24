import { defineShape } from '../core/define.ts';

/**
 * A pegged photographic print: white border, an original little picture in the middle, two wooden
 * clothespins clamping the top edge, and a lower card that swings, lifts and curls in the wind.
 * c0: paper border and highlights, c1 and c2: the picture's two tones and the wooden pegs.
 */
export const peggedPhoto = defineShape({
  name: 'pegged-photo',
  about: 'A photographic print on a line held by two wooden clothespins, its free lower edge lifting and curling in the wind.',
  params: { phase: 0, swing: 0, lift: 0.08, curl: 0.55, scene: 0, sheen: 0 },
  glsl: `float sdRoundedBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

vec4 shape(vec2 point) {
  float A = ASPECT;
  vec2 q = vec2(point.x * A, point.y);
  float topY = 0.80;
  // The top edge stays pinned on the line; the card bends sideways farther down.
  float down = clamp((topY - q.y) / 1.58, 0.0, 1.0);
  float bend = p_swing * (0.30 * down + 0.70 * down * down)
    + 0.022 * p_lift * down * sin(q.y * 4.4 + p_phase * 1.3);
  float x = q.x - bend;
  float u = clamp(x / 0.62, -1.6, 1.6);

  // The free lower edge lifts as each gust arrives, the windward corner curling up hardest.
  float gust = 0.5 + 0.5 * sin(p_phase);
  float rise = 0.35 + 0.65 * gust;
  float bottom = -0.78
    + p_lift * rise * (0.55 + 0.45 * smoothstep(-1.0, 1.0, u))
    + 0.30 * p_curl * p_lift * pow(smoothstep(0.10, 1.0, u), 2.0) * (0.4 + 0.6 * gust)
    + 0.12 * p_lift * sin(u * 3.6 + p_phase * 1.6) * (0.3 + 0.7 * gust);
  float span = max(topY - bottom, 0.5);

  // Card-normalised space: v runs -1 at the lifting bottom edge to +1 at the pinned top.
  float v = (q.y - 0.5 * (topY + bottom)) / (0.5 * span);
  const float WB = 0.62;
  const float HB = 0.79;
  vec2 p2 = vec2(x, v * HB);
  float dCard = sdRoundedBox(p2, vec2(WB, HB), 0.030);
  vec2 card = p2 / vec2(WB, HB);

  // Picture window inside the border, with a wide lower margin like an instant print.
  vec2 ib = abs(vec2(card.x, card.y - 0.14)) - vec2(0.80, 0.68);
  float dImg = length(max(ib, 0.0)) + min(max(ib.x, ib.y), 0.0) - 0.02;
  vec2 im = vec2(card.x / 0.80, (card.y - 0.14) / 0.68);

  // Scene 0: low sun over rolling hills.
  vec3 art0 = mix(mix(c1, c0, 0.22), mix(c1, c0, 0.66), smoothstep(-0.35, 0.9, im.y));
  float sun0 = length(im - vec2(0.36, 0.44)) - 0.19;
  art0 = mix(art0, mix(c1, c0, 0.72), 0.55 * halo(max(sun0, 0.0), 0.52));
  art0 = mix(art0, c0, fillw(sun0, 0.12));
  float far0 = -0.16 + 0.15 * sin(im.x * 2.1 + 0.55) + 0.045 * sin(im.x * 5.0 - 0.8);
  float near0 = -0.48 + 0.14 * sin(im.x * 1.7 - 1.1) + 0.06 * cos(im.x * 3.6 + 0.2);
  art0 = mix(art0, mix(c2, c1, 0.32), fillw(im.y - far0, 0.18));
  art0 = mix(art0, c2, fillw(im.y - near0, 0.18));
  art0 = mix(art0, mix(c2, c1, 0.22), 0.55 * fillw(im.y + 0.80, 0.26));

  // Scene 1: a simple portrait silhouette against a bright backdrop.
  vec3 art1 = mix(mix(c1, c0, 0.12), mix(c1, c2, 0.30), smoothstep(0.85, -0.85, im.y));
  float back1 = length(im - vec2(0.0, 0.06)) - 0.42;
  art1 = mix(art1, mix(c1, c0, 0.55), 0.65 * halo(max(back1, 0.0), 0.55));
  float head1 = length((im - vec2(0.0, 0.10)) * vec2(1.0, 1.08)) - 0.29;
  float shoulder1 = length((im - vec2(0.0, -0.95)) * vec2(1.0, 1.45)) - 0.74;
  float neck1 = max(abs(im.x) - 0.11, abs(im.y + 0.27) - 0.16);
  float bust1 = min(min(head1, shoulder1), neck1);
  art1 = mix(art1, c2, fillw(bust1, 0.22));
  float collar1 = max(abs(abs(im.x) - 0.15) - 0.16, abs(im.y + 0.30) - 0.045);
  art1 = mix(art1, mix(c2, c1, 0.45), 0.8 * fillw(collar1, 0.08) * fillw(bust1, 0.2));

  // Scene 2: a little sailboat on a bright sea.
  vec3 art2 = mix(mix(c1, c0, 0.30), mix(c1, c0, 0.06), smoothstep(-0.05, 0.95, im.y));
  float horizon = -0.08;
  float seaMask = fillw(horizon - im.y, 0.20);
  art2 = mix(art2, c2, seaMask);
  float sun2 = length(im - vec2(-0.38, 0.42)) - 0.19;
  art2 = mix(art2, mix(c1, c0, 0.75), 0.50 * halo(max(sun2, 0.0), 0.50) * (1.0 - seaMask));
  art2 = mix(art2, c0, fillw(sun2, 0.12) * (1.0 - seaMask * 0.35));
  float wav = sin(im.y * 26.0 + sin(im.x * 3.4 + 0.8) * 1.7) * 0.5 + 0.5;
  art2 = mix(art2, mix(c2, c0, 0.42), 0.36 * wav * seaMask * smoothstep(0.15, -0.8, im.y));
  vec2 bp = im - vec2(0.24, -0.17);
  float sail2 = max(max(0.02 - bp.y, bp.y - 0.36),
    max(-0.14 * (0.36 - bp.y) / 0.34 - bp.x, bp.x - 0.17 * (0.36 - bp.y) / 0.34));
  float hull2 = max(abs(bp.x + 0.01) - 0.21, abs(bp.y + 0.02) - 0.032) - 0.012;
  float mast2 = max(abs(bp.x) - 0.014, abs(bp.y - 0.12) - 0.25);
  art2 = mix(art2, c2, fillw(hull2, 0.10));
  art2 = mix(art2, c2, fillw(mast2, 0.08));
  art2 = mix(art2, c0, fillw(sail2, 0.12));

  // Scene 3: a small house and tree under a rising moon.
  vec3 art3 = mix(mix(c1, c0, 0.20), mix(c1, c2, 0.40), smoothstep(-0.30, 0.92, im.y));
  float hill3 = -0.34 + 0.10 * sin(im.x * 2.2 + 1.0);
  art3 = mix(art3, mix(c2, c1, 0.24), fillw(im.y - hill3, 0.20));
  float moon3 = length(im - vec2(-0.48, 0.44)) - 0.12;
  art3 = mix(art3, c0, fillw(moon3, 0.10));
  vec2 hp3 = im - vec2(-0.08, -0.16);
  float wall3 = max(abs(hp3.x) - 0.21, max(0.20 - hp3.y, -0.28 - hp3.y));
  float roof3 = max(max(0.20 - hp3.y, hp3.y - 0.46), abs(hp3.x) - 0.30 * (0.46 - hp3.y) / 0.26);
  float house3 = min(wall3, roof3);
  art3 = mix(art3, c2, fillw(house3, 0.20));
  float win3 = max(abs(hp3.x + 0.04) - 0.060, abs(hp3.y + 0.07) - 0.075);
  art3 = mix(art3, c0, fillw(win3, 0.10));
  float door3 = max(abs(hp3.x - 0.10) - 0.045, abs(hp3.y + 0.19) - 0.10);
  art3 = mix(art3, mix(c1, c2, 0.45), fillw(door3, 0.10));
  vec2 tp3 = im - vec2(0.44, -0.28);
  float trunk3 = max(abs(tp3.x) - 0.045, abs(tp3.y - 0.10) - 0.30);
  float crown3 = min(length(tp3 - vec2(0.0, 0.36)) - 0.24, length(tp3 - vec2(-0.14, 0.24)) - 0.17);
  art3 = mix(art3, c2, fillw(trunk3, 0.10));
  art3 = mix(art3, mix(c2, c1, 0.30), fillw(crown3, 0.18));
  art3 = mix(art3, c0, 0.6 * fillw(length(tp3 - vec2(0.07, 0.44)) - 0.055, 0.10));

  float sc = floor(clamp(p_scene, 0.0, 3.0) + 0.5);
  vec3 art = art0;
  art = mix(art, art1, step(0.5, sc));
  art = mix(art, art2, step(1.5, sc));
  art = mix(art, art3, step(2.5, sc));

  // Gloss and fold shading across the bending card.
  float sheen = halo(abs(card.x * 0.68 + card.y * 0.52 - p_sheen), 0.36);
  float shade = smoothstep(-0.15, 0.85, card.x + 0.25 * sin(p_phase));
  vec3 paper = mix(c0, mix(c0, c1, 0.34), 0.10 + 0.34 * shade * down);
  paper = mix(paper, c0, 0.42 * sheen * sheen);
  vec3 imageArt = mix(art, mix(art, c2, 0.18), 0.55 * shade * down);
  imageArt = mix(imageArt, c0, 0.20 * sheen * sheen);
  vec3 paintCard = mix(paper, imageArt, fillw(dImg, 0.16));

  // Two hand-written-style caption strokes in the wide lower margin.
  float cap1 = max(abs(card.x) - 0.34, abs(card.y + 0.74) - 0.020);
  float cap2 = max(abs(card.x - 0.10) - 0.22, abs(card.y + 0.84) - 0.018);
  paintCard = mix(paintCard, mix(c2, c1, 0.35), fillw(min(cap1, cap2), 0.14));
  // Bright curled paper edge along the lifting bottom lip, with a soft crease shadow above it.
  float lipBand = smoothstep(0.0, 0.10, card.y + 1.0) * (1.0 - smoothstep(0.10, 0.30, card.y + 1.0));
  float creaseShadow = smoothstep(0.10, 0.30, card.y + 1.0) * (1.0 - smoothstep(0.30, 0.52, card.y + 1.0));
  paintCard = mix(paintCard, mix(paintCard, c2, 0.45), 0.40 * creaseShadow * (0.4 + 0.6 * gust) * smoothstep(0.0, 0.5, p_lift));
  paintCard = mix(paintCard, mix(c0, c1, 0.18), 0.72 * lipBand);

  // Two wooden clothespins gripping the top edge, with the line passing between their jaws.
  vec2 pg = vec2(abs(q.x) - 0.40, q.y);
  float hw = 0.085 + 0.018 * smoothstep(0.62, 0.98, pg.y);
  float dPeg = sdRoundedBox(vec2(pg.x, pg.y - 0.72), vec2(hw, 0.265), 0.038);
  float woodSide = smoothstep(-0.04, 0.04, pg.x);
  float grain = sin(pg.y * 34.0 + pg.x * 12.0) * 0.5 + 0.5;
  vec3 wood = mix(mix(c2, c0, 0.34), c2, woodSide);
  wood = mix(wood, c1, 0.18 * grain);
  wood = mix(wood, mix(c2, c1, 0.35), 0.55 * smoothstep(0.05, 0.10, pg.x));
  float seam = max(abs(pg.x) - 0.013, abs(pg.y - 0.54) - 0.085);
  wood = mix(wood, mix(c2, c0, 0.12), 0.85 * fillw(seam, 0.08));
  float notch = max(abs(pg.x) - 0.012, abs(pg.y - 0.93) - 0.050);
  wood = mix(wood, mix(c2, c0, 0.12), 0.80 * fillw(notch, 0.08));
  float coil = abs(length(vec2(pg.x, pg.y - 0.68)) - 0.068) - 0.019;
  vec3 pegPaint = mix(wood, mix(c0, c1, 0.30), fillw(coil, 0.13));

  vec3 colCard = inked(paintCard, dCard);
  vec3 colPeg = inked(pegPaint, dPeg * 1.9);
  vec3 paint = mix(colCard, colPeg, fillw(dPeg, 0.14));
  return vec4(paint, fill(min(dCard, dPeg)));
}`,
});

/** A soft oval contact shadow pooled on the ground below a pegged photo. */
export const photoShade = defineShape({
  name: 'pegged-photo-shade',
  about: 'A soft oval contact shadow on the ground under a pegged photo.',
  params: { soft: 0.85 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv * vec2(1.0, 0.86));
  float d = r - 0.86;
  float a = fill(d) * (1.0 - p_soft * 0.38 * smoothstep(0.30, 0.86, r));
  vec3 col = mix(c1, c0, smoothstep(0.0, 0.85, r));
  return vec4(col, a);
}`,
});
