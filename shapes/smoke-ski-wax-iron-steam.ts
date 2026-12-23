// Shapes for smoke.ski-wax-iron-steam: hanging workshop pendant lamp, pine ski-tuning bench with wax tins, and gliding waxing iron.
import { defineShape } from '../core/define.ts';

/**
 * Hanging enamel ski-workshop pendant shade lamp casting a warm downward light cone onto the bench below.
 * c0 is the enamel lamp shade & cord, c1 the glowing warm bulb & downward light cone, and c2 the hot filament core.
 */
export const pendantLamp = defineShape({
  name: 'pendant-lamp',
  about: 'A hanging enamel workshop pendant lamp with a cord, glowing bulb and warm downward cone.',
  params: {
    warmth: 0.9,
    shadow: 0.65,
    cone: 0.85,
    bloom: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  // Hanging cord descending from top edge into the enamel bell shade (shade sits in upper half so cone fades seamlessly below).
  vec2 cordQ = vec2(abs(uv.x) - 0.03, max(0.62 - uv.y, uv.y - 0.98));
  float dCord = length(max(cordQ, vec2(0.0))) + min(max(cordQ.x, cordQ.y), 0.0);

  // Flared industrial enamel dome shade centered near y = 0.42.
  float shadeT = clamp((0.66 - uv.y) / 0.38, 0.0, 1.0);
  float shadeHalfW = mix(0.14, 0.54, pow(shadeT, 0.7));
  float dShadeX = abs(uv.x) - shadeHalfW;
  float dShadeY = max(uv.y - 0.66, 0.28 - uv.y);
  float dShade = length(max(vec2(dShadeX, dShadeY), vec2(0.0))) + min(max(dShadeX, dShadeY), 0.0) - 0.024;

  // Warm tungsten bulb peeking below the shade lip.
  float dBulb = length((uv - vec2(0.0, 0.22)) * vec2(1.0, 1.15)) - 0.135;

  float dBody = min(min(dCord, dShade), dBulb);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float keep = step(0.6 * px, 0.22);

  float solidCord = fill(dCord);
  float solidShade = fill(dShade);
  float solidBulb = fill(dBulb);
  float solid = max(max(solidCord, solidShade), solidBulb);

  // Continuous downward warm light cone fanning smoothly from beneath the lamp lip to zero well inside quad bounds.
  float coneY = clamp((0.28 - uv.y) / 1.2, 0.0, 1.0);
  float coneHalfW = mix(0.42, 0.94, coneY) * clamp(p_cone, 0.5, 1.25);
  float inConeX = 1.0 - smoothstep(coneHalfW * 0.36, coneHalfW, abs(uv.x));
  float inConeY = (1.0 - smoothstep(0.16, 0.32, uv.y)) * smoothstep(-0.96, -0.18, uv.y);
  float coneGlow = EDGE * p_bloom * clamp(p_warmth, 0.25, 1.4) * 0.42 * inConeX * inConeY * (1.0 - smoothstep(0.84, 1.0, abs(uv.x)));
  float bulbHalo = EDGE * p_bloom * clamp(p_warmth, 0.25, 1.4) * 0.56 * halo(max(dBulb, 0.0), 0.3) * (1.0 - smoothstep(0.82, 1.0, length(uv - vec2(0.0, 0.18))));
  float glowMask = max(coneGlow, bulbHalo);
  float cover = max(solid, glowMask) * keep;

  // Shade lighting: enamel exterior deepened by shadowDepth, warm underside lip catching bulb glow.
  float shadowAmt = clamp(p_shadow, 0.1, 1.25);
  float sideShade = smoothstep(0.0, max(shadeHalfW, 0.12), abs(uv.x));
  float domeDark = clamp(1.0 - shadowAmt * (0.24 + 0.34 * sideShade), 0.32, 1.0);
  vec3 shadeRgb = c0 * domeDark;
  float lipWarm = (1.0 - smoothstep(0.26, 0.42, uv.y)) * (1.0 - 0.5 * sideShade) * clamp(p_warmth, 0.3, 1.35);
  shadeRgb = mix(shadeRgb, c1, clamp(lipWarm * (0.42 + 0.34 * EDGE), 0.0, 1.0));
  float domeGlint = 1.0 - smoothstep(0.0, 0.14, length(uv - vec2(-0.18, 0.48)));
  shadeRgb = mix(shadeRgb, c2, domeGlint * 0.38);

  // Bulb & hot filament core.
  float bulbCore = 1.0 - smoothstep(0.0, 0.1, length(uv - vec2(0.0, 0.23)));
  vec3 bulbRgb = mix(c1, c2, clamp(bulbCore * (0.55 + 0.35 * EDGE) * clamp(p_warmth, 0.4, 1.3), 0.0, 1.0));

  vec3 body = shadeRgb;
  body = mix(body, bulbRgb, (1.0 - smoothstep(-0.015, 0.015, dBulb)) * (1.0 - (1.0 - smoothstep(-0.01, 0.01, dShade))));

  vec3 inkedBody = inked(body, dBody);
  vec3 outRgb = mix(c1, inkedBody, clamp(solid / max(cover, 0.0001), 0.0, 1.0));
  return vec4(outRgb, cover);
}`,
});

/**
 * Long pine ski-tuning workbench with upturned ski base on vise blocks and three wall-shelf wax tins catching warm sheen.
 * c0 is the pine bench timber & shadows, c1 the warm spreading lamp pool across the wood, and c2 the gleaming wax tins & ski base.
 */
export const waxBench = defineShape({
  name: 'wax-bench',
  about: 'A long pine ski workshop workbench with a clamped ski silhouette and gleaming wax tins.',
  params: {
    warmth: 0.9,
    shadow: 0.65,
    span: 0.88,
    bloom: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float halfW = clamp(p_span, 0.52, 0.94);

  // Thick pine bench plank spanning horizontally across the lower half.
  vec2 plankQ = abs(uv - vec2(0.0, -0.18)) - vec2(halfW, 0.22);
  float dPlank = length(max(plankQ, vec2(0.0))) + min(max(plankQ.x, plankQ.y), 0.0) - 0.03;

  // Under-bench apron shadow rail & sturdy vise legs at left/right thirds.
  vec2 apronQ = abs(uv - vec2(0.0, -0.48)) - vec2(halfW * 0.86, 0.1);
  float dApron = length(max(apronQ, vec2(0.0))) + min(max(apronQ.x, apronQ.y), 0.0);
  float legX = abs(abs(uv.x) - halfW * 0.68) - 0.075;
  float legY = max(uv.y + 0.38, -0.82 - uv.y);
  float dLegs = length(max(vec2(legX, legY), vec2(0.0))) + min(max(legX, legY), 0.0);

  // Clamped ski profile resting atop the pine bench with a gentle upturned left tip.
  float tipLift = smoothstep(halfW * 0.46, halfW * 0.82, -uv.x) * 0.15;
  float skiY = 0.12 + tipLift;
  vec2 skiQ = vec2(abs(uv.x) - halfW * 0.82, abs(uv.y - skiY) - 0.056);
  float dSki = length(max(skiQ, vec2(0.0))) + min(max(skiQ.x, skiQ.y), 0.0) - 0.018;

  // Three cylindrical wax tins sitting on the back shelf rail catching the warm lamp sheen.
  float tinOff = halfW * 0.6;
  float dTinL = length(max(abs(uv - vec2(-tinOff, 0.48)) - vec2(0.115, 0.145), vec2(0.0))) - 0.024;
  float dTinC = length(max(abs(uv - vec2(0.0, 0.52)) - vec2(0.125, 0.16), vec2(0.0))) - 0.024;
  float dTinR = length(max(abs(uv - vec2(tinOff, 0.48)) - vec2(0.115, 0.145), vec2(0.0))) - 0.024;
  float dTins = min(min(dTinL, dTinC), dTinR);

  float dWood = min(min(dPlank, dApron), dLegs);
  float dAll = min(min(dWood, dSki), dTins);

  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float keep = step(0.6 * px, 0.12);
  float solid = fill(dAll);

  // Warm lamp bounce halo skimming along the bench top and wax tins (soft themes).
  float centerFall = 1.0 - smoothstep(0.0, halfW * 1.06, abs(uv.x));
  float sheenHalo = EDGE * p_bloom * clamp(p_warmth, 0.25, 1.4) * 0.44 * halo(max(min(dSki, dTins), 0.0), 0.22) * (0.35 + 0.65 * centerFall) * (1.0 - smoothstep(0.84, 1.0, max(abs(uv.x), abs(uv.y))));
  float cover = max(solid, sheenHalo) * keep;

  // Pine wood grain & warm central light pool spreading outward with warmth, flanked by cold workshop shadowDepth.
  float shadowAmt = clamp(p_shadow, 0.12, 1.25);
  float warmthAmt = clamp(p_warmth, 0.3, 1.4);
  float grain = 0.5 + 0.5 * sin(uv.y * 46.0 + 1.8 * sin(uv.x * 5.0));
  float flankDist = abs(uv.x) / max(halfW, 0.2);
  float underMask = (1.0 - smoothstep(-0.56, -0.22, uv.y));
  float shadowScale = clamp(1.0 - shadowAmt * (0.36 * flankDist * flankDist + 0.48 * underMask), 0.22, 1.0);

  // Spreading warm pool along the top of the pine bench.
  float poolSpan = clamp(0.45 + 0.44 * warmthAmt, 0.35, 1.05);
  float poolMask = (1.0 - smoothstep(poolSpan * 0.22, poolSpan, flankDist)) * smoothstep(-0.34, 0.02, uv.y);
  float flatPool = step(0.46, poolMask * warmthAmt);
  float woodLight = mix(flatPool, clamp(poolMask * (0.44 + 0.56 * warmthAmt), 0.0, 1.0), EDGE);
  vec3 woodCol = mix(c0 * (0.88 + 0.12 * grain) * shadowScale, c1, clamp(woodLight * 0.85, 0.0, 1.0));

  // Clamped ski base: sleek accent body catching bright warm sheen along the middle wax zone.
  float skiMask = (1.0 - smoothstep(-0.015, 0.015, dSki));
  float skiSheen = (1.0 - smoothstep(0.0, halfW * 0.62, abs(uv.x))) * smoothstep(skiY - 0.04, skiY + 0.06, uv.y);
  float flatSki = step(0.45, skiSheen * warmthAmt);
  vec3 skiCol = mix(c2 * clamp(1.0 - shadowAmt * 0.24 * flankDist, 0.48, 1.0), c1, mix(flatSki * 0.8, clamp(skiSheen * 0.65 * warmthAmt, 0.0, 1.0), EDGE));

  // Wall wax tins: gleaming metallic accent tins with a crisp warm top-lid amber sheen.
  float tinMask = (1.0 - smoothstep(-0.015, 0.015, dTins));
  float tinLid = smoothstep(0.46, 0.59, uv.y);
  vec3 tinCol = mix(c2 * clamp(1.0 - shadowAmt * 0.14, 0.68, 1.0), c1, clamp(tinLid * (0.52 + 0.42 * warmthAmt), 0.0, 1.0));

  vec3 body = woodCol;
  body = mix(body, skiCol, skiMask);
  body = mix(body, tinCol, tinMask);

  // Thinner ink line on the small wall tins and ski edge so their gleaming interiors stay clear in toon style.
  float inkD = min(dWood, min(dSki * 1.45, dTins * 1.55));
  vec3 inkedBody = inked(body, inkD);
  vec3 outRgb = mix(c2, inkedBody, clamp(solid / max(cover, 0.0001), 0.0, 1.0));
  return vec4(outRgb, cover);
}`,
});

/**
 * Heated ski-waxing flat iron gliding smoothly along the bench top with a glowing soleplate and rounded grip handle.
 * c0 is the iron body & handle, c1 the hot glowing soleplate & steam vents, and c2 the bright thermal glint.
 */
export const waxIron = defineShape({
  name: 'wax-iron',
  about: 'A heated ski-waxing iron with a glowing flat soleplate and rounded workshop handle.',
  params: {
    warmth: 0.9,
    bloom: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  // Flat heated soleplate resting along the bottom with a tapered front nose.
  vec2 soleQ = abs(uv - vec2(0.0, -0.34)) - vec2(0.68, 0.14);
  float dSole = length(max(soleQ, vec2(0.0))) + min(max(soleQ.x, soleQ.y), 0.0) - 0.04;

  // Tapered iron cowling body above the soleplate.
  float bodyT = clamp((uv.y + 0.22) / 0.36, 0.0, 1.0);
  float bodyHalfW = mix(0.62, 0.38, bodyT);
  float dCowlX = abs(uv.x - 0.04 * bodyT) - bodyHalfW;
  float dCowlY = max(uv.y - 0.15, -0.24 - uv.y);
  float dCowl = length(max(vec2(dCowlX, dCowlY), vec2(0.0))) + min(max(dCowlX, dCowlY), 0.0) - 0.03;

  // Arched workshop handle grip atop the cowling (hollow loop).
  vec2 hOuter = abs(uv - vec2(0.06, 0.28)) - vec2(0.38, 0.24);
  float dHOuter = length(max(hOuter, vec2(0.0))) + min(max(hOuter.x, hOuter.y), 0.0) - 0.05;
  vec2 hInner = abs(uv - vec2(0.06, 0.22)) - vec2(0.21, 0.11);
  float dHInner = length(max(hInner, vec2(0.0))) + min(max(hInner.x, hInner.y), 0.0) - 0.02;
  float dHandle = max(dHOuter, -dHInner);

  float dAll = min(min(dSole, dCowl), dHandle);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float keep = step(0.6 * px, 0.16);
  float solid = fill(dAll);

  // Warm sheen halo around the gliding iron and glowing soleplate (soft themes).
  float heatHalo = EDGE * p_bloom * clamp(p_warmth, 0.3, 1.4) * 0.62 * halo(max(dAll, 0.0), 0.3) * (1.0 - smoothstep(0.84, 1.0, max(abs(uv.x), abs(uv.y))));
  float cover = max(solid, heatHalo) * keep;

  // Iron body in c0 (accent), hot glowing soleplate rim in c1 (primary), thermal dial & glint in c2 (core).
  float isSole = (1.0 - smoothstep(-0.36, -0.24, uv.y));
  vec3 body = mix(c0, c1, clamp(isSole * (0.65 + 0.3 * clamp(p_warmth, 0.4, 1.3)), 0.0, 1.0));
  float dial = 1.0 - smoothstep(0.04, 0.095, length(uv - vec2(0.18, -0.04)));
  float soleHot = (1.0 - smoothstep(-0.47, -0.36, uv.y)) * (1.0 - smoothstep(0.0, 0.68, abs(uv.x)));
  body = mix(body, c2, clamp(max(dial * 0.85, soleHot * (0.45 + 0.3 * EDGE) * clamp(p_warmth, 0.4, 1.3)), 0.0, 1.0));

  vec3 inkedBody = inked(body, dAll);
  vec3 outRgb = mix(c0, inkedBody, clamp(solid / max(cover, 0.0001), 0.0, 1.0));
  return vec4(outRgb, cover);
}`,
});
