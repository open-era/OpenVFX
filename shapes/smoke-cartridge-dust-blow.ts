// Custom shape for smoke.cartridge-dust-blow:
// cartridgeBody: an iconic retro game cartridge silhouette with recessed label window, corner grip ridges,
// deep bottom connector slot with gleaming contact pins, and a thin dust fleck strip that clears as the breath sweeps across.
import { defineShape } from '../core/define.ts';

/** Retro game cartridge shell with recessed label, bottom pin slot, and dust clump that clears on breath sweep. */
export const cartridgeBody = defineShape({
  name: 'cartridge-body',
  about:
    'A retro game cartridge with stepped grip ridges, recessed front label window, bottom connector slot with contact pins, ' +
    'and a thin dust strip that clears as a breath passes left-to-right. c0 label & dust highlight, c1 plastic shell body, c2 contact pins & clean glint.',
  params: {
    /** Left-to-right breath sweep clearing the dust clump out of the bottom slot, 0..1. */
    clear: 0,
    /** Dustiness & muted slate tone factor from greyTone, 0.15..1.0. */
    dustTone: 0.55,
    /** Entry/exit geometric visibility scale 0..1 (1 = full cartridge, 0 = tucked cleanly away). */
    vis: 1,
    /** Contact-pin clean sheen sweep progress 0..1. */
    sheen: 0,
    /** 1 for flat themes (toon/pixel), 0 for soft themes. */
    solid: 0,
    /** Line/chunk scale for hard-edged styles. */
    line: 1,
  },
  thin: '',
  glsl: `
float sdBoxCart(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  float vis = clamp(p_vis, 0.0, 1.0);
  float S = clamp(p_solid, 0.0, 1.0);
  if (vis <= (S > 0.5 ? 0.24 : 0.02)) return vec4(0.0);

  vec2 q = vec2(uv.x * ASPECT, uv.y);
  // Smooth geometric scale-out toward the slot centre during exit so toon/pixel have zero translucent ghosts.
  float sc = 0.28 + 0.72 * vis;
  vec2 p = (q - vec2(0.0, -0.18 * (1.0 - vis))) / sc;

  float clear = clamp(p_clear, 0.0, 1.0);
  float dustTone = clamp(p_dustTone, 0.15, 1.0);

  // Outer plastic cartridge shell (iconic square-ish stepped casing sitting cleanly in the lower-middle frame).
  float cartW = 0.72;
  float cartH = 0.76;
  float dShell = sdBoxCart(p, vec2(cartW, cartH), 0.075);
  // Subtle top-right corner notch classic to retro cartridges.
  float dNotch = sdBoxCart(p - vec2(cartW - 0.04, cartH - 0.04), vec2(0.11, 0.11), 0.02);
  float dBody = max(dShell, -dNotch);

  // Subtle horizontal grip ribs along the upper left and right flanks.
  float inGripY = step(0.32, p.y) * step(p.y, 0.64);
  float inGripX = step(0.50, abs(p.x)) * step(abs(p.x), 0.67);
  float ribWave = abs(fract((p.y - 0.32) * 14.0) - 0.5) - 0.24;
  float dRibs = (inGripY > 0.5 && inGripX > 0.5) ? ribWave * 0.07 : 1.0;

  // Recessed front label window in the upper-middle of the shell (c0 primary).
  vec2 labelPos = vec2(p.x, p.y - 0.14);
  float dLabel = sdBoxCart(labelPos, vec2(0.49, 0.37), 0.045);

  // Abstract geometric retro horizon stripes inside the label (pure geometry, zero text/brands).
  float dLabelBand = max(abs(labelPos.y + 0.12) - 0.095, dLabel + 0.025);
  float dLabelAccent = max(abs(labelPos.y - 0.15) - 0.085, dLabel + 0.030);

  // Subtle retro grip bar along the top edge of the shell painted in c2 accent for clean 3-role balance.
  float dTopTrim = sdBoxCart(vec2(p.x + 0.06, p.y - 0.62), vec2(0.46, 0.048), 0.02);

  // Deep recessed connector slot opening across the bottom foot of the cartridge.
  vec2 slotPos = vec2(p.x, p.y + 0.57);
  float slotW = 0.54;
  float slotH = 0.145;
  float dSlot = sdBoxCart(slotPos, vec2(slotW, slotH), 0.028);

  // Neat row of 8 gleaming contact pins inside the bottom slot (c2 accent).
  float pinSpan = slotW * 1.84;
  float pinPitch = pinSpan / 8.0;
  float pinGx = (slotPos.x + pinSpan * 0.5) / pinPitch;
  float pinIdx = clamp(floor(pinGx), 0.0, 7.0);
  float pinCx = -pinSpan * 0.5 + (pinIdx + 0.5) * pinPitch;
  float pinW = max(pinPitch * 0.34, PIXEL * 0.90);
  float pinH = slotH * 0.78;
  float dPins = sdBoxCart(vec2(slotPos.x - pinCx, slotPos.y + 0.012), vec2(pinW, pinH), pinW * 0.25);

  // Thin dusty fleck strip sitting in the slot mouth at start, swept away left-to-right as the breath crosses!
  float sweepX = mix(-slotW - 0.08, slotW + 0.12, clear);
  float dustAlive = step(sweepX, slotPos.x) * (1.0 - step(0.96, clear));
  float dustW = max(0.01, (slotW - max(-slotW, sweepX)) * 0.5);
  float dustCx = 0.5 * (max(-slotW, sweepX) + slotW);
  float dustH = (0.042 + 0.038 * dustTone) * (1.0 - 0.35 * clear);
  float dDustFleck = dustAlive > 0.5
    ? sdBoxCart(vec2(slotPos.x - dustCx, slotPos.y + 0.02), vec2(dustW, dustH), dustH * 0.45)
    : 1.0;

  // Clean sheen wave gliding across the newly exposed contact pins after the dust blows off.
  float sheenX = mix(-slotW - 0.2, slotW + 0.2, clamp(p_sheen, 0.0, 1.0));
  float pinGlint = exp(-pow(abs((slotPos.x - sheenX) / 0.18), 2.0)) * step(0.02, p_sheen) * (1.0 - step(0.98, p_sheen));

  float mBody = fillw(dBody, 0.12);
  float mRibs = fillw(dRibs, 0.06) * mBody;
  float mTopTrim = fillw(dTopTrim, 0.065) * mBody;
  float mLabel = fillw(dLabel, 0.09) * mBody;
  float mBand = fillw(dLabelBand, 0.065) * mLabel;
  float mLabelAcc = fillw(dLabelAccent, 0.065) * mLabel;
  float mSlot = fillw(dSlot, 0.08) * mBody;
  float mPins = fillw(dPins, 0.065) * mSlot;
  float mDust = fillw(dDustFleck, 0.075) * mSlot;

  // Muted grey-tone shading derived strictly from c1/c0 channel averages so game recolours always reach every pixel.
  float shellLum = (c1.r + c1.g + c1.b) * 0.3333;
  vec3 mutedShell = mix(c1, vec3(shellLum), 0.30 * dustTone);
  vec3 slotDark = mutedShell * (S > 0.5 ? 0.52 : 0.42);
  vec3 dustMix = mix(c0, c1, 0.35);
  float dustLum = (dustMix.r + dustMix.g + dustMix.b) * 0.3333;
  vec3 dustCol = mix(dustMix, vec3(dustLum * 1.15), 0.35 * dustTone);

  vec3 col = mutedShell;
  float alpha = 0.0;

  if (mBody > 0.001) {
    col = mix(mutedShell, c0, 0.18 * mRibs);
    col = mix(col, c2, 0.92 * mTopTrim);
    alpha = max(alpha, mBody);
  }
  if (mLabel > 0.001) {
    vec3 lblCol = mix(c0, c1, 0.32 * mBand);
    lblCol = mix(lblCol, c2, 0.96 * mLabelAcc);
    col = mix(col, lblCol, mLabel);
    alpha = max(alpha, mLabel);
  }
  if (mSlot > 0.001) {
    col = mix(col, slotDark, mSlot);
    alpha = max(alpha, mSlot);
  }
  if (mPins > 0.001) {
    vec3 pinCol = mix(c2, c0, 0.35 * pinGlint);
    col = mix(col, pinCol, mPins);
    alpha = max(alpha, mPins);
  }
  if (mDust > 0.001) {
    col = mix(col, dustCol, mDust);
    alpha = max(alpha, mDust);
  }

  // Soft-theme subtle rim halo around the cartridge silhouette.
  float rimGlow = (1.0 - S) * EDGE * 0.24 * halo(max(dBody, 0.0), 0.08) * vis;
  if (rimGlow > alpha) {
    col = c0;
    alpha = rimGlow;
  }

  float inkD = min(dBody, max(dBody, min(dLabel * 1.4, dSlot * 1.3)));
  col = inked(col, inkD);

  return vec4(col, clamp(alpha, 0.0, 1.0));
}
`,
});
