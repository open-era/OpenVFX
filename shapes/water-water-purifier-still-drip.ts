// Custom shapes for water.water-purifier-still-drip: cut-down dented oil drum on three bricks
// with crawling firebox light and condenser spout, plus the glowing scrap-wood firebox flames.
// All colours derive strictly from c0, c1, c2.
import { defineShape } from '../core/define.ts';

/**
 * Cut-down corrugated oil drum resting on three bricks, with hammered dents catching crawling
 * firebox light from below and a cooled lid rim + right-side condenser spout above.
 * c0: shaded drum & support bricks (secondary), c1: crawling firebox light (primary),
 * c2: steam-cooled lid rim, metallic highlight & condenser spout (accent).
 */
export const oilDrumStill = defineShape({
  name: 'still-oil-drum',
  about: 'A cut-down dented oil drum sitting on three bricks with crawling firebox light on its side and a side condenser spout.',
  params: {
    crawl: 1,
    dents: 1,
    flicker: 1,
    grate: 1,
    seed: 0.3,
  },
  glsl: `float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

float sdSegment(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 0.0001), 0.0, 1.0);
  return length(pa - ba * h);
}

vec4 shape(vec2 uv) {
  float ph1 = U * 6.2831853;
  float ph2 = U * 12.5663706;
  float flk = clamp(p_flicker, 0.0, 2.0);
  float dentAmt = clamp(p_dents, 0.0, 2.0);

  // Three support bricks holding the drum over the firebox (left, recessed center-back, right).
  float dBrickL = sdRoundBox(uv - vec2(-0.44, -0.66), vec2(0.16, 0.12), 0.025);
  float dBrickR = sdRoundBox(uv - vec2(0.44, -0.66), vec2(0.16, 0.12), 0.025);
  float dBrickC = sdRoundBox(uv - vec2(0.0, -0.62), vec2(0.15, 0.09), 0.02);
  float dBricks = min(min(dBrickL, dBrickR), dBrickC);

  // Cut-down oil drum body with subtle hammered side dents and cylinder perspective bow.
  float sideDent = dentAmt * 0.048 * (vnoise(vec2(uv.y * 5.6 + p_seed * 9.0, sign(uv.x) * 3.1)) - 0.5);
  float cylBow = 0.045 * (1.0 - clamp((uv.x / 0.6) * (uv.x / 0.6), 0.0, 1.0));
  vec2 drumP = vec2(uv.x, uv.y + cylBow * 0.45);
  float dDrum = sdRoundBox(drumP - vec2(0.0, -0.02), vec2(0.58 + sideDent, 0.52), 0.055);

  // Clamped top lid rim + slight dome cap.
  float dLid = sdRoundBox(uv - vec2(0.0, 0.50 - cylBow * 0.35), vec2(0.62, 0.075), 0.035);
  // Side condenser spout emerging from upper right and tilting down toward the drip point (+0.86, +0.20).
  float dSpout = sdSegment(uv, vec2(0.54, 0.38), vec2(0.86, 0.22)) - 0.052;
  float dSpoutTip = sdRoundBox(uv - vec2(0.86, 0.20), vec2(0.045, 0.055), 0.02);
  float dPipe = min(dSpout, dSpoutTip);

  // Combined metal & brick silhouette (bricks + drum + lid + spout).
  float dMetal = min(min(dDrum, dLid), dPipe);
  float dAll = min(dMetal, dBricks);

  // Surface detail on the drum: two horizontal rolling ribs + hammered dent shading field.
  float rib1 = exp(-pow(abs((uv.y + 0.18 + cylBow * 0.35) / 0.045), 2.0));
  float rib2 = exp(-pow(abs((uv.y - 0.17 + cylBow * 0.35) / 0.045), 2.0));
  float ribs = clamp(rib1 + rib2, 0.0, 1.0);
  float dentField = vnoise(vec2(uv.x * 5.4 + p_seed * 11.3, uv.y * 6.0 - p_seed * 4.7));
  float dentRidge = smoothstep(0.4, 0.78, dentField) * dentAmt * 0.72;
  float dentPit = (1.0 - smoothstep(0.18, 0.5, dentField)) * dentAmt * 0.52;

  // Crawling firelight climbing up the dented drum side from the firebox below.
  float crawlWave = 0.5 + 0.5 * sin(ph1 - uv.y * 5.5 + uv.x * 3.8 + dentField * 3.4);
  float crawlFast = 0.5 + 0.5 * cos(ph2 - uv.y * 8.2 - uv.x * 4.5);
  float lick = 1.0 + flk * (0.28 * (crawlWave - 0.5) + 0.14 * (crawlFast - 0.5));
  float climbMax = -0.54 + clamp(0.42 + 0.56 * p_crawl, 0.2, 1.35) * lick;
  float crawlMask = 1.0 - smoothstep(-0.52, climbMax, uv.y - dentRidge * 0.24 - ribs * 0.08);
  // Stronger warm light near the bottom centre and along hammered ridges/ribs catching upward light.
  float bottomGlow = (1.0 - smoothstep(-0.56, -0.05, uv.y)) * (1.0 - 0.38 * abs(uv.x));
  float lightCatch = clamp(crawlMask * (0.65 + 0.55 * dentRidge + 0.35 * ribs) + bottomGlow * 0.45 * clamp(p_grate, 0.0, 1.8), 0.0, 1.35);

  // Cylinder shading (brighter front-left curvature, deeper sides).
  float cylShade = 0.72 + 0.28 * cos(clamp(uv.x / 0.62, -1.0, 1.0) * 1.45);
  vec3 greyC0 = vec3(dot(c0, VFX_LUMA));
  vec3 steelBase = mix(greyC0, c0, 0.55) * (0.52 * cylShade);
  vec3 brickBase = mix(greyC0, c0, 0.62) * 0.46;

  // Bricks: shaded outer masonry with warm fire-facing inner edges facing the firebox.
  float brickInner = 1.0 - smoothstep(0.24, 0.54, abs(uv.x));
  vec3 brickRgb = mix(brickBase, mix(c0, c1, 0.65), brickInner * clamp(0.35 + 0.65 * p_grate, 0.0, 1.1));
  brickRgb = inked(brickRgb, dBricks);

  // Drum wall: dark dented steel warmed from below by crawling c0/c1 firelight, cooling to c2 sheen near lid.
  float upperBand = smoothstep(0.05, 0.48, uv.y);
  vec3 drumRgb = mix(steelBase * (1.0 - 0.3 * dentPit), mix(c0, c2, 0.68) * (0.78 * cylShade), upperBand * 0.72);
  drumRgb = mix(drumRgb, c0, clamp(lightCatch * 0.78, 0.0, 0.92));
  drumRgb = mix(drumRgb, c1, smoothstep(0.22, 0.95, lightCatch) * clamp(0.35 + 0.65 * p_crawl, 0.0, 1.0));
  // Subtle metallic highlight along upper rib & steam-cooled shoulder.
  drumRgb = mix(drumRgb, c2, ribs * (0.28 + 0.35 * upperBand));

  // Lid & condenser spout: cool c2 metallic cap & spout catching condensed moisture sheen.
  float lidMask = fillw(min(dLid, dPipe), 0.35);
  vec3 lidRgb = mix(c2 * 0.78, c2 * 1.08, 0.5 + 0.5 * smoothstep(0.46, 0.56, uv.y) + 0.35 * step(0.55, uv.x));
  vec3 metalRgb = mix(drumRgb, lidRgb, lidMask);
  metalRgb = inked(metalRgb, dMetal);

  float brickFill = fillw(dBricks, 0.45);
  float metalFill = fillw(dMetal, 0.55);
  float body = max(brickFill, metalFill);
  vec3 rgb = mix(brickRgb, metalRgb, metalFill);

  // Soft crawling firelight halo hugging the lower drum & bricks on soft themes.
  float rimGlow = EDGE * clamp(p_crawl * 0.6 + p_grate * 0.4, 0.0, 1.6) * 0.36
    * halo(max(dAll, 0.0), 0.16) * (1.0 - smoothstep(-0.2, 0.42, uv.y))
    * (1.0 - smoothstep(0.84, 0.99, max(abs(uv.x), abs(uv.y))));
  float cover = max(body, rimGlow);
  vec3 outRgb = mix(c1, rgb, clamp(body / max(cover, 0.0001), 0.0, 1.0));
  return vec4(outRgb, cover);
}`,
});

/**
 * Low scrap-wood firebox grate and licking flames nestled between the three support bricks
 * beneath the oil drum.
 * c0: deep grate embers & outer flames (secondary), c1: bright firebox flames (primary), c2: hot heart (core).
 */
export const stillFirebox = defineShape({
  name: 'still-firebox-flames',
  about: 'A glowing grate of scrap wood and licking low flames tucked beneath an oil drum still.',
  params: {
    height: 0.78,
    grate: 1,
    flicker: 1,
    seed: 0.2,
  },
  glsl: `float sminBox(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 0.0001), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

vec4 shape(vec2 uv) {
  float ph1 = U * 6.2831853;
  float ph2 = U * 12.5663706;
  float flk = clamp(p_flicker, 0.0, 2.0);
  float yBase = -0.68;

  // Scrap-wood coal bed and glowing grate slats packed between the bricks.
  vec2 bedP = vec2(uv.x, (uv.y - (-0.64)) * 2.1);
  float dBed = length(max(abs(bedP) - vec2(0.52, 0.18), 0.0)) + min(max(abs(bedP.x) - 0.52, abs(bedP.y) - 0.18), 0.0) - 0.06;
  float slat = 0.72 + 0.28 * sin(uv.x * 26.0 + p_seed * 6.283);

  // Four licking flame tongues rising from the grate, with outer licks curling gently outward around the drum bottom.
  float dFlame = 10.0;
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    float bx = (i == 0) ? -0.14 : ((i == 1) ? 0.14 : ((i == 2) ? -0.44 : 0.44));
    float th = (i < 2) ? 0.85 : 0.96;
    float tw = (i < 2) ? 0.24 : 0.16;
    float curl = (i == 2) ? -0.16 : ((i == 3) ? 0.16 : 0.0);

    float bob = 1.0 + flk * (0.18 * sin(ph1 + fi * 2.1 + p_seed * 6.283) + 0.08 * cos(ph2 - fi * 1.7));
    float len = max(0.05, 0.95 * p_height * th * bob);
    float ht = clamp((uv.y - yBase) / len, 0.0, 1.0);
    float sway = curl * ht * ht + flk * (0.11 * sin(ph1 + fi * 1.9 - ht * 5.2 + p_seed * 6.283)
      + 0.05 * sin(ph2 - fi * 1.5 - ht * 8.0)) * pow(max(ht, 0.0001), 0.8);

    float belly = 0.52 + 0.78 * sin(ht * 3.14159265);
    float prof = max(0.01, tw * pow(max(1.0 - ht, 0.0001), 0.72) * belly);
    float roundR = min(prof * 0.4, 0.04);
    float dx = abs(uv.x - (bx + sway)) - (prof - roundR);
    float dy = max(yBase - uv.y, uv.y - (yBase + len)) + roundR;
    float dT = length(max(vec2(dx, dy), 0.0)) + min(max(dx, dy), 0.0) - roundR;
    dFlame = (i == 0) ? dT : sminBox(dFlame, dT, 0.07);
  }

  float dAll = sminBox(dBed, dFlame, 0.06);
  float hNorm = clamp((uv.y - yBase) / max(0.95 * p_height, 0.08), 0.0, 1.0);
  float bandSoft = mix(0.012, 0.09, EDGE);
  float midCut = -0.055 - 0.04 * hNorm;
  float coreCut = -0.105 - 0.09 * hNorm;
  float midMask = 1.0 - smoothstep(midCut - bandSoft, midCut + bandSoft, dAll);
  float coreMask = (1.0 - smoothstep(coreCut - bandSoft, coreCut + bandSoft, dAll)) * (1.0 - smoothstep(0.28, 0.58, hNorm));

  float breath = 0.85 + 0.15 * sin(ph1 + uv.x * 4.0) * clamp(flk, 0.0, 1.5);
  float grateBoost = clamp(p_grate * breath, 0.25, 1.8);
  vec3 rgb = mix(c0 * (0.85 + 0.25 * slat), c1, clamp(midMask * (0.7 + 0.3 * grateBoost), 0.0, 1.0));
  rgb = mix(rgb, c2, clamp(coreMask * grateBoost, 0.0, 1.0));
  rgb = inked(rgb, dAll);

  float body = fillw(dAll, 0.55);
  float edgeFade = 1.0 - smoothstep(0.84, 0.99, max(abs(uv.x), abs(uv.y)));
  float glowA = EDGE * clamp(0.45 * grateBoost, 0.0, 0.72) * halo(max(dAll, 0.0), 0.22) * edgeFade;
  float cover = max(body, glowA);
  vec3 outRgb = mix(c1, rgb, clamp(body / max(cover, 0.0001), 0.0, 1.0));
  return vec4(outRgb, cover);
}`,
});
