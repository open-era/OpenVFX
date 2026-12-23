// Shapes for water.syrup-spoon-drip: a tilted stainless-steel measuring spoon brimming with amber syrup,
// a swelling wobbling pendant syrup bead clinging to the spoon rim, and a heavy falling teardrop catching
// a sharp window highlight on its way down.
import { defineShape } from '../core/define.ts';

/**
 * A side-profile stainless-steel measuring spoon tilted slightly rightward, with glossy syrup brimming
 * in the bowl and pooling over the pouring rim.
 * `wobble` rocks the brimming syrup meniscus subtly as beads detach; `gloss` drives metal & syrup speculars.
 * c0 = brushed steel spoon body, c1 = brimming syrup pool & rim lip coat, c2 = bright steel & syrup highlight.
 */
export const measuringSpoon = defineShape({
  name: 'measuring-spoon',
  about: 'A side-profile steel measuring spoon brimming with glossy syrup that pools over its pouring lip.',
  params: { wobble: 0, gloss: 1 },
  thin: '',
  glsl: `float spoonSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  return length(pa - ba * clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0));
}
vec4 shape(vec2 uv) {
  vec2 sz = max(SIZE, vec2(0.01));
  vec2 p = uv * sz;
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  // Generous quad margin so soft halos and outlines never clip the quad border.
  float hx = sz.x * 0.78;
  float hy = sz.y * 0.68;

  // Slender steel measuring-spoon handle running from top-left to the bowl collar.
  vec2 hStart = vec2(-hx * 0.92, hy * 0.28);
  vec2 hEnd = vec2(hx * 0.02, hy * 0.14);
  float handleR = hy * 0.14;
  float dHandle = spoonSeg(p, hStart, hEnd) - handleR;

  // Deep round measuring-spoon bowl on the right side, tilted gently toward the pouring lip at (+hx*0.86, -hy*0.02).
  vec2 bowlC = vec2(hx * 0.44, hy * 0.06);
  vec2 bp = p - bowlC;
  float bowlRx = hx * 0.44;
  float bowlRy = hy * 0.64;
  // Lower hemisphere of the steel bowl (cut cleanly flat along the top rim).
  vec2 bn = vec2(bp.x / max(bowlRx, 1e-4), bp.y / max(bowlRy, 1e-4));
  float dEllip = (length(bn) - 1.0) * min(bowlRx, bowlRy);
  float rimY = hy * 0.12 - bp.x * 0.10;
  float dBowl = max(dEllip, p.y - rimY);

  // Thick convex dome of brimming amber syrup rising above the rim and creeping over the right pouring lip.
  float menWave = sin(bp.x * 5.0) * 0.04 * p_wobble * hy;
  float domeH = hy * 0.34 * max(0.0, 1.0 - pow(abs(clamp(bp.x / max(bowlRx * 0.96, 1e-4), -1.0, 1.0)), 2.0));
  float topSyrupY = rimY + domeH + menWave;
  float dSyrupDom = max(abs(bp.x) - bowlRx * 0.96, max(p.y - topSyrupY, rimY - hy * 0.12 - p.y));
  // Smooth rounded syrup lip bulge clinging right around the pouring spout on the far right.
  vec2 lipC = vec2(hx * 0.84, rimY - hy * 0.10);
  float dLip = length((p - lipC) / vec2(hx * 0.11, hy * 0.18)) * min(hx * 0.11, hy * 0.18) - min(hx * 0.11, hy * 0.18);
  float dSyrup = min(dSyrupDom, dLip);

  float dMetal = min(dHandle, dBowl);
  float dAll = min(dMetal, dSyrup);
  float dNorm = dAll / sz.y;
  float bodyA = fill(dNorm);

  // Brushed-steel shading across the handle and curved bowl.
  float metalGrad = clamp(0.5 + 0.5 * (p.y / max(hy, 1e-4)), 0.0, 1.0);
  vec3 steel = mix(mix(c0, INK, 0.22), c0, 0.35 + 0.65 * metalGrad);
  float glossAmt = clamp(p_gloss, 0.0, 2.2);
  // Crisp horizontal specular streak along the steel handle and curved reflection on the lower bowl belly.
  float handleSpec = smoothstep(handleR * 0.75, 0.0, abs(p.y - mix(hStart.y, hEnd.y, clamp((p.x - hStart.x) / max(hEnd.x - hStart.x, 1e-4), 0.0, 1.0)) - handleR * 0.25));
  float bowlSpec = (1.0 - smoothstep(0.0, 0.32, abs(length(bn - vec2(-0.18, -0.32)) - 0.38))) * step(0.0, -bp.y);
  steel = mix(steel, c2, max(handleSpec * 0.55, bowlSpec * 0.65) * clamp(0.45 + 0.32 * glossAmt, 0.0, 0.92));

  // Rich glossy syrup brimming above the bowl rim with a curved window reflection highlight.
  float syrupMask = fill(dSyrup / sz.y) * step(dSyrup, dMetal + 0.015 * sz.y);
  float syrupDepth = clamp((topSyrupY - p.y) / max(hy * 0.42, 1e-4), 0.0, 1.0);
  vec3 syrupRgb = mix(c1, mix(c1, c0, 0.25), syrupDepth * 0.55);
  float syrupSpec = smoothstep(0.14 * hy, 0.0, abs(p.y - (topSyrupY - 0.09 * hy))) * smoothstep(bowlRx * 0.75, 0.0, abs(bp.x + 0.08 * bowlRx));
  syrupRgb = mix(syrupRgb, c2, syrupSpec * clamp(0.55 * glossAmt, 0.0, 0.95));

  vec3 col = mix(steel, syrupRgb, syrupMask);

  // Thin crisp rim lip line separating steel bowl from brimming syrup.
  float rimSeam = fill((abs(p.y - rimY) - max(0.016, 0.55 * px * sz.y)) / sz.y) * step(abs(bp.x), bowlRx * 0.95);
  col = mix(col, c2, rimSeam * 0.6);

  vec3 rgb = inked(col, dNorm);
  float glowA = EDGE * 0.26 * halo(max(dNorm, 0.0), 0.16);
  float a = max(bodyA, glowA);
  vec3 outRgb = mix(mix(c0, c1, 0.5), rgb, bodyA / max(a, 1e-4));
  return vec4(outRgb, a);
}`,
});

/**
 * A swelling, wobbling pendant bead of viscous syrup clinging to the spoon lip before breaking loose.
 * `swell` (0.18..1.0) grows the hanging bead; `wobble` (-1..1) swings the bulbous bottom side-to-side;
 * `stretch` (0..1) elongates the viscous waist right before pinch-off; `gloss` drives the sharp specular crescent.
 * c0 = rich syrup body, c1 = deeper shaded syrup rim, c2 = sharp specular highlight & bottom caustic gleam.
 */
export const syrupBead = defineShape({
  name: 'syrup-bead',
  about: 'A swelling pendant syrup bead clinging to a spoon rim, wobbling and necking down before release.',
  params: { swell: 0.6, wobble: 0, stretch: 0, gloss: 1 },
  thin: '',
  glsl: `float beadSmin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 1e-4), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
vec4 shape(vec2 uv) {
  float sw = clamp(p_swell, 0.0, 1.1);
  float live = step(0.05, sw);
  float r = mix(0.13, 0.37, sw);
  float st = clamp(p_stretch, 0.0, 1.0);
  float wb = p_wobble * 0.12 * sw;

  // Clinging meniscus cap anchored comfortably inside the upper quad so halos never clip the border.
  vec2 topC = vec2(0.0, 0.48);
  vec2 capQ = (uv - topC) / vec2(r * 1.14, r * 0.50);
  float dCap = (length(capQ) - 1.0) * r * 0.50;

  // Heavy rounded pendant bulb hanging below the lip, swinging sideways with wobble and stretching downward.
  float dropY = 0.38 - r * (0.94 + 0.68 * st);
  vec2 bulbC = vec2(wb, dropY);
  vec2 bq = uv - bulbC;
  // Slightly pear-shaped stretch as gravity pulls the heavy bead downward.
  vec2 scaleB = vec2(r * (1.0 - 0.14 * st), r * (1.06 + 0.24 * st));
  float dBulb = (length(bq / max(scaleB, vec2(0.02))) - 1.0) * min(scaleB.x, scaleB.y);

  // Viscous smooth union between clinging lip meniscus and swelling pendant bulb.
  float d = beadSmin(dCap, dBulb, r * mix(0.55, 0.22, st));
  float bodyA = fill(d) * live;

  // Translucent amber/syrup body shading: deep viscous rim, glowing warm caustic bottom.
  vec2 n = bq / max(scaleB, vec2(0.02));
  float nr = length(n);
  float rimDark = smoothstep(0.42, 0.98, nr);
  vec3 body = mix(c0, c1, rimDark * 0.58);
  // Warm internal caustic refraction pooled near the lower belly of the bead.
  float caustic = (1.0 - smoothstep(0.15, 0.75, length(n - vec2(0.12, -0.45))));
  body = mix(body, mix(c0, c2, 0.62), caustic * 0.48);

  // Sharp curved window-light highlight on the upper-left face of the swelling bead.
  float glossAmt = clamp(p_gloss, 0.0, 2.2);
  vec2 hq = n - vec2(-0.36, 0.24);
  float specArc = (1.0 - smoothstep(0.05, 0.28, length(hq * vec2(1.45, 0.85))));
  float pinDot = (1.0 - smoothstep(0.02, 0.16, length(n - vec2(0.32, -0.28))));
  body = mix(body, c2, clamp((specArc * 0.92 + pinDot * 0.45) * clamp(0.45 + 0.42 * glossAmt, 0.0, 1.15), 0.0, 1.0));

  vec3 rgb = inked(body, d);
  float glowA = EDGE * 0.34 * clamp(0.5 + 0.3 * glossAmt, 0.0, 1.0) * halo(max(d, 0.0), 0.18) * live;
  float a = max(bodyA, glowA);
  vec3 outRgb = mix(mix(c0, c2, 0.45), rgb, bodyA / max(a, 1e-4));
  return vec4(outRgb, a);
}`,
});

/**
 * A heavy falling teardrop of syrup that elongates as it accelerates and catches a sharp moving highlight.
 * `stretch` (0..1) tapers the teardrop tail; `glint` (0..1) sweeps the bright specular streak down its flank;
 * `gloss` scales highlight brightness.
 * c0 = syrup body, c1 = deep rim shade, c2 = sharp window specular streak & bright caustic core.
 */
export const syrupDrop = defineShape({
  name: 'syrup-drop',
  about: 'A heavy falling teardrop with an elongating tail and a sharp sliding specular highlight.',
  params: { stretch: 0.5, glint: 0.5, gloss: 1 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float st = clamp(p_stretch, 0.0, 1.0);
  // Teardrop SDF with generous quad padding so soft halos never touch the quad border.
  vec2 q = uv;
  q.y += 0.06;
  // Narrow the upper half smoothly into a crisp liquid teardrop point while keeping the bottom plump.
  float topMix = smoothstep(-0.08, 0.62, q.y);
  float rx = mix(0.40, 0.07, topMix * (0.72 + 0.25 * st));
  float ry = 0.48 + 0.14 * st;
  vec2 n = vec2(q.x / max(rx, 0.05), q.y / ry);
  float d = (length(n) - 1.0) * min(rx, ry);
  float bodyA = fill(d);

  // Rich liquid shading with deeper outer meniscus and glowing caustic belly.
  float nr = length(n);
  vec3 col = mix(c0, c1, smoothstep(0.45, 0.98, nr) * 0.58);
  float caustic = (1.0 - smoothstep(0.10, 0.70, length(n - vec2(0.14, -0.44))));
  col = mix(col, mix(c0, c2, 0.68), caustic * 0.52);

  // Sharp moving specular highlight sliding down the falling drop's upper-left curve.
  float glossAmt = clamp(p_gloss, 0.0, 2.2);
  float glintY = mix(0.38, -0.24, clamp(p_glint, 0.0, 1.0));
  vec2 hq = n - vec2(-0.34, glintY);
  float streak = (1.0 - smoothstep(0.04, 0.32, length(hq * vec2(1.75, 0.70))));
  float glintFlash = 0.65 + 0.55 * sin(clamp(p_glint, 0.0, 1.0) * 3.1415926);
  col = mix(col, c2, clamp(streak * glintFlash * clamp(0.55 + 0.40 * glossAmt, 0.0, 1.2), 0.0, 1.0));

  vec3 rgb = inked(col, d);
  float glowA = EDGE * 0.36 * clamp(0.5 + 0.32 * glossAmt, 0.0, 1.0) * halo(max(d, 0.0), 0.18);
  float a = max(bodyA, glowA);
  vec3 outRgb = mix(mix(c0, c2, 0.5), rgb, bodyA / max(a, 1e-4));
  return vec4(outRgb, a);
}`,
});
