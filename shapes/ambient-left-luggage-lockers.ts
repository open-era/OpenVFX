// Shapes for ambient.left-luggage-lockers: a painted steel station locker panel with coin slot & latch lamp,
// a gleaming brass token that catches overhead light and slips cleanly into the narrow slot, and a metallic clink star.
import { defineShape } from '../core/define.ts';

const LOCKER_GLSL = `
float lockerRBoxSd(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
vec4 lockerOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}`;

/**
 * Painted steel locker face plate with top vent louvers, brushed metallic coin-slot escutcheon,
 * narrow vertical slot mouth, and a latch indicator lamp that lights on token impact.
 * c0: painted steel panel body (secondary), c1: metallic slot bezel & rivets (primary), c2: lit slot lip & latch lamp (accent).
 */
export const lockerSlotPanel = defineShape({
  name: 'locker-slot-panel',
  about: 'A painted steel station locker panel with louver vents, coin-slot escutcheon and latch indicator lamp.',
  params: {
    /** Clink impact flash 0..1 when the brass token strikes the slot lip. */
    clink: 0,
    /** Warm slot glow and indicator lamp brightness (0.25..2.0). */
    slotGlow: 1,
    /** 1 for flat themes (fx.look.solid > 0); 0 for soft themes. */
    solid: 0,
  },
  glsl: `${LOCKER_GLSL}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float edgeFade = 1.0 - smoothstep(0.84, 0.98, max(abs(uv.x), abs(uv.y)));

  // Outer painted steel locker door panel (kept neatly within [-0.72..0.72] so halos never clip the quad).
  float dPanel = lockerRBoxSd(uv, vec2(0.66, 0.72), 0.08);
  float dInset = abs(lockerRBoxSd(uv, vec2(0.56, 0.62), 0.05)) - max(0.014, 0.75 * PIXEL);

  // Three horizontal ventilation louvers along the upper locker panel.
  float dLouvers = 10.0;
  for (int i = 0; i < 3; i++) {
    float ly = 0.49 - float(i) * 0.085;
    dLouvers = min(dLouvers, lockerRBoxSd(uv - vec2(0.0, ly), vec2(0.38, 0.018), 0.01));
  }

  // Brushed metallic coin-slot escutcheon plate centered slightly below mid-panel (y = -0.06).
  vec2 escP = uv - vec2(0.0, -0.06);
  float dEsc = lockerRBoxSd(escP, vec2(0.24, 0.28), 0.045);

  // Narrow vertical coin slot cut inside the escutcheon plate.
  float slotW = max(0.036, 0.9 * PIXEL);
  float dSlot = lockerRBoxSd(escP, vec2(slotW, 0.165), 0.014);

  // Small latch indicator lamp right beside the top-right corner of the escutcheon.
  vec2 lampP = uv - vec2(0.38, 0.12);
  float dLamp = length(lampP) - max(0.065, 1.1 * PIXEL);

  // Four corner rivets on the steel panel.
  vec2 rP = abs(uv) - vec2(0.51, 0.57);
  float dRivet = length(rP) - max(0.028, 0.85 * PIXEL);

  float panelFill = fill(dPanel);
  float panelHalo = (1.0 - S) * EDGE * 0.35 * halo(max(dPanel, 0.0), 0.12) * edgeFade;
  float escFill = fillw(dEsc, 0.08);
  float slotFill = fillw(dSlot, 0.06);
  float slotRim = fillw(abs(dSlot) - max(0.018, 0.75 * PIXEL), 0.06);
  float lampFill = fillw(dLamp, 0.08);
  float lampHalo = (1.0 - S) * EDGE * clamp(0.45 + 0.45 * p_slotGlow, 0.2, 1.2) * halo(max(dLamp, 0.0), 0.14 + 0.06 * p_slotGlow) * (0.45 + 0.55 * p_clink) * edgeFade;
  float slotHalo = (1.0 - S) * EDGE * clamp(0.4 + 0.45 * p_slotGlow, 0.2, 1.2) * halo(max(dSlot, 0.0), 0.12 + 0.06 * p_clink) * (0.35 + 0.65 * p_clink) * edgeFade;

  // Overhead station light gradient across the painted steel face.
  float sheen = smoothstep(-0.65, 0.75, uv.y);
  vec3 steelRgb = mix(c0 * 0.78, mix(c0, c1, 0.24), sheen);
  steelRgb = mix(steelRgb, c1, fillw(dInset, 0.06) * 0.55);
  steelRgb = mix(steelRgb, c0 * 0.52, fillw(dLouvers, 0.06) * 0.85);
  steelRgb = mix(steelRgb, c1, fillw(dRivet, 0.06) * 0.9);

  // Escutcheon bezel in gleaming primary metal; slot mouth darkens inside while its lip flares accent on clink.
  vec3 escRgb = mix(c1, mix(c1, c2, 0.35), clamp(0.2 + 0.45 * p_clink, 0.0, 0.75));
  vec3 bodyRgb = mix(steelRgb, escRgb, escFill);
  bodyRgb = mix(bodyRgb, c0 * 0.32, slotFill * (1.0 - 0.55 * p_clink));
  bodyRgb = mix(bodyRgb, c2, clamp(slotRim * (0.48 + 0.52 * p_clink) * clamp(p_slotGlow, 0.3, 1.6), 0.0, 1.0));
  bodyRgb = mix(bodyRgb, c2, lampFill * (0.62 + 0.38 * p_clink));
  // Station locker painted accent band across the lower door face (visible in both soft and flat themes).
  float stripeA = fillw(lockerRBoxSd(uv - vec2(0.0, -0.5), vec2(0.54, 0.08), 0.02), 0.06);
  bodyRgb = mix(bodyRgb, c2, stripeA * 0.75);

  vec4 softCol = vec4(c0, panelHalo);
  softCol = lockerOver(vec4(bodyRgb, panelFill * 0.94), softCol);
  softCol = lockerOver(vec4(c2, clamp(max(slotHalo, lampHalo), 0.0, 0.92)), softCol);

  // Flat-theme crisp stylized painted steel locker panel with vivid accent slot lip, latch lamp and station band.
  vec3 flatRgb = mix(c0, c1, fillw(dInset, 0.06) * 0.5);
  flatRgb = mix(flatRgb, c1, max(fillw(dRivet, 0.06), fillw(dLouvers, 0.06) * 0.65));
  flatRgb = mix(flatRgb, c1, escFill);
  flatRgb = mix(flatRgb, c0 * 0.55, slotFill);
  flatRgb = mix(flatRgb, c2, max(slotRim * step(0.15, p_slotGlow), lampFill));
  flatRgb = mix(flatRgb, c2, stripeA * 0.95);
  vec4 flatCol = vec4(inked(flatRgb, dPanel), panelFill * step(0.75 * px, 0.08));

  return mix(softCol, flatCol, S);
}`,
});

/**
 * A gleaming milled-edge brass token that catches overhead station light and slips cleanly into the narrow slot.
 * c0: brass token body (primary), c1: overhead specular light slash (core), c2: embossed ring & center stamp (accent).
 */
export const lockerBrassToken = defineShape({
  name: 'locker-brass-token',
  about: 'A circular milled-edge brass token with a sweeping overhead light glint that clips cleanly as it enters a slot.',
  params: {
    /** Coin radius in uv space (kept <= 0.62 so halos never clip the quad edge). */
    radius: 0.56,
    /** Horizontal perspective foreshortening as the coin turns edge-on into the narrow slot (0.28..1.0). */
    turn: 0.78,
    /** Position of the overhead specular light slash across the face (-1..1). */
    slash: 0,
    /** Local uv y-level below which the token has slid inside the narrow steel slot (-1.2 = fully visible, +0.8 = swallowed). */
    clipY: -1.2,
    /** 1 for flat themes; 0 for soft themes. */
    solid: 0,
  },
  glsl: `${LOCKER_GLSL}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float edgeFade = 1.0 - smoothstep(0.84, 0.98, max(abs(uv.x), abs(uv.y)));

  // Smoothly clip the lower portion of the token as it slips behind the narrow slot lip.
  float aboveSlot = mix(smoothstep(p_clipY - 0.04, p_clipY + 0.04, uv.y), step(p_clipY, uv.y), S);
  if (aboveSlot <= 0.001) return vec4(0.0);

  // Foreshortened brass disc turning neatly toward the narrow vertical slot.
  float rx = max(p_radius * clamp(p_turn, 0.25, 1.0), 0.14);
  float ry = p_radius;
  vec2 q = vec2(uv.x / rx, uv.y / ry);
  float r = length(q);
  float dDisc = (r - 1.0) * min(rx, ry);

  // Embossed inner coin ring and center locker stamp.
  float dInner = abs(r - 0.72) * min(rx, ry) - max(0.024, 0.75 * PIXEL);
  float dStamp = (length(q) - 0.32) * min(rx, ry);

  // Sweeping diagonal overhead-light specular slash across the brass face.
  float diag = (uv.x * 0.78 + uv.y * 0.62) - p_slash * 0.55;
  float slashA = (1.0 - smoothstep(0.02, 0.18, abs(diag)));

  float bodyA = fill(dDisc);
  float coinHalo = (1.0 - S) * EDGE * 0.6 * halo(max(dDisc, 0.0), 0.16) * edgeFade;

  vec3 brassRgb = mix(c0, c2, fillw(dInner, 0.06) * 0.75);
  brassRgb = mix(brassRgb, c2, fillw(dStamp, 0.06) * 0.45);
  brassRgb = mix(brassRgb, c1, clamp(slashA * 0.85, 0.0, 0.95));

  vec4 softCol = vec4(c0, coinHalo * aboveSlot);
  softCol = lockerOver(vec4(brassRgb, bodyA * aboveSlot), softCol);

  vec3 flatRgb = mix(c0, c2, max(fillw(dInner, 0.06), fillw(dStamp, 0.06) * 0.65));
  flatRgb = mix(flatRgb, c1, step(0.45, slashA));
  vec4 flatCol = vec4(inked(flatRgb, dDisc), bodyA * aboveSlot);

  return mix(softCol, flatCol, S);
}`,
});

/**
 * Crisp four-point metallic clink flash star snapping right at the coin-slot lip on impact.
 * c0: warm flash aura (accent), c1: bright star core (core), c2: outer glint spikes (primary).
 */
export const lockerClinkStar = defineShape({
  name: 'locker-clink-star',
  about: 'A sharp metallic four-point glint star and slot-seam flare when a brass token clinks into a slot.',
  params: {
    /** Star spike reach inside quad (<= 0.72 so halos never clip the quad border). */
    reach: 0.68,
    /** Star rotation angle in radians. */
    rot: 0,
    /** 1 for flat themes; 0 for soft themes. */
    solid: 0,
  },
  glsl: `${LOCKER_GLSL}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float edgeFade = 1.0 - smoothstep(0.84, 0.98, max(abs(uv.x), abs(uv.y)));

  vec2 p = rot2(p_rot) * uv;
  float R = clamp(p_reach, 0.1, 0.74);
  float gx = abs(p.x) / max(R, 1e-4);
  float gy = abs(p.y) / max(R * 0.2, 1e-4);
  float hx = abs(p.x) / max(R * 0.2, 1e-4);
  float hy = abs(p.y) / max(R, 1e-4);

  float spikeH = exp(-(gx * gx + gy * gy) * 2.6);
  float spikeV = exp(-(hx * hx + hy * hy) * 2.6);
  float core = exp(-dot(p, p) / max(R * R * 0.08, 1e-4));
  float softA = clamp(max(max(spikeH, spikeV), core) * edgeFade, 0.0, 1.0);
  vec3 softRgb = mix(c2, c0, clamp(max(spikeH, spikeV), 0.0, 1.0));
  softRgb = mix(softRgb, c1, clamp(core + 0.5 * max(spikeH, spikeV), 0.0, 1.0));

  float starD = min(length(vec2(gx, gy)) - 0.82, length(vec2(hx, hy)) - 0.82) * 0.16;
  float flatA = fillw(starD, 0.08);
  float flatCore = fillw(length(p) - R * 0.22, 0.06);
  vec3 flatRgb = mix(c0, c1, flatCore);

  return mix(vec4(softRgb, softA), vec4(flatRgb, flatA), S);
}`,
});
