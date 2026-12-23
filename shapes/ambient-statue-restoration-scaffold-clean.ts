// Custom shapes for ambient.statue-restoration-scaffold-clean: a tall swaying multi-tier timber restoration scaffold
// with exposed lower X-bracing and rope lashings, and a loose restoration tarp hanging from the upper rail that bellies
// outward and ripples in harbour gusts.
import { defineShape } from '../core/define.ts';

/** Multi-tier timber restoration scaffold tower with vertical poles, decks, exposed diagonal X-bracing and rope lashings. */
export const scaffoldFrame = defineShape({
  name: 'scaffold-frame',
  about: 'A timber restoration scaffold tower with poles, deck planks, lower X-bracing, rope lashings and a work lamp.',
  params: { sway: 0, lamp: 0.8, bloom: 0.5 },
  glsl: `float sdSeg(vec2 p, vec2 a, vec2 b, float r) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - r;
}

vec4 shape(vec2 uv) {
  float flatMode = step(EDGE, 0.2);

  // Subtle horizontal shear as the timber poles lean and creak against their bracing.
  vec2 p = uv;
  p.x -= p_sway * (uv.y + 0.68) * 0.10;

  // Twin vertical timber poles projecting above the top rail and resting on footing blocks.
  float dLeft = sdSeg(p, vec2(-0.48, -0.68), vec2(-0.48, 0.66), 0.048);
  float dRight = sdSeg(p, vec2(0.48, -0.68), vec2(0.48, 0.66), 0.048);
  float dPoles = min(dLeft, dRight);

  // Top tie rail, middle conservator plank deck, and stout lower footing beam.
  float dTop = sdSeg(p, vec2(-0.62, 0.52), vec2(0.62, 0.52), 0.038);
  float dMid = sdSeg(p, vec2(-0.60, -0.14), vec2(0.60, -0.14), 0.042);
  float dBot = sdSeg(p, vec2(-0.64, -0.60), vec2(0.64, -0.60), 0.044);
  float dPlanks = min(min(dTop, dMid), dBot);

  // Exposed lower-bay diagonal timber X-bracing clearly visible below the hanging tarp, plus upper cross-brace.
  float dLowB1 = sdSeg(p, vec2(-0.46, -0.58), vec2(0.46, -0.16), 0.032);
  float dLowB2 = sdSeg(p, vec2(0.46, -0.58), vec2(-0.46, -0.16), 0.032);
  float dHiB1 = sdSeg(p, vec2(-0.46, -0.12), vec2(0.46, 0.50), 0.024);
  float dBraces = min(min(dLowB1, dLowB2), dHiB1);

  // Knotted rope lashings at all six pole-and-plank joints.
  vec2 j = vec2(abs(p.x) - 0.48, p.y);
  float dLashTop = length(j - vec2(0.0, 0.52)) - 0.072;
  float dLashMid = length(j - vec2(0.0, -0.14)) - 0.070;
  float dLashBot = length(j - vec2(0.0, -0.60)) - 0.072;
  float dLash = min(min(dLashTop, dLashMid), dLashBot);

  // Hanging restoration work-lamp clipped to the top-right timber pole overhang.
  float dLamp = length(p - vec2(0.58, 0.44)) - 0.062;

  float dWood = min(min(dPoles, dPlanks), dBraces);
  float dAll = min(min(dWood, dLash), dLamp);

  // Paint roles: c0 timber frame (secondary), c1 rope lashings & hanging lamp (accent), c2 sunlit plank bevels (primary).
  float woodGrain = 0.5 + 0.5 * sin(p.y * 44.0 + p.x * 14.0);
  float topLight = smoothstep(-0.35, 0.55, p.y) * (0.24 + 0.30 * clamp(p_lamp, 0.0, 1.5));
  vec3 woodCol = mix(c0, c2, clamp(topLight + woodGrain * 0.14, 0.0, 0.58));

  float lashMask = 1.0 - smoothstep(-0.015, 0.015, dLash);
  float lampMask = 1.0 - smoothstep(-0.015, 0.015, dLamp);
  vec3 col = mix(woodCol, c1, max(lashMask * 0.92, lampMask));
  col = mix(col, c2, lampMask * 0.42);

  float body = fillw(dAll, 0.18);
  float lampHalo = EDGE * 0.56 * p_bloom * clamp(p_lamp, 0.0, 1.5) * halo(max(dLamp, 0.0), 0.16);
  float softRim = EDGE * 0.22 * p_bloom * halo(max(dAll, 0.0), 0.07);
  float alpha = mix(max(body, max(lampHalo, softRim)), body, flatMode);
  float inkD = dAll * 1.4;
  return vec4(inked(col, inkD), alpha);
}`,
});

/** Loose restoration tarp hung from the upper scaffold rail whose lower hem bellies freely over the exposed lower bracing. */
export const scaffoldTarp = defineShape({
  name: 'scaffold-tarp',
  about: 'A hanging restoration tarp tied to the upper rail with travelling cloth folds and a billowing loose hem.',
  params: { phase: 0, slack: 0.75, gust: 1.0, sway: 0, bloom: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  float flatMode = step(EDGE, 0.2);
  float tau = 6.2831853;
  float ang = p_phase * tau;

  // Match the scaffold pole shear so the top rail grommets stay locked to the swaying timber frame.
  vec2 sp = uv;
  sp.x -= p_sway * (uv.y + 0.68) * 0.10;

  // Cloth hangs from the top timber rail (y = 0.50) down to the mid-deck hem (y = -0.18), leaving lower bracing exposed.
  float hang = clamp((0.50 - sp.y) / 0.68, 0.0, 1.0);
  float bellyEnv = sin(hang * 3.14159) * 0.65 + hang * 0.68;

  // Seamless periodic harbour gust wave travelling down and across the loose tarp fabric.
  float gustPulse = 0.52 + 0.48 * sin(ang);
  float wave1 = sin(sp.y * 8.4 - ang + sp.x * 2.6);
  float wave2 = sin(sp.y * 15.0 - ang * 2.0 - sp.x * 4.0);
  float driftX = (0.03 + 0.115 * p_gust * gustPulse) * p_slack * bellyEnv + 0.032 * p_gust * hang * wave1;
  float sagY = -0.052 * p_slack * (1.0 - min(1.0, (sp.x * sp.x) / 0.20)) * hang + 0.028 * p_gust * gustPulse * hang * hang;

  // Cloth-local signed distance box (comfortably inside [-0.68..0.68] even at max gust/slack).
  vec2 q = sp - vec2(driftX, 0.16 + sagY);
  float halfW = 0.435 - 0.03 * p_slack * sin(hang * 3.14159) * (0.4 + 0.6 * gustPulse);
  float halfH = 0.34;
  vec2 b = abs(q) - vec2(halfW, halfH);
  float dTarp = length(max(b, 0.0)) + min(max(b.x, b.y), 0.0) - 0.018;

  // Four top tie grommet rings pinned along the upper rail hem.
  float gx = abs(sp.x);
  float dGrom = min(length(vec2(gx - 0.37, sp.y - 0.48)), length(vec2(gx - 0.13, sp.y - 0.48))) - 0.034;

  // Travelling cloth fold shading: bright sunlit billow crests (c1) and crisp reinforced hem/seam ribs (c2).
  float fold = 0.5 + 0.5 * (0.68 * wave1 + 0.32 * wave2);
  float ridge = smoothstep(0.42, 0.86, fold) * (0.38 + 0.62 * hang) * clamp(0.42 + 0.58 * p_gust, 0.0, 1.35);
  float trough = (1.0 - smoothstep(0.14, 0.56, fold)) * (0.30 + 0.52 * hang);

  // Stitched reinforced hem border around the tarp perimeter + vertical woven seam bands.
  float hemBand = smoothstep(-0.072, -0.015, dTarp);
  float seamStripe = (1.0 - smoothstep(0.0, 0.022, abs(abs(q.x) - 0.21))) * (1.0 - hemBand) * 0.50;
  float gromMask = 1.0 - smoothstep(-0.012, 0.012, dGrom);

  // Paint roles: c0 main canvas (primary), c1 sunlit billowing crest highlight (core/primary), c2 stitched hem & fold shade (accent).
  vec3 col = mix(c0, c2, clamp(hemBand * 0.84 + trough * 0.44 + seamStripe, 0.0, 0.88));
  col = mix(col, c1, clamp(ridge * 0.64 + gromMask * 0.86, 0.0, 0.86));

  float body = fillw(dTarp, 0.18);
  float softHalo = EDGE * 0.36 * p_bloom * clamp(0.4 + 0.5 * p_gust, 0.0, 1.2) * halo(max(dTarp, 0.0), 0.09);
  float alpha = mix(max(body, softHalo), body, flatMode);
  return vec4(inked(col, dTarp), alpha);
}`,
});
