// Custom WGSL-portable shapes for smoke.inhaler-mist-puff:
// - coatPocket: tailored wool coat pocket pouch with stitched welt and a brass zipper sliding open left-to-right.
// - capNozzle: small plastic dispenser mouth with a hinged cap that clicks cleanly back to expose the nozzle.
// - mistCloud: soft multi-lobed pale aerosol mist puff rising gently and catching diagonal hallway light.
// - hallwayRay: soft diagonal shaft of warm hallway light illuminating the rising mist cloud from behind.
import { defineShape } from '../core/define.ts';

/** Tailored coat pocket pouch with stitched welt, wool weave, and sliding zipper opening left-to-right. */
export const coatPocket = defineShape({
  name: 'inhaler-coat-pocket',
  about: 'A tailored coat pocket pouch with stitched welt and unzipping brass track: c0 coat fabric, c1 zipper track & trim, c2 zipper pull gleam.',
  params: {
    /** How far the pocket zipper has slid open from left (0) to right (1). */
    zip: 1,
    /** 1 for flat/pixel themes. */
    solid: 0,
  },
  glsl: `
vec4 pockOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
float pockBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float zp = clamp(p_zip, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  // Deep rounded coat pocket pouch inset cleanly inside quad so soft outer halo never clips.
  float rBot = uv.y < 0.05 ? 0.28 : 0.10;
  float dPocket = pockBox(uv - vec2(0.0, -0.08), vec2(0.76, 0.56), rBot);
  float pocketA = fill(dPocket);

  float haloA = (1.0 - S) * EDGE * 0.28 * halo(max(dPocket, 0.0), 0.14);
  vec4 col = vec4(mix(c0, c1, 0.35), haloA);

  // Tailored wool coat herringbone weave across the pocket pouch.
  float weave = 0.5 + 0.5 * sin(uv.x * 26.0 + uv.y * 18.0) * cos(uv.x * 26.0 - uv.y * 18.0);
  float gradY = smoothstep(-0.62, 0.44, uv.y);
  vec3 clothC = mix(c0, mix(c0, c1, 0.26), 0.24 * gradY + 0.10 * weave * (1.0 - S));

  // Stitched inner pocket outline seam following the rounded pouch contour.
  float dSeam = abs(dPocket + 0.085) - max(0.016, 0.9 * px);
  float seamDash = step(0.42, fract((uv.x + uv.y) * 9.0));
  clothC = mix(clothC, c1, fillw(dSeam, 0.22) * seamDash * 0.72 * step(uv.y, 0.22));

  // Upper welt panel along the zipper opening.
  float dWelt = pockBox(uv - vec2(0.0, 0.28), vec2(0.73, 0.15), 0.06);
  clothC = mix(clothC, mix(c0, c1, 0.40), fillw(dWelt, 0.35) * 0.55);

  // Zipper opening slot along y = 0.32: parted open left of zipX, metallic teeth closed right of zipX.
  float zipX = mix(-0.62, 0.62, zp);
  float openHalfH = mix(0.036, 0.105, smoothstep(zipX + 0.06, zipX - 0.16, uv.x) * smoothstep(-0.68, -0.44, uv.x));
  float dSlot = pockBox(uv - vec2(0.0, 0.32), vec2(0.65, openHalfH), 0.03);
  float slotA = fillw(dSlot, 0.3);
  float isOpen = smoothstep(zipX + 0.02, zipX - 0.04, uv.x);
  float teeth = 0.5 + 0.5 * sin(uv.x * 64.0);
  vec3 closedZipC = mix(c1, c2, 0.38 + 0.45 * teeth);
  vec3 openSlotC = mix(c0, c2, 0.18 * (1.0 - abs(uv.x) * 0.7));
  clothC = mix(clothC, mix(closedZipC, openSlotC, isOpen), slotA * 0.92);

  // Metallic zipper rails bordering the slot.
  float dRail = abs(abs(uv.y - 0.32) - openHalfH) - max(0.024, 1.1 * px);
  float railA = fillw(dRail, 0.25) * step(abs(uv.x), 0.65);
  clothC = mix(clothC, mix(c1, c2, 0.50), railA * 0.86);

  col = pockOver(vec4(inked(clothC, dPocket), pocketA), col);

  // Sliding brass zipper pull tab gliding left-to-right to zipX.
  vec2 tabP = uv - vec2(zipX, 0.28);
  float dSlider = pockBox(tabP - vec2(0.0, 0.04), vec2(0.08, 0.08), 0.025);
  float dPull = pockBox(tabP - vec2(0.07, -0.08), vec2(0.12, 0.06), 0.03);
  float dTab = min(dSlider, dPull);
  float tabA = fillw(dTab, 0.35);
  vec3 tabC = mix(c1, c2, 0.56 + 0.34 * smoothstep(-0.08, 0.08, tabP.y));
  col = pockOver(vec4(inked(tabC, dTab), tabA), col);

  return col;
}`,
});

/** Small plastic pocket dispenser mouth with a hinged cap that clicks cleanly back to expose the nozzle. */
export const capNozzle = defineShape({
  name: 'inhaler-cap-nozzle',
  about: 'A small plastic pocket dispenser mouth and hinged flip cap: c0 plastic body & cap, c1 nozzle gleam & click highlight, c2 mist chamber.',
  params: {
    /** How far the hinged plastic cap has clicked back (0 closed -> 1 clicked open). */
    open: 1,
    /** Brief click glint flash right as the cap snaps back, 0..1. */
    click: 0,
    /** 1 for flat/pixel themes. */
    solid: 0,
  },
  glsl: `
vec4 capOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
float capBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float op = clamp(p_open, 0.0, 1.15);
  float ck = clamp(p_click, 0.0, 1.0);

  // Compact smooth plastic body & nozzle collar emerging proudly out of the coat pocket mouth.
  float dBody = capBox(uv - vec2(0.0, -0.28), vec2(0.42, 0.38), 0.13);
  float dNozzle = capBox(uv - vec2(0.0, 0.14), vec2(0.26, 0.15), 0.055);
  float dBase = min(dBody, dNozzle);

  // Hinged plastic flip cap pivoting cleanly backward around hinge (-0.30, 0.16).
  vec2 hinge = vec2(-0.30, 0.16);
  float ang = -op * 2.15;
  vec2 cp = rot2(ang) * (uv - hinge) + hinge;
  float dCap = capBox(cp - vec2(0.0, 0.28), vec2(0.35, 0.14), 0.075);

  float dAll = min(dBase, dCap);

  float haloA = (1.0 - S) * EDGE * 0.32 * halo(max(dAll, 0.0), 0.12);
  vec4 col = vec4(mix(c0, c1, 0.42), haloA);

  float baseA = fill(dBase);
  float cyl = clamp(uv.x / 0.42, -1.0, 1.0);
  vec3 bodyC = mix(c0, c2, 0.22 + 0.24 * smoothstep(-0.2, 0.8, cyl));
  float dSpec = capBox(uv - vec2(-0.20, -0.24), vec2(0.06, 0.24), 0.045);
  bodyC = mix(bodyC, c1, fillw(dSpec, 0.25) * 0.68);

  // Recessed mist nozzle port at top of collar.
  float dPort = capBox(uv - vec2(0.0, 0.20), vec2(0.16, 0.07), 0.032);
  bodyC = mix(bodyC, mix(c2, c1, 0.58), fillw(dPort, 0.25) * 0.92);
  col = capOver(vec4(inked(bodyC, dBase), baseA), col);

  // Hinged plastic cap clicking back.
  float capA = fillw(dCap, 0.45);
  vec3 capC = mix(c0, c1, 0.28 + 0.34 * smoothstep(0.16, 0.40, cp.y));
  col = capOver(vec4(inked(capC, dCap), capA), col);

  // Crisp mechanical click sparkle right at the cap latch as it snaps back.
  vec2 gp = uv - vec2(-0.18, 0.36);
  float starR = length(gp);
  float starRay = max(
    (1.0 - smoothstep(0.0, 0.048, abs(gp.x))) * (1.0 - smoothstep(0.0, 0.28 * ck, abs(gp.y))),
    (1.0 - smoothstep(0.0, 0.048, abs(gp.y))) * (1.0 - smoothstep(0.0, 0.28 * ck, abs(gp.x)))
  );
  float clickA = max(starRay, (1.0 - S) * EDGE * 0.72 * halo(starR, 0.22 * max(ck, 0.01))) * step(0.05, ck);
  col = capOver(vec4(c1, clamp(clickA * ck, 0.0, 1.0)), col);

  return col;
}`,
});

/** Soft multi-lobed pale aerosol mist puff rising gently and catching diagonal hallway light. */
export const mistCloud = defineShape({
  name: 'inhaler-mist-cloud',
  about: 'A soft multi-lobed pale mist puff catching hallway light: c0 pale mist body, c1 sunlit upper edge, c2 cool shadowed underside.',
  params: {
    /** Expansion & thinning progress, 0 (compact nozzle burst) -> 1 (dispersed thin cloud). */
    spread: 0.5,
    /** Hallway light illumination strength on the upper-left face, 0..1.8. */
    lit: 1,
    /** Per-play random lobe offset in 0..1. */
    phase: 0,
    /** 1 for flat/pixel themes. */
    solid: 0,
  },
  glsl: `
float sminMist(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 1e-4), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float sp = clamp(p_spread, 0.0, 1.0);
  float lt = clamp(p_lit, 0.2, 2.0);
  float ph = p_phase * 6.2831853;

  // Four organic billowing aerosol lobes kept cleanly inside [-0.78, 0.78] so outer mist halo never clips.
  float drift = 0.05 * sin(ph + sp * 2.2);
  float rMain = mix(0.24, 0.43, sp);
  float d0 = length(uv - vec2(drift, 0.04 * sp)) - rMain;
  float d1 = length(uv - vec2(-0.24 - 0.10 * sp, -0.06 + 0.04 * sp)) - rMain * 0.78;
  float d2 = length(uv - vec2(0.25 + 0.11 * sp, -0.02 + 0.06 * sp)) - rMain * 0.75;
  float d3 = length(uv - vec2(-0.04 + drift, 0.22 + 0.08 * sp)) - rMain * 0.68;

  float d = sminMist(sminMist(d0, d1, 0.18), sminMist(d2, d3, 0.18), 0.18);
  float wisp = (1.0 - S) * 0.04 * (vnoise(uv * 4.5 + vec2(p_phase * 7.0, -sp * 1.8)) - 0.5);
  float dWisp = d + wisp;

  float bodyA = fill(dWisp);
  float silkyA = (1.0 - smoothstep(-0.20, 0.22, dWisp)) * 0.92;
  float softHalo = (1.0 - S) * EDGE * 0.52 * halo(max(dWisp, 0.0), 0.18);
  float a = mix(max(silkyA, softHalo), bodyA, S);

  // Diagonal hallway light falling from upper-left onto the rising pale mist (kept airy & luminous!).
  float lightDot = clamp((-uv.x * 0.62 + uv.y * 0.78) * 1.15 + 0.52, 0.0, 1.0);
  float litBand = mix(lightDot, step(0.42, lightDot), S * 0.75);

  vec3 mistC = mix(c2, c0, 0.48 + 0.52 * litBand);
  mistC = mix(mistC, c1, clamp(smoothstep(0.38, 0.94, lightDot) * (0.58 + 0.34 * lt), 0.0, 0.96));

  vec3 finalC = mix(mistC, inked(mistC, d), S * 0.72);
  return vec4(finalC, clamp(a, 0.0, 1.0));
}`,
});

/** Slanted shaft of warm hallway light catching the rising mist puff from behind. */
export const hallwayRay = defineShape({
  name: 'inhaler-hallway-ray',
  about: 'A soft slanted hallway light shaft framing the rising mist: c0 core light, c1 warm mist bounce, c2 accent rim.',
  params: {
    /** Width and intensity of the hallway light shaft, 0.3..1.8. */
    beam: 1,
    /** 1 for flat/pixel themes. */
    solid: 0,
  },
  glsl: `
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float bm = clamp(p_beam, 0.25, 2.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  // Rotate coordinates to align with a gentle 32-degree diagonal hallway window beam from upper-left.
  vec2 q = rot2(-0.56) * uv;
  float halfW = (0.20 + 0.13 * bm) * mix(1.0, 0.72, S);
  float halfLen = 0.68;

  // Tapered end fade well inside quad edges (zero border clipping!).
  float alongMask = smoothstep(halfLen, halfLen * 0.24, abs(q.y));
  float dMain = abs(q.x) - halfW * (0.75 + 0.3 * clamp(-q.y, -0.5, 0.5));
  float dSub = abs(q.x - halfW * 1.45) - max(halfW * 0.28, 1.3 * px);

  float softA = (1.0 - S) * max(
    halo(max(dMain, 0.0), 0.22) * 0.45,
    halo(max(dSub, 0.0), 0.14) * 0.26
  ) * alongMask;

  // In flat/pixel themes, two clean diagonal sunlit backdrop rays flanking the rising mist.
  float flatW1 = max(0.055 * (0.6 + 0.4 * bm), 1.6 * px);
  float flatW2 = max(0.028 * (0.6 + 0.4 * bm), 1.3 * px);
  float flatLen = step(abs(q.y), 0.58);
  float flatA = S * max(
    fillw(abs(q.x + 0.16) - flatW1, 0.25),
    fillw(abs(q.x - 0.18) - flatW2, 0.22)
  ) * flatLen;

  float a = max(softA, flatA * 0.85);
  vec3 rgb = mix(mix(c2, c1, 0.55), c0, clamp(1.0 - abs(q.x) * 2.0, 0.0, 1.0));
  return vec4(rgb, clamp(a, 0.0, 1.0));
}`,
});
