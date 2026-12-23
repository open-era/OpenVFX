// Shapes for smoke.crop-duster-spray-arc: a bold side-profile crop duster aircraft with spinning
// propeller, landing wheels and belly spray boom, plus a swaying wheat field catching prop wash and mist.
import { defineShape } from '../core/define.ts';

/**
 * Side-profile low-wing crop duster plane facing +x, with stout hopper nose, raised greenhouse
 * cockpit, tall vertical tail fin, under-wing landing gear & spray boom, and spinning propeller blur.
 * c0: main fuselage & tail (primary), c1: nose cowl, wing underside & spray rig (secondary), c2: cockpit glass, stripe & prop glint (accent).
 */
export const cropDusterPlane = defineShape({
  name: 'smoke-crop-duster-plane',
  about: 'A bold side-profile crop duster aircraft facing +x with tail fin, canopy, landing gear, spray boom and spinning propeller.',
  params: { prop: 0.5, bloom: 0.52 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  // 28% inner padding so tail fin, propeller blur, landing gear and soft halo stay well inside the quad border.
  vec2 q = vec2(uv.x * ASPECT, uv.y) * 1.28;

  // Tapered sturdy fuselage from tail (-0.82 * ASPECT) to blunt radial-engine nose (+0.66 * ASPECT).
  float xTail = -0.82 * ASPECT;
  float xNose = 0.66 * ASPECT;
  float xT = clamp((q.x - xTail) / max(xNose - xTail, 0.2), 0.0, 1.0);
  float fuseHalfH = mix(0.11, 0.28, pow(xT, 0.52)) * (1.0 - 0.10 * smoothstep(0.84, 1.0, xT));
  float fuseY = mix(0.08, -0.02, xT);
  vec2 fD = abs(vec2(q.x - 0.5 * (xTail + xNose), q.y - fuseY)) - vec2(0.5 * (xNose - xTail), fuseHalfH) + vec2(0.06);
  float dFuse = length(max(fD, 0.0)) + min(max(fD.x, fD.y), 0.0) - 0.06;

  // Tall swept vertical tail fin at rear left.
  vec2 tailP = vec2(q.x - (xTail + 0.22), q.y - 0.30);
  vec2 tD = abs(vec2(tailP.x + tailP.y * 0.30, tailP.y)) - vec2(0.20, 0.32) + vec2(0.05);
  float dTail = length(max(tD, 0.0)) + min(max(tD.x, tD.y), 0.0) - 0.05;

  // Raised greenhouse cockpit canopy behind the long ag-plane chemical hopper.
  vec2 cabP = vec2(q.x - (-0.08 * ASPECT), q.y - 0.28);
  vec2 cD = abs(vec2(cabP.x + cabP.y * 0.24, cabP.y)) - vec2(0.28, 0.17) + vec2(0.05);
  float dCab = length(max(cD, 0.0)) + min(max(cD.x, cD.y), 0.0) - 0.05;

  // Bold low-mounted wing chord + under-belly spray boom & fixed wheel.
  vec2 wingP = vec2(q.x - 0.10 * ASPECT, q.y - (-0.22));
  vec2 wD = abs(wingP) - vec2(0.38, 0.095) + vec2(0.03);
  float dWing = length(max(wD, 0.0)) + min(max(wD.x, wD.y), 0.0) - 0.03;

  vec2 boomP = vec2(q.x - (-0.16 * ASPECT), q.y - (-0.36));
  vec2 bD = abs(boomP) - vec2(0.30, 0.055) + vec2(0.02);
  float dBoom = length(max(bD, 0.0)) + min(max(bD.x, bD.y), 0.0) - 0.02;

  float dWheel = length(q - vec2(0.34 * ASPECT, -0.38)) - 0.11;

  // Spinning nose propeller disc at +0.76 * ASPECT.
  vec2 propP = vec2(q.x - (xNose + 0.12), q.y - (-0.02));
  float propPulse = 0.76 + 0.24 * sin(p_prop * 42.0);
  vec2 pD = abs(propP) - vec2(0.065, 0.44 * propPulse) + vec2(0.03);
  float dProp = length(max(pD, 0.0)) + min(max(pD.x, pD.y), 0.0) - 0.03;

  float dBody = min(min(dFuse, dTail), min(dCab, min(min(dWing, dBoom), dWheel)));
  float d = min(dBody, dProp);

  // Colour zones: bright c0 fuselage/tail/wing, c1 nose cowl/wheel/spray boom, c2 canopy glass, trim stripe & prop.
  float noseMask = smoothstep(xNose - 0.24, xNose - 0.14, q.x);
  float bellyMask = (1.0 - smoothstep(-0.28, -0.12, q.y));
  float rigMask = 1.0 - smoothstep(-0.01, 0.03, min(dBoom, dWheel));
  vec3 col = mix(c0, c1, clamp(max(max(noseMask * 0.78, bellyMask * 0.34), rigMask * 0.88), 0.0, 1.0));

  float cabMask = (1.0 - smoothstep(-0.02, 0.03, dCab)) * smoothstep(0.12, 0.22, q.y);
  float stripeMask = (1.0 - smoothstep(0.03, 0.075, abs(q.y - fuseY))) * smoothstep(xTail + 0.15, xTail + 0.38, q.x) * (1.0 - noseMask);
  float propMask = 1.0 - smoothstep(-0.01, 0.03, dProp);
  col = mix(col, c2, clamp(max(max(cabMask * 0.92, stripeMask * 0.78), propMask * 0.90), 0.0, 1.0));

  float dUv = d / 1.28;
  float a = max(fill(dUv), EDGE * 0.35 * p_bloom * halo(max(dUv, 0.0), 0.13));
  return vec4(inked(col, dUv), a);
}`,
});

/**
 * Low-horizon waving wheat field stretching across the lower frame: rich layered grain stalks
 * that bend slightly under the plane's passing prop-wash and take on a pale mist sheen along the tips.
 * c0: deep lower stalks (secondary), c1: sunlit upper wheat heads (primary), c2: settled mist sheen (accent).
 */
export const wheatField = defineShape({
  name: 'smoke-crop-duster-wheat-field',
  about: 'A row of swaying wheat stalks along the lower horizon that bends under prop wash and catches settling mist.',
  params: { washX: 0, sway: 0.4, mist: 0.5, bloom: 0.4 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  // 24% inner padding so swaying wheat tips never clip the quad border.
  vec2 q = vec2(uv.x * ASPECT, uv.y) * 1.24;
  float halfW = ASPECT * 0.88;
  float xNorm = clamp(abs(q.x) / max(halfW, 0.2), 0.0, 1.0);

  // Prop-wash trough moving along the field directly beneath the passing aircraft.
  float dxWash = (q.x / max(halfW, 0.2)) - p_washX;
  float washDip = exp(-pow(abs(dxWash / 0.28), 2.0)) * 0.18;

  // Organic fine swaying wheat-head skyline across the top of the field.
  float stalkFreq = 26.0;
  float seedOff = fract(SEED * 7.7) * 10.0;
  float bend = sin(q.x * 2.1 + p_sway * 5.0) * 0.06 + dxWash * exp(-pow(abs(dxWash / 0.36), 2.0)) * 0.16;
  float xS = q.x + bend * smoothstep(-0.68, 0.55, q.y);
  float stalkWave = 0.5 + 0.5 * sin(xS * stalkFreq + seedOff);
  float stalkFine = 0.5 + 0.5 * sin(xS * 41.0 + seedOff * 1.7);
  float tuft = (vnoise(vec2(xS * 6.5 + seedOff, 2.1)) - 0.5) * 0.20 + stalkWave * 0.11 + stalkFine * 0.06;

  // Softly tapered field ends so the crop strip sits naturally on the ground.
  float edgeTaper = 1.0 - 0.30 * xNorm * xNorm * xNorm;
  float topY = (0.42 + tuft - washDip) * edgeTaper;
  float botY = -0.68;
  float midY = 0.5 * (topY + botY);
  float halfH = max(0.5 * (topY - botY), 0.06);

  vec2 bD = abs(vec2(q.x, q.y - midY)) - vec2(halfW, halfH) + vec2(0.06);
  float d = length(max(bD, 0.0)) + min(max(bD.x, bD.y), 0.0) - 0.06;

  // Vertical stalk striping + golden grain head shading from c0 (lower stalks) to c1 (sunlit tops).
  float yFrac = clamp((q.y - botY) / max(topY - botY, 0.1), 0.0, 1.0);
  float stalkRib = 0.5 + 0.5 * sin(xS * stalkFreq * 1.15 + seedOff);
  vec3 col = mix(c0, c1, clamp(yFrac * 0.78 + stalkRib * 0.26 * yFrac, 0.0, 1.0));

  // Settling spray mist veil brightening the upper wheat crests in c2 (accent).
  float mistRim = smoothstep(0.50, 0.98, yFrac) * clamp(p_mist, 0.0, 1.2) * (0.65 + 0.35 * stalkRib);
  col = mix(col, c2, clamp(mistRim * 0.78, 0.0, 0.86));

  float dUv = d / 1.24;
  float a = max(fill(dUv), EDGE * 0.28 * p_bloom * halo(max(dUv, 0.0), 0.12));
  return vec4(inked(col, dUv), a);
}`,
});
