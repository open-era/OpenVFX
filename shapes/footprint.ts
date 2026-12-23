// A glowing magical or ghostly footprint mark for ground space, pointing along +x (toes forward, heel back).
// Supports 0..5 toes (0 draws a sleek sole/boot mark), an optional glowing arcane rune etched in the sole,
// smooth cooling from hot core through primary to secondary, and ghost-free shrink dissolution in flat themes.
import { defineShape } from '../core/define.ts';

export const footprintMark = defineShape({
  name: 'footprint-mark',
  about: 'A glowing footprint mark pointing along +x with optional toe dots, an etched inner rune, cooling colour shift and clean flat-theme exit. Use with space: ground.',
  params: {
    /** 0..5 toe pads in front of the ball of the foot (rounded). 0 draws a sleek boot/rune sole. */
    toes: 4,
    /** Strength of the etched glowing rune inside the sole (0 plain footprint, 1 vivid arcane sigil). */
    rune: 0.4,
    /** Heat 1 (bright touchdown flash) cooling down to 0 (faint cooled glow). */
    heat: 1,
    /** Presence 1..0; in soft themes fades alpha smoothly, in flat themes shrinks cleanly to 0 with no ghost. */
    life: 1,
    /** Halo strength multiplier (0.3..1.8). */
    halo: 1,
    /** 1 for flat themes (toon/pixel), 0 for soft glowing themes. */
    solid: 0,
  },
  glsl: `float fpSmin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 1e-4), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
float fpEll(vec2 p, vec2 c, vec2 r) {
  vec2 q = (p - c) / r;
  return (length(q) - 1.0) * min(r.x, r.y);
}
float fpSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  return length(pa - ba * clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0));
}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float L = clamp(p_life, 0.0, 1.0);
  if (L <= 0.002) return vec4(0.0);

  // In flat themes (toon/pixel), shrink the whole mark cleanly to 0 near the end so no grey smudge or checker lingers.
  float scale = mix(1.0, pow(L, 0.68), S);
  if (scale <= 0.04) return vec4(0.0);
  vec2 p = uv / scale;

  float toesN = clamp(floor(p_toes + 0.5), 0.0, 5.0);
  // Shift sole slightly forward when there are no toes so a boot/rune print stays centered on (0, 0).
  float xShift = toesN < 0.5 ? 0.1 : 0.0;
  vec2 sp = vec2(p.x - xShift, p.y);

  // Organic footprint sole pointing along +x: rounded heel, pinched arch bridge, broader forefoot ball.
  float dHeel = fpEll(sp, vec2(-0.44, -0.02), vec2(0.23, 0.195));
  float dBridge = fpEll(sp, vec2(-0.16, -0.055), vec2(0.23, 0.135));
  float dBall = fpEll(sp, vec2(0.10, 0.015), vec2(0.235, 0.24));
  float dSole = fpSmin(fpSmin(dHeel, dBridge, 0.13), dBall, 0.13);
  // Subtle medial arch indentation on the +y inner side so the silhouette reads unmistakably as a foot.
  float dArch = length(sp - vec2(-0.16, 0.25)) - 0.165;
  dSole = max(dSole, -dArch);

  // Toe dots arced cleanly ahead of the forefoot ball along +x, with clear gap even in pixel art.
  // Keep loop fixed at 5 iterations (no early break, safe for Direct3D derivatives).
  float dToes = 9.0;
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    float live = fi < toesN ? 1.0 : 0.0;
    float frac = toesN > 1.5 ? fi / max(toesN - 1.0, 1.0) : 0.5;
    // Fan toes from big toe (+y side, slightly further forward) down to little toe (-y side).
    float ty = mix(0.285, -0.265, frac);
    float tx = 0.58 - 0.135 * frac * frac - 0.03 * abs(frac - 0.25);
    float tr = mix(0.098, 0.064, frac) * (toesN <= 3.5 ? 1.15 : 1.0);
    // Keep toes at least 1.15 art pixels wide in pixel themes so every toe reads cleanly.
    float minR = max(tr, 1.15 * PIXEL * S / max(scale, 0.15));
    float dt = fpEll(p, vec2(tx, ty), vec2(minR * 1.08, minR * 0.92));
    dToes = min(dToes, mix(9.0, dt, live));
  }

  float dAll = min(dSole, dToes) * scale;
  float guard = 1.0 - smoothstep(0.86, 0.98, max(abs(uv.x), abs(uv.y)));

  // Sharp fill factor so both sole and small toe pads keep crisp silhouettes in every theme.
  float k = mix(2.2, 2.8, S);
  float soleA = fill(dSole * scale * k);
  float toeA = fill(dToes * scale * k);
  float bodyA = max(soleA, toeA) * guard;

  // Etched glowing arcane rune inside the sole: a crisp forward chevron + spine + diamond centre.
  float dRune = 9.0;
  vec2 rp = sp - vec2(-0.11, -0.01);
  dRune = min(dRune, fpSeg(rp, vec2(-0.24, 0.0), vec2(0.22, 0.0)));
  dRune = min(dRune, fpSeg(rp, vec2(0.02, 0.13), vec2(0.22, 0.0)));
  dRune = min(dRune, fpSeg(rp, vec2(0.02, -0.13), vec2(0.22, 0.0)));
  dRune = min(dRune, fpSeg(rp, vec2(-0.18, 0.095), vec2(-0.04, 0.0)));
  dRune = min(dRune, fpSeg(rp, vec2(-0.18, -0.095), vec2(-0.04, 0.0)));
  float runeW = max(0.032, 0.85 * PIXEL * S / max(scale, 0.15));
  float runeMask = (1.0 - smoothstep(-0.045, 0.0, dSole)) * clamp(p_rune, 0.0, 1.0);
  float runeLine = (1.0 - smoothstep(runeW * 0.5, runeW * 1.35, dRune)) * runeMask;
  // Subtle recessed groove beside the rune so it reads clearly even when the print is bright.
  float runeGroove = (1.0 - smoothstep(runeW * 1.1, runeW * 2.4, dRune)) * (1.0 - runeLine) * runeMask;

  // Cooling colour gradient: bright touchdown flash (c0 core) -> main colour (c1 primary) -> deep cooled glow (c2 secondary).
  float H = clamp(p_heat, 0.0, 1.0);
  float rim = smoothstep(-0.14 * scale, 0.0, dAll);
  float inner = clamp(1.0 - rim, 0.0, 1.0);
  // Hot core concentrates at the centre of the sole & toes when fresh, receding to rune & centre as it cools.
  float hotBand = clamp(inner * (0.08 + 0.88 * H) + runeLine * (0.72 + 0.35 * H) + 0.16 * (p_halo - 1.0) * H - runeGroove * 0.35, 0.0, 1.0);
  vec3 col = mix(c2, c1, smoothstep(0.05, 0.68, H * 0.82 + inner * 0.32 + runeLine * 0.65 - runeGroove * 0.35));
  col = mix(col, c0, smoothstep(0.45, 0.9, hotBand));

  // Crisp ink outline in toon, scaled gently on small toes so toes stay brightly coloured instead of solid ink.
  float inkD = min(dSole * scale, dToes * scale * 1.6);
  col = inked(col, inkD);

  // Soft magical floor glow on glowing themes; scales with p_halo, cools with H and fades cleanly with L.
  float haloR = clamp(0.16 * p_halo, 0.05, 0.28);
  float glowA = (1.0 - S) * EDGE * clamp(0.38 + 0.55 * H, 0.0, 1.0) * clamp(p_halo, 0.25, 1.8) * halo(max(dAll, 0.0), haloR) * L * guard;
  vec3 glowRgb = mix(c2, mix(c1, c0, H * 0.5), clamp(H * 0.85 + 0.15, 0.0, 1.0));

  float alphaBody = bodyA * mix(pow(L, 0.85), 1.0, S);
  float a = alphaBody + glowA * (1.0 - alphaBody);
  vec3 rgb = (col * alphaBody + glowRgb * glowA * (1.0 - alphaBody)) / max(a, 1e-4);
  return vec4(rgb, clamp(a, 0.0, 1.0));
}`,
});
