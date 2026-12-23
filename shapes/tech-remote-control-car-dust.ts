// Custom WGSL-portable fragment shapes for tech.remote-control-car-dust:
//   - rcHandsetBody: chunky retro moulded plastic RC transmitter with beveled shell, recessed gimbal well,
//     speaker grille louvres, lamp bezel, and a telescopic antenna rising from the top edge.
//   - rcThumbStick: chunky ribbed circular thumb stick and tilted shaft moving smoothly inside the gimbal well.
//   - rcAmberLamp: warm indicator glass dome lens and radiating spill glow brightening in step with stick throw.
//
// All colours derive solely from c0, c1, c2 and inked(). Generous quad padding prevents border clipping.
import { defineShape } from '../core/define.ts';

const RC_HELPERS = `
float rcBox(vec2 p, vec2 b, float r) {
  vec2 d = abs(p) - b + vec2(r);
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}
float rcSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}
vec4 rcOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
`;

/** Chunky retro moulded RC transmitter casing, gimbal well, speaker grille, and telescopic antenna. */
export const rcHandsetBody = defineShape({
  name: 'rc-handset-body',
  about:
    'A chunky retro plastic RC handset casing with a recessed gimbal well, speaker grille louvres and telescopic whip antenna: ' +
    'c0 moulded plastic body, c1 trim dial ring, speaker grille and antenna collar, c2 bevel highlight and tip bead.',
  params: {
    /** Telescopic antenna height multiplier (0.4..1.6). */
    antenna: 1,
    /** Warm lamp spill tint intensity across the upper-left casing (0..1.8). */
    spill: 0.8,
    /** 1 for flat/solid themes, 0 for soft themes. */
    solid: 0,
  },
  thin: '',
  glsl: `${RC_HELPERS}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float antLen = clamp(p_antenna, 0.35, 1.65);
  float spill = clamp(p_spill, 0.0, 2.0);
  // Generous 1.24x margin inside quad so tall antenna tip & halos never touch border
  vec2 p = uv * 1.24;

  // 1. Main chunky moulded plastic handset casing (centered slightly lower to leave room for antenna)
  vec2 bodyPos = vec2(0.0, -0.22);
  float dCase = rcBox(p - bodyPos, vec2(0.82, 0.56), 0.14);

  // 2. Telescopic metal whip antenna rising from upper-left-center shoulder (x = -0.32, y = 0.34)
  vec2 antBase = vec2(-0.32, 0.32);
  float tipY = 0.32 + 0.42 * antLen;
  vec2 antTip = vec2(-0.32, tipY);
  float antW = max(0.024, 0.85 * PIXEL);
  float dAntStem = rcSeg(p, antBase, antTip) - antW;
  float dAntCollar = rcBox(p - vec2(-0.32, 0.36), vec2(0.072, 0.048), 0.018);
  float dAntBall = length(p - antTip) - 0.048;
  float dAnt = min(min(dAntStem, dAntCollar), dAntBall);

  float dAll = min(dCase, dAnt) / 1.24;

  // Antenna stem, collar, and tip bead (behind or flush with top rim)
  float antMask = fillw(dAnt / 1.24, 0.25);
  vec3 antCol = mix(c1, c2, smoothstep(0.32, tipY, p.y) * 0.72);
  float ballMask = fillw(dAntBall / 1.24, 0.22);
  antCol = mix(antCol, c2, ballMask * 0.82);
  vec4 col = vec4(antCol, antMask * mix(0.95, 1.0, S));

  // Main chunky plastic handset body
  float caseMask = fill(dCase / 1.24);
  float topBevel = smoothstep(0.18, 0.33, p.y);
  float botBevel = (1.0 - smoothstep(-0.77, -0.62, p.y));
  vec3 bodyCol = mix(c0, mix(c0, c2, 0.42), topBevel);
  bodyCol = mix(bodyCol, c0 * 0.58, botBevel * 0.65);

  // Inner moulded faceplate inset panel
  float dPanel = rcBox(p - vec2(0.0, -0.22), vec2(0.71, 0.45), 0.09);
  float panelLine = fillw((abs(dPanel) - max(0.014, 0.75 * PIXEL)) / 1.24, 0.22) * caseMask;
  bodyCol = mix(bodyCol, c1, panelLine * mix(0.62, 0.85, S));

  // Recessed circular gimbal well on right side of handset (center = (0.24, -0.22))
  vec2 gimP = p - vec2(0.24, -0.22);
  float gimR = length(gimP);
  float dGimWell = (gimR - 0.34) / 1.24;
  float gimWellMask = fillw(dGimWell, 0.30) * caseMask;
  // Concentric moulded trim ring around gimbal well in c1
  float dGimRing = (abs(gimR - 0.34) - max(0.026, 0.85 * PIXEL)) / 1.24;
  float gimRingMask = fillw(dGimRing, 0.24) * caseMask;
  // Crosshair notch ticks on the gimbal collar (N/S/E/W)
  float crossTick = (step(abs(gimP.x), 0.022) + step(abs(gimP.y), 0.022)) * step(0.27, gimR) * step(gimR, 0.38);
  vec3 wellCol = mix(c0 * 0.42, c1 * 0.52, smoothstep(0.10, 0.34, gimR));
  bodyCol = mix(bodyCol, wellCol, gimWellMask);
  bodyCol = mix(bodyCol, mix(c1, c2, 0.35), clamp(gimRingMask + crossTick * 0.65, 0.0, 1.0));

  // Classic horizontal speaker grille louvres on lower-left (x ~ -0.56..-0.18, y ~ -0.56..-0.28)
  vec2 spkP = p - vec2(-0.37, -0.42);
  float inSpk = step(abs(spkP.x), 0.19) * step(abs(spkP.y), 0.145);
  float slotRow = abs(fract((spkP.y + 0.145) * 14.0) - 0.5);
  float slotMask = (1.0 - smoothstep(0.14, 0.26, slotRow)) * inSpk * caseMask;
  bodyCol = mix(bodyCol, c1 * 0.44, slotMask * 0.85);
  float slotRim = (1.0 - smoothstep(0.26, 0.36, slotRow)) * step(0.18, slotRow) * inSpk * caseMask;
  bodyCol = mix(bodyCol, c1, slotRim * 0.55);

  // Subtle moulded trim dial knob at middle-left (x = -0.37, y = -0.18)
  float dTrim = (length(p - vec2(-0.37, -0.18)) - 0.075) / 1.24;
  float trimMask = fillw(dTrim, 0.2) * caseMask;
  bodyCol = mix(bodyCol, mix(c1, c2, 0.40), trimMask);

  // Warm ambient lamp spill lighting the upper-left plastic face around lamp center (-0.37, 0.08)
  float lampDist = length(p - vec2(-0.37, 0.08));
  float warmWash = (1.0 - smoothstep(0.04, 0.55, lampDist)) * clamp(spill * 0.42, 0.0, 0.65) * caseMask;
  bodyCol = mix(bodyCol, mix(c1, c2, 0.55), warmWash);

  col = rcOver(vec4(bodyCol, caseMask * mix(0.96, 1.0, S)), col);

  // Soft outer rim glow in soft themes
  float outerHalo = (1.0 - S) * EDGE * 0.26 * halo(max(dAll, 0.0), 0.12);
  if (col.a < 0.01 && outerHalo > 0.005) {
    col = vec4(c0, outerHalo);
  } else {
    col.a = max(col.a, outerHalo);
  }

  // Keep ink outline thin enough on antenna stem so it stays bright and metallic in toon
  float inkScale = antMask > 0.5 && caseMask < 0.1 ? 2.4 : 1.0;
  return vec4(inked(col.rgb, dAll * inkScale), col.a);
}`,
});

/** Chunky ribbed circular thumb stick and tilted shaft moving smoothly inside the gimbal well. */
export const rcThumbStick = defineShape({
  name: 'rc-thumb-stick',
  about:
    'A chunky ribbed RC transmitter thumb stick and tilted shaft anchored at the gimbal pivot: ' +
    'c0 ribbed thumb cap, c1 specular cap grip highlight and shaft gleam, c2 recessed shaft and rim shadow.',
  params: {
    /** Horizontal stick displacement in gimbal-well coordinates (-0.35..0.35). */
    tx: 0.16,
    /** Vertical stick displacement in gimbal-well coordinates (-0.35..0.35). */
    ty: 0.10,
    /** 1 for flat/solid themes, 0 for soft themes. */
    solid: 0,
  },
  thin: '',
  glsl: `${RC_HELPERS}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  vec2 p = uv * 1.24;

  // Pivot sits at (0.24, -0.22) matching rcHandsetBody's gimbal well
  vec2 pivot = vec2(0.24, -0.22);
  vec2 capPos = pivot + vec2(p_tx, p_ty);

  // Tilted cylindrical shaft connecting pivot to displaced thumb cap
  float shaftW = max(0.056, 0.9 * PIXEL);
  float dShaft = (rcSeg(p, pivot, capPos) - shaftW) / 1.24;
  float shaftMask = fillw(dShaft, 0.26);

  // Chunky circular thumb cap with bold ribbed grip rings
  vec2 cp = p - capPos;
  float capR = length(cp);
  float dCap = (capR - 0.215) / 1.24;
  float capMask = fillw(dCap, 0.26);

  float dAll = min(dShaft, dCap);
  float softHalo = (1.0 - S) * EDGE * 0.38 * halo(max(dCap, 0.0), 0.12);
  if (shaftMask < 0.002 && capMask < 0.002 && softHalo < 0.002) return vec4(0.0);

  // Shaft shading: metallic c2 with a bright c1 specular stripe
  float shaftGrad = clamp(length(p - pivot) / max(length(capPos - pivot), 0.06), 0.0, 1.0);
  vec3 shaftCol = mix(c2 * 0.62, mix(c2, c1, 0.55), shaftGrad);
  vec4 col = vec4(shaftCol, shaftMask * mix(0.96, 1.0, S));

  // Chunky thumb cap shading: vibrant c0 body, deeper c2 rim, concentric grip ribs & upper-left glint in c1
  float rim = smoothstep(0.125, 0.21, capR);
  float rib1 = fillw((abs(capR - 0.13) - max(0.015, 0.75 * PIXEL)) / 1.24, 0.2);
  float rib2 = fillw((abs(capR - 0.062) - max(0.013, 0.75 * PIXEL)) / 1.24, 0.2);
  float glint = fillw((length(cp - vec2(-0.065, 0.072)) - 0.048) / 1.24, 0.22);

  vec3 capCol = mix(c0, c2, rim * mix(0.56, 0.50, S));
  capCol = mix(capCol, c1, clamp((rib1 * 0.52 + rib2 * 0.42 + glint * 0.80) * mix(1.0, 0.75, S), 0.0, 0.92));
  col = rcOver(vec4(capCol, capMask * mix(0.98, 1.0, S)), col);

  if (col.a < 0.01 && softHalo > 0.005) {
    col = vec4(c0, softHalo);
  } else {
    col.a = max(col.a, softHalo);
  }

  return vec4(inked(col.rgb, dAll), col.a);
}`,
});

/** Warm amber indicator glass lamp dome and radiative glow spill brightening with stick throw. */
export const rcAmberLamp = defineShape({
  name: 'rc-amber-lamp',
  about:
    'A recessed glass indicator lamp dome on the handset face that brightens and radiates warm glow in step with stick throw: ' +
    'c0 warm amber lamp body and spill, c1 hot filament core, c2 outer lamp bezel and star flare.',
  params: {
    /** Current brightness 0.2..1.8 driven by stick throw and glowWarmth. */
    bright: 1,
    /** Lamp dome size multiplier (0.55..1.65). */
    scale: 1,
    /** 1 for flat/solid themes, 0 for soft themes. */
    solid: 0,
  },
  thin: '',
  glsl: `${RC_HELPERS}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float br = clamp(p_bright, 0.0, 2.2);
  if (br < 0.02) return vec4(0.0);
  float sc = clamp(p_scale, 0.45, 1.8);
  vec2 p = uv * 1.24;

  // Positioned in the upper-left bezel of the handset at (-0.37, 0.08)
  vec2 lp = p - vec2(-0.37, 0.08);
  float r = length(lp);
  float domeR = 0.115 * sc;
  float dDome = (r - domeR) / 1.24;
  float domeMask = fillw(dDome, 0.28);

  // Outer bezel collar around the glass dome
  float bezelR = domeR + 0.032;
  float dBezel = (r - bezelR) / 1.24;
  float bezelMask = fillw(dBezel, 0.25);

  // Expanding warm glow halo (soft radial bloom in neon, crisp 4-point comic star flare + halo ring in flat themes!)
  float haloRad = (0.20 + 0.28 * min(br, 1.5)) * sc;
  float softGlow = (1.0 - S) * EDGE * clamp(0.45 + 0.55 * br, 0.0, 1.0) * halo(max(dDome, 0.0), haloRad / 1.24);

  // Crisp 4-point comic lamp glare spikes visible when lamp brightens in flat themes
  float starArm = (0.14 + 0.22 * clamp(br - 0.35, 0.0, 1.4)) * sc;
  float starW = max(0.022 * clamp(br, 0.3, 1.3), 0.78 * PIXEL);
  float dStarH = rcBox(lp, vec2(starArm, starW), starW * 0.5);
  float dStarV = rcBox(lp, vec2(starW, starArm), starW * 0.5);
  float dStar = min(dStarH, dStarV) / 1.24;
  float starMask = fillw(dStar, 0.22) * step(0.42, br) * mix(0.65, 1.0, S);

  vec4 col = vec4(c2, bezelMask * mix(0.92, 1.0, S));

  // Glass dome shading: vivid c0 glow rising toward blazing c1 filament centre in soft themes, crisp bright c0/c2 in flat themes
  float coreSpot = smoothstep(domeR * 0.95, 0.0, length(lp - vec2(-0.025 * sc, 0.025 * sc)));
  float lensRim = fillw((abs(r - domeR * 0.84) - max(0.012, 0.72 * PIXEL)) / 1.24, 0.22) * domeMask;
  vec3 hotCore = mix(c1, mix(c0, c2, 0.35), S * 0.65);
  vec3 domeCol = mix(c0 * (0.58 + 0.42 * min(br, 1.0)), hotCore, clamp(coreSpot * (0.35 + 0.62 * min(br, 1.4)) + lensRim * 0.35, 0.0, 0.96));
  col = rcOver(vec4(domeCol, domeMask), col);

  // Glare star spikes on top when lamp pushes bright (vibrant c0/c2 in flat themes so light backgrounds stay glowing!)
  vec3 starCol = mix(mix(c0, c1, 0.55), mix(c0, c2, 0.42), S);
  col = rcOver(vec4(starCol, starMask * mix(0.78, 0.96, S)), col);

  if (col.a < 0.01 && softGlow > 0.005) {
    col = vec4(mix(c0, c1, 0.28 * min(br, 1.2)), softGlow);
  } else {
    col.a = max(col.a, softGlow);
  }

  float inkD = min(dBezel, dStar) * (starMask > 0.4 && bezelMask < 0.1 ? 2.2 : 1.0);
  return vec4(inked(col.rgb, inkD), col.a);
}`,
});
