// Shapes for ui.clapperboard-snap-sync ("Clapperboard Striped Arm Arc"):
// 1. clapperSlate: rectangular wooden studio clapperboard with chalk divider rules, lower fixed diagonal stripes and hinge pin.
// 2. clapperArm: hinged striped clapper arm whose diagonal stripes blur into a smooth grey motion band at peak swing velocity.
// 3. clapperSyncFlash: crisp horizontal jaw-contact sync flash & star glint firing at the moment the arm snaps shut.
import { defineShape } from '../core/define.ts';

/**
 * Cinema clapperboard body and lower fixed diagonal-striped bar.
 * Paint with color 'secondary' (slate board & dark stripes), color2 'primary' (bright stripes & border frame),
 * color3 'accent' (chalk rule grid, take bars & hinge highlight).
 * Stays cleanly inside |uv.x| <= 0.84, |uv.y| <= 0.84 so quad borders never clip.
 */
export const clapperSlate = defineShape({
  name: 'clapper-slate',
  about: 'A film-set clapperboard slate with chalk divider lines, fixed lower striped bar and corner hinge.',
  params: { stripes: 5, shut: 0, phase: 0, px: 0 },
  glsl: `float sdBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

vec4 shape(vec2 uv) {
  float cel = max(step(0.5, p_px), 1.0 - smoothstep(0.1, 0.4, EDGE));
  // Board occupies uv.x in [-0.78, +0.78], uv.y in [-0.66, +0.52]; top fixed stripe bar is uv.y in [0.30, 0.52]
  vec2 bCenter = vec2(0.0, -0.07);
  vec2 bHalf = vec2(0.78, 0.59);
  float dBoard = sdBox(uv - bCenter, bHalf, 0.045);
  float boardMask = fillw(dBoard, 0.35);
  if (boardMask <= 0.002) return vec4(0.0);

  // Subtle top stripe bar region (y in [0.30, 0.52])
  float inBar = smoothstep(0.285, 0.305, uv.y);
  float barSep = exp(-pow(abs(abs(uv.y - 0.298) / mix(0.018, 0.012, cel)), 2.0));

  // Diagonal clapper stripes along the fixed lower bar (angled opposite to the upper arm!)
  float nStripes = clamp(floor(p_stripes + 0.5), 3.0, 9.0);
  float x01 = (uv.x + 0.78) / 1.56;
  float diag = x01 * nStripes + (uv.y - 0.3) * 2.1;
  float stripeWave = fract(diag);
  float stripeEdge = mix(0.06, 0.015, cel);
  float isLightStripe = smoothstep(0.5 - stripeEdge, 0.5 + stripeEdge, stripeWave)
                      * (1.0 - smoothstep(1.0 - stripeEdge, 1.0, stripeWave));
  float stripeMask = mix(isLightStripe, step(0.5, stripeWave), cel);

  // Chalk slate grid rules & take-box marks on the lower board face (y < 0.26)
  float belowBar = 1.0 - smoothstep(0.24, 0.28, uv.y);
  float inInner = step(abs(uv.x), 0.68) * step(-0.56, uv.y) * belowBar;
  float lineW = max(mix(0.013, 0.015, cel), PIXEL * 0.75);
  float hRule1 = 1.0 - smoothstep(lineW * 0.4, lineW * 1.1, abs(uv.y - 0.04));
  float hRule2 = 1.0 - smoothstep(lineW * 0.4, lineW * 1.1, abs(uv.y + 0.24));
  float vRule1 = (1.0 - smoothstep(lineW * 0.4, lineW * 1.1, abs(uv.x + 0.2))) * step(-0.24, uv.y) * step(uv.y, 0.24);
  float vRule2 = (1.0 - smoothstep(lineW * 0.4, lineW * 1.1, abs(uv.x - 0.22))) * step(-0.24, uv.y) * step(uv.y, 0.24);
  // Stylized chalk dash marks representing scene/take notation
  float dash1 = (1.0 - smoothstep(0.012, 0.022, abs(uv.y - 0.14))) * step(-0.58, uv.x) * step(uv.x, -0.32);
  float dash2 = (1.0 - smoothstep(0.012, 0.022, abs(uv.y - 0.14))) * step(-0.1, uv.x) * step(uv.x, 0.12);
  float dash3 = (1.0 - smoothstep(0.012, 0.022, abs(uv.y + 0.1))) * step(-0.58, uv.x) * step(uv.x, 0.44);
  float dash4 = (1.0 - smoothstep(0.012, 0.022, abs(uv.y + 0.4))) * step(-0.56, uv.x) * step(uv.x, 0.26);
  float chalk = clamp(max(max(max(hRule1, hRule2), max(vRule1, vRule2)), max(max(dash1, dash2), max(dash3, dash4))) * inInner, 0.0, 1.0);

  // Outer crisp board rim bevel
  float rim = exp(-pow(abs(abs(dBoard) / mix(0.04, 0.024, cel)), 2.0));

  // Corner metal hinge plate & pin at top-left (x = -0.71, y = 0.44)
  float dHinge = length(uv - vec2(-0.7, 0.42)) - 0.065;
  float hingePin = fillw(dHinge, 0.22);

  // Subtle wood/slate shading across the board face in c0 (secondary)
  float grain = fbm(vec2(uv.x * 4.5 + 8.0 + fract(p_phase) * 5.0, uv.y * 12.0 + 4.0));
  float faceShade = mix(0.74 + 0.26 * grain, 0.85 + 0.15 * step(0.5, grain), cel);
  vec3 boardCol = c0 * faceShade;
  // Bright subtle glow along the top contact seam when the arm snaps shut
  float seamFlash = exp(-pow(abs(uv.y - 0.51) / 0.06, 2.0)) * clamp(p_shut, 0.0, 1.0);

  // Combine colours: c0 = secondary (board & dark stripes), c1 = primary (bright stripes & rim), c2 = accent (chalk grid & hinge)
  vec3 barCol = mix(c0 * 0.72, c1, stripeMask);
  vec3 col = mix(boardCol, barCol, inBar);
  col = mix(col, c1, rim * 0.45);
  col = mix(col, c2, clamp(chalk * 0.88 + barSep * 0.55 + hingePin * 0.9 + seamFlash * 0.85, 0.0, 1.0));
  col = inked(col, dBoard);
  return vec4(col, boardMask);
}`,
});

/**
 * Hinged diagonal-striped clapper arm that lifts and snaps down.
 * At peak angular velocity (`p_blur`), the alternating stripes blur smoothly into a pale grey motion band!
 * Paint with color 'primary' (bright stripes), color2 'secondary' (dark stripes), color3 'accent' (glowing leading edge & hinge).
 * Stays cleanly inside |uv.x| <= 0.84, |uv.y| <= 0.84 so quad borders never clip.
 */
export const clapperArm = defineShape({
  name: 'clapper-arm',
  about: 'A striped clapperboard arm whose stripes blur into a sleek grey band at the peak of its swing.',
  params: { stripes: 5, blur: 0, glowEdge: 0, px: 0 },
  glsl: `float sdBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

vec4 shape(vec2 uv) {
  float cel = max(step(0.5, p_px), 1.0 - smoothstep(0.1, 0.4, EDGE));
  // Arm bar sits cleanly inside uv.x in [-0.78, +0.78], uv.y in [-0.34, +0.34]
  // At high swing velocity (p_blur), the vertical profile smears slightly along its motion direction (-y)
  float bl = clamp(p_blur, 0.0, 1.0);
  float halfY = 0.30 + 0.14 * bl * (1.0 - 0.55 * cel);
  float dArm = sdBox(uv, vec2(0.78, halfY), 0.06);
  float armMask = fillw(dArm, mix(0.32 + 0.25 * bl, 0.28, cel));
  if (armMask <= 0.002) return vec4(0.0);

  // Diagonal clapper stripes angled opposite the lower bar (forming classic chevron pattern when shut)
  float nStripes = clamp(floor(p_stripes + 0.5), 3.0, 9.0);
  float x01 = (uv.x + 0.78) / 1.56;
  float diag = x01 * nStripes - uv.y * 0.55;
  float sw = fract(diag);
  float soft = mix(0.06, 0.015, cel);
  float crispStripe = mix(
    smoothstep(0.5 - soft, 0.5 + soft, sw) * (1.0 - smoothstep(1.0 - soft, 1.0, sw)),
    step(0.5, sw),
    cel
  );

  // Peak-swing motion blur: stripes blend smoothly toward a uniform mid-grey / blended neutral band!
  vec3 lightBar = c0;
  vec3 darkBar = c1 * 0.72;
  vec3 crispCol = mix(darkBar, lightBar, crispStripe);
  vec3 avgTint = mix(darkBar, lightBar, 0.52);
  // Subtle desaturated grey motion-blur band mixed with the blended roles so recolours still carry 100% cleanly!
  float lumAvg = dot(avgTint, VFX_LUMA);
  vec3 greyBand = mix(vec3(lumAvg), avgTint, 0.55);
  // Slight directional streak modulation along the arm during peak blur
  float smearStreak = 0.88 + 0.12 * sin(uv.y * 14.0);
  vec3 col = mix(crispCol, greyBand * smearStreak, bl * 0.86);

  // Glowing pale leading edge along the swinging outer edge & tip (c2 = accent)
  float edgeHi = exp(-pow(abs(abs(uv.y + halfY * 0.85) / mix(0.16, 0.09, cel)), 2.0));
  float tipHi = smoothstep(0.35, 0.78, uv.x);
  float edgeGlow = clamp(edgeHi * (0.45 + 0.55 * tipHi) * (0.45 + 0.55 * clamp(p_glowEdge, 0.0, 1.0)), 0.0, 1.0);
  col = mix(col, c2, mix(edgeGlow * 0.82, step(0.45, edgeGlow) * 0.82, cel));

  // Left hinge rivet cap at uv.x = -0.68
  float hinge = fillw(length(vec2((uv.x + 0.68) * 1.1, uv.y * 0.52)) - 0.085, 0.2);
  col = mix(col, c2, hinge * 0.85);
  col = inked(col, dArm);
  return vec4(col, armMask);
}`,
});

/**
 * Crisp horizontal contact-seam sync flash & diamond clap burst firing right when the arm snaps onto the slate.
 * Paint with color 'accent', color2 'core', color3 'primary'.
 * Stays cleanly inside |uv.x| <= 0.84, |uv.y| <= 0.84.
 */
export const clapperSyncFlash = defineShape({
  name: 'clapper-sync-flash',
  about: 'A crisp horizontal sync-snap gleam and diamond burst along the clapperboard jaw seam on contact.',
  params: { open: 1, px: 0 },
  glsl: `vec4 shape(vec2 uv) {
  if (p_open <= 0.004 || abs(uv.x) > 0.86 || abs(uv.y) > 0.86) return vec4(0.0);
  float cel = max(step(0.5, p_px), 1.0 - smoothstep(0.1, 0.4, EDGE));
  float op = clamp(p_open, 0.0, 1.0);

  // Razor-sharp horizontal contact seam gleam across the clapper jaw
  float lenX = 0.78 * (0.45 + 0.55 * op);
  float halfY = 0.095 * op;
  float dx = max(0.0, abs(uv.x) - lenX * 0.65);
  float seamD = length(vec2(dx * 1.4, uv.y / max(halfY / 0.14, 0.05)));
  float seamSoft = halo(seamD, 0.45 * op) * (1.0 - smoothstep(0.7, 0.84, abs(uv.x)));
  float seamFlat = fillw(max(abs(uv.x) - lenX, abs(uv.y) - max(halfY * (1.0 - abs(uv.x) / max(lenX, 0.1) * 0.7), 0.018)), 0.25);

  // Crisp 4-point sync diamond flare near the striking outer jaw tip (+x = 0.42)
  vec2 sq = uv - vec2(0.38, 0.0);
  vec2 aq = abs(sq);
  float starR = 0.34 * op;
  float dDia = (aq.x * 0.85 + aq.y * 1.45) - starR * 0.55;
  float starSoft = halo(max(dDia, 0.0), 0.26 * op);
  float starFlat = fillw(min(
    max(aq.x - starR * 1.1, aq.y - max(0.045 * op * (1.0 - aq.x / max(starR * 1.1, 0.05)), 0.01)),
    max(aq.y - starR * 0.85, aq.x - max(0.045 * op * (1.0 - aq.y / max(starR * 0.85, 0.05)), 0.01))
  ), 0.22);

  float a = clamp(mix(max(seamSoft, starSoft * 0.9), max(seamFlat, starFlat), cel), 0.0, 1.0);
  if (a <= 0.002) return vec4(0.0);

  float hot = clamp(mix(starSoft * 0.85 + seamSoft * 0.45, step(0.5, starFlat), cel), 0.0, 1.0);
  vec3 col = mix(c2, c0, clamp(a * 0.9, 0.0, 1.0));
  col = mix(col, c1, hot * 0.72);
  return vec4(col, a);
}`,
});
