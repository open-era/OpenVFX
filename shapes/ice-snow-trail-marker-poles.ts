import { defineShape } from '../core/define.ts';

/**
 * Groomed alpine snowbank ridge running along the base of the trail marker poles.
 * Features a sculpted sloped snow crest (`slope` in quad-UV Y per quad-UV X),
 * corduroy grooming lines, and a sunlit snow reflection pool beneath the active marker pole.
 */
export const snowTrailBank = defineShape({
  name: 'snow-trail-bank',
  about: 'A sloped groomed snowbank ridge: c0 snow crest, c1 shaded dusk snow face, c2 sunlit reflection pool beneath the active marker pole.',
  params: {
    slope: 0,
    waveX: 0,
    glint: 0,
    solid: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float sl = p_slope;
  float wx = p_waveX;
  float gl = clamp(p_glint, 0.0, 1.0);
  float flatMode = step(0.5, p_solid);

  // Keep snowbank well inside [-0.72, 0.72] horizontally and vertically so halos and ink never clip the quad edge.
  float halfW = 0.70;
  float nx = clamp(uv.x / halfW, -1.0, 1.0);
  float endTaper = (1.0 - smoothstep(0.72, 1.0, abs(uv.x / halfW)));

  // Exact linear slope matching pole bases plus gentle sculpted snow-drift roll.
  float driftRoll = 0.055 * cos(nx * 3.14159) + 0.02 * cos(nx * 6.28318);
  float ridgeY = sl * uv.x + driftRoll;
  float bankThick = (0.44 + 0.06 * cos(nx * 3.14159)) * (0.42 + 0.58 * endTaper);
  float botY = ridgeY - bankThick;

  float dx = max(abs(uv.x) - halfW * 0.90, 0.0);
  float dy = max(uv.y - ridgeY, botY - uv.y);
  float dBank = length(vec2(dx, max(dy, 0.0))) + min(max(dx, dy), 0.0) - 0.045;

  float inBank = fill(dBank);
  float depth = clamp((ridgeY - uv.y) / max(bankThick, 0.08), 0.0, 1.0);

  // Crisp sunlit snow crust along the top crest (c0) over sculpted dusk-shaded snow face (c1).
  float crestBand = 1.0 - smoothstep(0.22, 0.42, depth);
  float corduroy = 0.5 + 0.5 * sin((uv.y - sl * uv.x) * 38.0);
  float grooveAmt = smoothstep(0.32, 0.50, depth) * (1.0 - smoothstep(0.84, 0.98, depth));

  // Warm sunlit snow reflection patch beneath whichever pole cap is currently glinting.
  float distToWave = abs(uv.x - wx);
  float snowPool = exp(-distToWave * distToWave * 22.0) * gl * (1.0 - smoothstep(0.0, 0.78, depth));

  vec3 bankCol = mix(c1, c0, crestBand * 0.58);
  if (PIXEL < 0.07) {
    bankCol = mix(bankCol, mix(c1, c0, 0.32), grooveAmt * corduroy * 0.34);
  }
  bankCol = mix(bankCol, mix(c2, c0, 0.32), clamp(snowPool * 0.88, 0.0, 1.0));

  vec3 col = inked(bankCol, dBank);
  float glowA = EDGE * (1.0 - flatMode) * (0.48 + 0.30 * snowPool) * halo(max(dBank, 0.0), 0.20);
  float outA = max(inBank, glowA);
  if (flatMode > 0.5) {
    outA = inBank;
  }
  return vec4(mix(mix(c1, c2, snowPool * 0.55), col, inBank), outA);
}`,
});

/**
 * Upright snow-trail marker pole with a planted snow cuff, banded cylindrical shaft,
 * bold high-vis slip-on plastic cap with collar seam, and a travelling afternoon-sun star glint.
 */
export const markerPole = defineShape({
  name: 'marker-pole',
  about: 'An upright trail marker pole: c0 lit shaft and snow rim, c1 shaded shaft and cuff, c2 high-vis plastic cap and travelling sun glint.',
  params: {
    glint: 0,
    bright: 1.1,
    solid: 0,
    stripe: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float gl = clamp(p_glint, 0.0, 1.0);
  float br = clamp(p_bright, 0.3, 2.2);
  float flatMode = step(0.5, p_solid);
  float stripeShift = p_stripe;

  float aa = max(0.016, PIXEL * 0.65);

  // 1. Upright rounded pole shaft from y = -0.56 to y = +0.20.
  vec2 qShaft = abs(uv - vec2(0.0, -0.18)) - vec2(0.18, 0.38);
  float dShaft = length(max(qShaft, 0.0)) + min(max(qShaft.x, qShaft.y), 0.0) - 0.025;

  // 2. Bold slip-on high-vis plastic cap sleeve from y = +0.18 to y = +0.58.
  vec2 qCap = abs(uv - vec2(0.0, 0.38)) - vec2(0.25, 0.16);
  float dCap = length(max(qCap, 0.0)) + min(max(qCap.x, qCap.y), 0.0) - 0.055;

  // 3. Packed snow mound cuff anchoring the pole foot into the snowbank at y = -0.56.
  vec2 cFoot = (uv - vec2(0.0, -0.56)) / vec2(0.40, 0.12);
  float dFoot = (length(cFoot) - 1.0) * 0.14;

  float dBody = min(dShaft, min(dCap, dFoot));
  float inBody = fill(dBody);
  float inCap = 1.0 - smoothstep(-aa, aa, dCap);
  float inFoot = 1.0 - smoothstep(-aa, aa, dFoot);

  // Cylindrical side-lighting across the shaft (lit left = c0, shaded right = c1).
  float shadeX = smoothstep(-0.20, 0.14, uv.x);
  vec3 shaftCol = mix(c0, c1, 0.36 + 0.60 * shadeX);

  // Reflective safety collar band below the cap that echoes the travelling glint.
  float band1 = 1.0 - smoothstep(0.045, 0.065, abs(uv.y - (0.0 + stripeShift * 0.04)));
  float band2 = 1.0 - smoothstep(0.032, 0.052, abs(uv.y + (0.24 - stripeShift * 0.03)));
  float bandMask = max(band1, band2);
  if (PIXEL > 0.07) {
    bandMask = band1;
  }
  vec3 bandCol = mix(c2, c0, gl * 0.55 * min(br, 1.5));
  shaftCol = mix(shaftCol, bandCol, bandMask * 0.85);

  // Snow cuff at the base (c1 shaded snow with c0 top rim).
  vec3 footCol = mix(c1, c0, smoothstep(-0.63, -0.49, uv.y));

  // High-vis plastic cap: matte c2 at rest, flaring brightly with diagonal specular sheen during its glint.
  float capShade = smoothstep(-0.26, 0.25, uv.x);
  float capTop = smoothstep(0.20, 0.58, uv.y);
  vec3 matteCap = mix(c2, mix(c2, c1, 0.34), capShade * 0.65);
  matteCap = mix(matteCap, mix(c2, c0, 0.28), capTop * 0.35);

  // Crisp collar seam along bottom edge of the slip-on cap.
  float capSeam = (1.0 - smoothstep(0.015, 0.035, abs(uv.y - 0.18))) * step(abs(uv.x), 0.26);
  if (PIXEL > 0.07) {
    capSeam = 0.0;
  }

  float glintPower = clamp(gl * br, 0.0, 1.8);
  float sheenDiag = exp(-pow(abs((uv.x * 0.78 - (uv.y - 0.40) * 0.65 + (0.5 - gl) * 0.18) * 6.0), 2.0));
  vec3 litCap = mix(matteCap, mix(c2, c0, 0.82), clamp(glintPower * 0.52 + sheenDiag * glintPower * 0.58, 0.0, 1.0));
  litCap = mix(litCap, c1, capSeam * 0.55);

  vec3 bodyCol = shaftCol;
  bodyCol = mix(bodyCol, footCol, inFoot * (1.0 - inCap));
  bodyCol = mix(bodyCol, litCap, inCap);

  // 4. Crisp 4-point afternoon-sun star glint right off the upper-left corner of the cap.
  vec2 sg = uv - vec2(-0.08, 0.44);
  float starScale = max(0.001, (0.16 + 0.20 * min(br, 1.8)) * gl);
  float ax = abs(sg.x) / starScale;
  float ay = abs(sg.y) / starScale;
  float starCross = max(
    exp(-ay * 6.5) * (1.0 - smoothstep(0.0, 1.38, ax)),
    exp(-ax * 6.5) * (1.0 - smoothstep(0.0, 1.38, ay))
  );
  float starCore = exp(-(ax * ax + ay * ay) * 3.4);
  float starMask = clamp((starCross * 0.95 + starCore * 0.90) * smoothstep(0.04, 0.22, gl), 0.0, 1.0);
  if (flatMode > 0.5) {
    starMask = step(0.36, starMask);
  }
  vec3 starCol = mix(c2, c0, 0.72 + 0.28 * starCore);

  vec3 col = inked(bodyCol, dBody);
  float capGlow = EDGE * (1.0 - flatMode) * (0.14 + 0.58 * clamp(glintPower, 0.0, 1.4)) * halo(max(dCap, 0.0), 0.13);
  float shaftGlow = EDGE * (1.0 - flatMode) * 0.26 * halo(max(dShaft, 0.0), 0.13);

  vec3 haloCol = mix(c1, c2, clamp(capGlow * 2.2, 0.0, 1.0));
  vec3 outCol = mix(haloCol, col, inBody);
  outCol = mix(outCol, starCol, starMask);

  float outA = max(inBody, max(starMask, max(capGlow, shaftGlow)));
  if (flatMode > 0.5) {
    outA = max(inBody, starMask);
  }
  return vec4(outCol, outA);
}`,
});
