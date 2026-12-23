// Custom shapes for ambient.immigration-glass-booth: a framed arrivals-booth glass partition with an arched
// document pass-through slot and sweeping glare bands, plus a desk-lamp dome & double-image glass reflection.
import { defineShape } from '../core/define.ts';

/**
 * Framed glass partition window with a bottom arched document/speaking pass-through slot and diagonal glare stripes.
 * c0 = metal partition frame & bevel rim (secondary), c1 = glass reflection band & inner mullion (primary), c2 = bright diagonal glare & slot highlight (accent).
 */
export const boothPane = defineShape({
  name: 'booth-pane',
  about: 'A framed arrivals-booth glass window with a bottom arched pass-through slot and angled glass glare bars.',
  params: { width: 0.76, height: 0.68, glare: 1.0, sweep: 0.5 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float soft = smoothstep(0.15, 0.4, EDGE);
  float w = clamp(p_width, 0.0, 0.84);
  float h = clamp(p_height, 0.0, 0.82);
  if (w < 0.12 || h < 0.12) return vec4(0.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  if (soft < 0.01 && min(w, h) < 2.6 * px) return vec4(0.0);

  // Outer rectangular booth window frame.
  vec2 bq = abs(uv) - vec2(w, h);
  float boxD = length(max(bq, vec2(0.0))) + min(max(bq.x, bq.y), 0.0) - 0.04;
  float frameW = max(0.074, 1.0 * PIXEL);
  float frameD = abs(boxD) - frameW;

  // Bottom arched document pass-through cutout centered at (0, -h).
  vec2 archP = uv - vec2(0.0, -h);
  float archR = w * 0.34;
  float archRingD = abs(length(archP) - archR) - max(0.048, 0.9 * PIXEL);
  float archD = max(archRingD, max(-h - uv.y, boxD - frameW));

  // Two crisp angled diagonal glass glare stripes sliding across the pane interior.
  float gl = clamp(p_glare, 0.3, 1.8);
  float diag = (uv.x * 0.76 + uv.y * 0.65);
  float shift = mix(-0.46, 0.46, clamp(p_sweep, 0.0, 1.0));
  float g1W = max(0.058 * (0.65 + 0.35 * gl), 0.9 * PIXEL);
  float g2W = max(0.028 * (0.65 + 0.35 * gl), 0.7 * PIXEL);
  float glare1D = abs(diag - shift) - g1W;
  float glare2D = abs(diag - (shift - 0.24)) - g2W;
  float glareBarsD = max(min(glare1D, glare2D), boxD + frameW * 0.35);
  glareBarsD = max(glareBarsD, archR - length(archP));

  float d = min(min(frameD, archD), glareBarsD);
  float isGlare = step(glareBarsD, min(frameD, archD) + 0.002);
  float isArch = step(archD, frameD + 0.002) * (1.0 - isGlare);

  // Subtle translucent glass pane tint inside the frame (soft themes only, zero flat-theme grey haze).
  float paneInside = (1.0 - smoothstep(-0.04, 0.02, boxD)) * smoothstep(archR - 0.02, archR + 0.04, length(archP));
  float softGlass = soft * (0.14 + 0.08 * gl) * paneInside;

  // Colour balance: secondary outer frame, primary inner mullion & secondary glare, accent bright glare bar & arch lip.
  float rimT = clamp((boxD + frameW) / max(2.0 * frameW, 1e-4), 0.0, 1.0);
  vec3 frameCol = mix(c1, c0, smoothstep(0.28, 0.66, rimT));
  vec3 glareCol = mix(c1, c2, clamp(0.64 + 0.32 * step(glare1D, glare2D), 0.0, 1.0));
  vec3 col = mix(frameCol, mix(c1, c2, 0.74), isArch);
  col = mix(col, glareCol, isGlare);

  float body = fill(d);
  float edgeFade = (1.0 - smoothstep(0.86, 0.98, max(abs(uv.x), abs(uv.y))));
  float haloA = soft * 0.30 * halo(max(d, 0.0), 0.11) * edgeFade;
  float a = max(body * edgeFade, max(haloA, softGlass * edgeFade));

  float inkD = d * max(1.0, 0.12 / max(frameW * 1.8, 1e-4));
  vec3 outCol = mix(mix(c0, c1, 0.5), inked(col, inkD), smoothstep(0.0, 0.5, body));
  return vec4(outCol, a);
}`,
});

/**
 * Arrivals-booth desk lamp silhouette (hooded shade, glowing bulb and warm light cone) or its ghosted double-image reflection.
 * c0 = warm lamp shade dome (primary), c1 = shaded hood rim & stem (secondary), c2 = glowing bulb & light cone (accent).
 */
export const lampReflection = defineShape({
  name: 'lamp-reflection',
  about: 'A hooded desk lamp silhouette and its double-image glass reflection with a warm bulb and light cone.',
  params: { scale: 0.76, ghost: 0.0, glare: 1.0 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float soft = smoothstep(0.15, 0.4, EDGE);
  float sc = max(0.01, p_scale);
  if (p_scale < 0.10) return vec4(0.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  if (soft < 0.01 && sc < 2.2 * px) return vec4(0.0);

  vec2 p = uv / sc;

  // 1. Trapezoidal/domed banker's desk lamp hood centered at (0, 0.24).
  vec2 hp = p - vec2(0.0, 0.24);
  float hoodHalfW = mix(0.56, 0.24, clamp((hp.y + 0.20) / 0.44, 0.0, 1.0));
  vec2 hq = abs(hp) - vec2(hoodHalfW, 0.22);
  float hoodD = length(max(hq, vec2(0.0))) + min(max(hq.x, hq.y), 0.0) - 0.05;

  // 2. Warm glowing bulb protruding cleanly beneath the shade mouth at (0, -0.04).
  float bulbD = length(p - vec2(0.0, -0.04)) - 0.22;

  // 3. Slim neck stem rising above the shade cap.
  vec2 sq = abs(p - vec2(0.0, 0.56)) - vec2(0.075, 0.16);
  float stemD = length(max(sq, vec2(0.0))) + min(max(sq.x, sq.y), 0.0) - 0.02;

  float solidD = min(min(hoodD, bulbD), stemD) * sc;
  // On the ghost reflection (p_ghost > 0.5), carve a sleek double-image glass shell on the hood.
  float ringHood = abs(hoodD) - 0.095;
  float ghostD = min(min(ringHood, bulbD), stemD) * sc;
  float d = mix(solidD, ghostD, smoothstep(0.3, 0.7, p_ghost));

  // Soft downward trapezoidal lamp-light cone cast below the bulb (soft themes only, zero flat-fade haze).
  vec2 cp = p - vec2(0.0, -0.44);
  float coneW = mix(0.30, 0.72, clamp((0.36 - cp.y) / 0.72, 0.0, 1.0));
  float coneMask = smoothstep(coneW, coneW * 0.25, abs(cp.x)) * (1.0 - smoothstep(0.05, 0.38, cp.y)) * smoothstep(-0.46, 0.08, cp.y);
  float softCone = soft * (0.36 + 0.22 * clamp(p_glare, 0.3, 1.8)) * coneMask * (1.0 - 0.32 * p_ghost);

  float isBulb = step(bulbD * sc, min(hoodD, stemD) * sc + 0.005);
  float hoodTop = smoothstep(-0.18, 0.28, hp.y);
  float rimSpec = (1.0 - smoothstep(0.0, 0.11, abs(hp.x + 0.18))) * smoothstep(-0.15, 0.25, hp.y);

  vec3 shadeCol = mix(c1, c0, smoothstep(0.15, 0.72, hoodTop));
  shadeCol = mix(shadeCol, c2, 0.68 * rimSpec);
  vec3 bulbCol = mix(c0, c2, clamp(0.70 + 0.25 * clamp(p_glare, 0.3, 1.8), 0.0, 1.0));
  vec3 col = mix(shadeCol, bulbCol, isBulb);

  float body = fill(d);
  float edgeFade = (1.0 - smoothstep(0.84, 0.98, max(abs(uv.x), abs(uv.y))));
  float bulbGlow = soft * (0.48 + 0.24 * clamp(p_glare, 0.3, 1.8)) * halo(max(bulbD * sc, 0.0), 0.28) * edgeFade;
  float a = max(body * edgeFade, max(bulbGlow, softCone * edgeFade));

  float inkD = d * max(1.0, 0.13 / max(sc * 0.24, 1e-4));
  vec3 outCol = mix(mix(c0, c2, 0.55), inked(col, inkD), smoothstep(0.0, 0.5, body));
  return vec4(outCol, a);
}`,
});
