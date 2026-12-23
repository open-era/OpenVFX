// Custom WGSL-portable fragment shapes for ui.reaction-emoji-burst:
//   - dimpledLozenge: plump tapered lozenge badge with pinched side cheek dimples, two expressive dot eyes,
//     a cheerful dimple smile, rosy cheek blushes, and glossy UI polish sheen.
//   - lozengeSnapBurst: radial UI reaction tick-mark burst and crisp pop ring rendered in O(1) polar folding.
//
// All colours derive solely from c0, c1, c2 and inked(). Generous quad padding prevents border clipping.
import { defineShape } from '../core/define.ts';

/** Plump dimpled lozenge glyph with two dot eyes, pinched cheek dimples, and glossy UI polish. */
export const dimpledLozenge = defineShape({
  name: 'dimpled-lozenge',
  about:
    'A plump dimpled lozenge reaction badge with two expressive dot eyes and cheek blushes: ' +
    'c0 main lozenge body, c1 accent tint wash, cheek blushes and glossy sheen, c2 bevel shadow and deep contrast eyes.',
  params: {
    /** Two-tone accent wash and rosy cheek blush strength (0..1). */
    tint: 0.55,
    /** Depth of the pinched cheek dimples along the left and right flanks (0.2..1.8). */
    dimple: 1,
    /** Eye openness 0..1 (1 open round dot eyes, 0.14 happy blink). */
    blink: 1,
    /** Diagonal glossy highlight sweep progress -1.2..1.2. */
    sheen: 0,
    /** 1 for flat/solid themes (toon, pixel), 0 for soft themes (neon). */
    solid: 0,
  },
  thin: '',
  glsl: `
vec4 lozOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float tintAmt = clamp(p_tint, 0.0, 1.0);
  float dimp = clamp(p_dimple, 0.15, 2.0);
  float eyeOpen = clamp(p_blink, 0.12, 1.0);
  // Generous 1.24x margin inside quad so soft halos and thick comic outlines never touch the border
  vec2 p = uv * 1.24;

  // Sculpted plump lozenge silhouette: gently tapered horizontal diamond-oval with pinched side dimples
  vec2 q = abs(p);
  // Blend a smooth wide ellipse (0.90 x 0.66) with a rounded lozenge diamond for a true badge silhouette
  vec2 ep = q / vec2(0.90, 0.66);
  float dOval = (length(ep) - 1.0) * 0.68;
  float dDiam = (q.x * 0.72 + q.y * 0.96) - 0.72;
  float baseD = mix(dOval, dDiam, 0.24) - 0.04;
  // Pronounced pinched cheek dimple hollows on left & right flanks (scaled by dimpleDepth)
  float pinchBand = exp(-pow(abs((p.y + 0.03) * 4.4), 2.0)) * smoothstep(0.36, 0.84, q.x);
  // Soft top/bottom dimple tuck at extreme dimpleDepth for charming cushion character
  float crownTuck = exp(-pow(abs(p.x * 3.2), 2.0)) * smoothstep(0.38, 0.68, q.y);
  float dBody = (baseD + 0.082 * dimp * pinchBand + 0.018 * dimp * crownTuck) / 1.24;

  float bodyMask = fill(dBody);
  float outerHalo = (1.0 - S) * EDGE * 0.42 * halo(max(dBody, 0.0), 0.15);
  if (bodyMask < 0.002 && outerHalo < 0.002) return vec4(0.0);

  // Pillow 3D curvature shading inside the lozenge
  float normY = clamp(p.y * 0.82 + 0.5, 0.0, 1.0);
  float rimFactor = smoothstep(-0.26, -0.02, dBody);

  // Bold two-tone gradient controlled by lozengeTint (c0 primary -> c1 vivid accent wash)
  float washRamp = clamp(0.18 + 0.82 * (1.0 - normY), 0.0, 1.0);
  vec3 baseCol = mix(c0, mix(c0, c1, 0.86), washRamp * tintAmt);
  // Plump lower cushion shadow and crisp perimeter bevel collar in c2 for rich 3D volume
  float botShade = (1.0 - smoothstep(-0.56, 0.14, p.y)) * smoothstep(-0.34, -0.04, dBody);
  float rimTrim = smoothstep(-0.145, -0.03, dBody) * bodyMask;
  baseCol = mix(baseCol, c2, clamp(botShade * mix(0.50, 0.48, S) + rimTrim * mix(0.45, 0.56, S), 0.0, 0.80));
  // Crisp upper rim specular edge
  float topRim = smoothstep(-0.04, 0.50, p.y) * rimFactor * bodyMask;
  baseCol = mix(baseCol, mix(c0, c1, 0.55) * 1.20, topRim * (0.30 + 0.34 * tintAmt));

  vec4 col = vec4(baseCol, bodyMask * mix(0.96, 1.0, S));

  // Glossy pillow highlight crescent in upper-left quadrant
  vec2 hlP = rot2(0.42) * (p - vec2(-0.30, 0.32));
  float dGloss = (length(hlP / vec2(0.24, 0.085)) - 1.0) * 0.085 / 1.24;
  float glossMask = fillw(dGloss, 0.25) * bodyMask;
  vec3 glossCol = min(mix(c0, c1, 0.45) * 1.35, vec3(1.0));
  col = lozOver(vec4(glossCol, glossMask * mix(0.70, 0.88, S)), col);

  // Travelling diagonal UI polish sheen across the face
  float diag = p.x * 0.72 + p.y * 0.68;
  float sheenBand = (1.0 - smoothstep(0.0, 0.22, abs(diag - p_sheen))) * bodyMask;
  float sheenA = mix(sheenBand * 0.40, step(0.54, sheenBand) * 0.38, S);
  col = lozOver(vec4(min(mix(c0, c1, 0.6) * 1.30, vec3(1.0)), sheenA), col);

  // Rosy cheek dimple blushes + crisp curved dimple crease brackets on outer cheeks
  vec2 cheekP = vec2(abs(p.x) - 0.46, p.y + 0.13);
  float dCheek = (length(cheekP / vec2(0.155, 0.088 * (0.76 + 0.24 * dimp))) - 1.0) * 0.09 / 1.24;
  float cheekMask = fillw(dCheek, 0.30) * bodyMask * clamp(0.18 + 0.82 * tintAmt, 0.0, 1.0);
  col = lozOver(vec4(c1, cheekMask * mix(0.68, 0.88, S)), col);

  // Soft sculpted side dimple contour hollows framing the blush cheeks
  vec2 dimpC = vec2(abs(p.x) - 0.62, p.y + 0.03);
  float dDimple = (length(dimpC / vec2(0.048, 0.11 * clamp(dimp, 0.45, 1.5))) - 1.0) * 0.05 / 1.24;
  float dimpleMask = fillw(dDimple, 0.25) * bodyMask * smoothstep(0.28, 1.05, dimp);
  col = lozOver(vec4(mix(c2, c1, 0.30) * 0.62, dimpleMask * mix(0.46, 0.62, S)), col);

  // Two bold expressive dot eyes (mirrored at x = +-0.26, y = +0.07)
  // Deep contrast derived strictly from c2 so every single-colour and per-part recolour works cleanly!
  vec2 eyeCenter = vec2(abs(p.x) - 0.26, p.y - 0.07);
  float eyeRx = 0.112;
  float eyeRy = 0.128 * eyeOpen;
  float dEye = (length(eyeCenter / vec2(eyeRx, max(eyeRy, 0.025))) - 1.0) * min(eyeRx, max(eyeRy, 0.025)) / 1.24;
  float eyeMask = fillw(dEye, 0.18) * bodyMask;
  vec3 eyeCol = c2 * 0.22;
  col = lozOver(vec4(eyeCol, eyeMask), col);

  // Crisp glossy twin catchlight dots inside each open eye
  vec2 catchP = vec2(abs(p.x) - 0.225, p.y - 0.12);
  float dCatch = (length(catchP) - max(0.036, 0.88 * PIXEL)) / 1.24;
  float catchMask = fillw(dCatch, 0.14) * eyeMask * step(0.45, eyeOpen);
  col = lozOver(vec4(min(mix(c0, c1, 0.5) * 1.42, vec3(1.0)), catchMask * 0.96), col);

  // Cute cheerful dimple smile arc centred right between the eyes/cheeks
  vec2 smileP = p - vec2(0.0, -0.04);
  float smileR = 0.132;
  float dSmileArc = abs(length(smileP) - smileR) - max(0.026, 0.88 * PIXEL);
  float smileCut = max(dSmileArc, smileP.y + 0.048);
  float smileMask = fillw(smileCut / 1.24, 0.2) * bodyMask;
  col = lozOver(vec4(c2 * 0.28, smileMask * 0.95), col);

  // Outer glow halo in soft themes
  if (col.a < 0.01 && outerHalo > 0.005) {
    col = vec4(c0, outerHalo);
  } else {
    col.a = max(col.a, outerHalo);
  }

  return vec4(inked(col.rgb, dBody), col.a);
}`,
});

/** Radial UI pop burst: crisp expanding tick dashes around the lozenge plus a clean snap halo ring. */
export const lozengeSnapBurst = defineShape({
  name: 'lozenge-snap-burst',
  about:
    'Radial UI reaction tick marks and an expanding snap halo ring: ' +
    'c0 tick dashes, c1 bright snap inner flash and tick tips, c2 outer accent ring.',
  params: {
    /** Number of radial pop tick marks around the circle (0..14). */
    ticks: 8,
    /** Expansion progress 0..1 of the tick dashes and halo. */
    progress: 0.5,
    /** Tick dash half-thickness multiplier 0..1 (shrinks cleanly to 0 at end). */
    weight: 1,
    /** Per-play angular offset 0..1 in turns. */
    phase: 0,
    /** 1 for flat/solid themes, 0 for soft themes. */
    solid: 0,
  },
  thin: '',
  glsl: `
vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float nTicks = floor(p_ticks + 0.5);
  float wt = clamp(p_weight, 0.0, 1.5);
  if (nTicks < 0.5 || wt < 0.02) return vec4(0.0);

  float S = clamp(p_solid, 0.0, 1.0);
  float prog = clamp(p_progress, 0.0, 1.0);
  vec2 p = uv * 1.18;

  float r = length(p);
  float ang = atan(p.y, p.x) + p_phase * TURN;
  float sector = TURN / nTicks;
  float aFold = mod(ang + 0.5 * sector, sector) - 0.5 * sector;
  vec2 rp = vec2(cos(aFold) * r, sin(aFold) * r);

  // Radial comic/UI pop ticks launch outward and shrink cleanly to 0
  float innerR = mix(0.28, 0.68, prog);
  float outerR = mix(0.58, 0.92, prog);
  float midR = 0.5 * (innerR + outerR);
  float halfLen = max(0.01, 0.5 * (outerR - innerR) * wt);
  float halfW = max(0.036 * wt, 0.78 * PIXEL * step(0.18, wt));

  vec2 td = abs(rp - vec2(midR, 0.0)) - vec2(halfLen, halfW);
  float dTick = (length(max(td, 0.0)) + min(max(td.x, td.y), 0.0) - halfW * 0.45) / 1.18;

  // Clean expanding pop ring behind the ticks; cuts off cleanly in flat themes before thinning to ink
  float ringR = mix(0.32, 0.76, prog);
  float ringW = max(0.040 * wt * (1.0 - 0.72 * prog), 0.0);
  float dRing = (abs(r - ringR) - ringW) / 1.18;
  float ringCut = mix(0.004, max(0.018, 0.85 * PIXEL), S);

  float tickMask = fillw(dTick, 0.25);
  float ringMask = ringW > ringCut ? fillw(dRing, 0.25) * mix(0.62, 1.0, S) : 0.0;
  float tickHalo = (1.0 - S) * EDGE * 0.42 * halo(max(dTick, 0.0), 0.09);

  float a = max(max(tickMask, ringMask), tickHalo);
  if (a < 0.002) return vec4(0.0);

  // Alternate radial ticks between c0 (accent) and c2 (secondary) with bright c1 tips
  float alongTick = clamp((rp.x - innerR) / max(outerR - innerR, 0.05), 0.0, 1.0);
  float tickIdx = floor((ang + 0.5 * sector) / sector);
  float altTick = mod(abs(tickIdx), 2.0);
  vec3 tickBody = mix(c0, c2, altTick);
  vec3 tickCol = mix(c1, tickBody, smoothstep(0.15, 0.85, alongTick));
  vec3 rgb = mix(c2, tickCol, clamp(tickMask / max(a, 1e-4), 0.0, 1.0));
  // Proportional ink width keeps thin ticks and rings richly coloured in toon themes
  float dClosest = min(dTick, ringW > ringCut ? dRing : 10.0);
  float featW = max(min(halfW, ringW > ringCut ? ringW : halfW), 1e-4);
  float inkD = dClosest * max(1.0, 0.095 / featW);
  return vec4(inked(rgb, inkD), a);
}`,
});
