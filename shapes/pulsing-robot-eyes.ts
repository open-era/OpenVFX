// Shapes for tech.pulsing-robot-eyes: a rounded robot head plate with brow ridge, ear pods and mouth grille;
// a pair of glowing optic lenses with slanted mechanical brows, hot pulsing pupils and soft glow; and expanding
// energy rings that radiate from each eye with every beat of the pulse.
//
// All cyclic motion reads whole cycles of U per period so the 2 s sustained loop closes with no seam.
import { defineShape } from '../core/define.ts';

/** The robot head shell (object part). c0 plate metal, c1 bright trim/brow, c2 status lights. */
export const pulsingRobotFace = defineShape({
  name: 'pulsing-robot-face',
  about:
    'A rounded robot head plate with a tapered jaw, ear pods, twin top nubs, brow ridge, bevel rim, forehead light strip, ear lamps, cheek vents and a three-slot mouth grille: c0 metal plate, c1 trim, c2 lights.',
  params: {
    /** 1 for flat/opaque styles (fx.look.solid > 0), 0 for soft translucent glow. */
    solid: 0,
    /** Pulse beat envelope 0..2: swells the forehead strip and ear lamps on each beat. */
    pulse: 0,
  },
  glsl: `float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 d = abs(p) - b + r;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}
float sminU(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float beat = clamp(p_pulse, 0.0, 2.0);

  // Rounded cranium tapering into a jaw plate, with side ear pods and twin top sensor nubs.
  float dCran = sdRoundBox(uv - vec2(0.0, 0.05), vec2(0.78, 0.60), 0.20);
  float dJaw = sdRoundBox(uv - vec2(0.0, -0.42), vec2(0.54, 0.28), 0.16);
  float dHead = sminU(dCran, dJaw, 0.14);
  float dEar = min(sdRoundBox(uv - vec2(-0.80, 0.02), vec2(0.055, 0.17), 0.045),
                   sdRoundBox(uv - vec2(0.80, 0.02), vec2(0.055, 0.17), 0.045));
  float dNub = min(sdRoundBox(uv - vec2(-0.44, 0.65), vec2(0.065, 0.075), 0.03),
                   sdRoundBox(uv - vec2(0.44, 0.65), vec2(0.065, 0.075), 0.03));
  float dBody = min(min(dHead, dEar), dNub);
  float outerMask = 1.0 - smoothstep(0.88, 0.985, max(abs(uv.x), abs(uv.y)));

  // Brushed metal plate: top-lit sheen over secondary, darkening toward the rim.
  float sheen = clamp(0.5 + 0.55 * (uv.y + 0.06), 0.0, 1.0);
  vec3 metal = c0 * mix(0.40, 0.80, sheen);
  metal *= 1.0 - 0.20 * smoothstep(0.35, 0.90, length(uv * vec2(0.92, 0.88)));

  // Inset panel groove of the cranium and the jaw split line.
  float seam = fillw(abs(dCran + 0.115) - 0.013, 0.05) * step(dCran, -0.06);
  metal = mix(metal, c0 * 0.22, seam * 0.85);
  float dJawLine = max(abs(uv.y + 0.15) - 0.012, abs(uv.x) - 0.56);
  metal = mix(metal, c0 * 0.22, fillw(dJawLine, 0.05) * 0.8);

  // Raised brow ridge plate with a dark seam ring.
  float dBrow = sdRoundBox(uv - vec2(0.0, 0.455), vec2(0.50, 0.070), 0.05);
  metal = mix(metal, c0 * 0.20, fillw(abs(dBrow) - 0.013, 0.05) * 0.9);
  metal = mix(metal, mix(c1, c2, 0.10 + 0.20 * min(beat, 1.5)), fillw(dBrow, 0.16));

  // Raised bevel rim inside the outer edge of the whole shell.
  float rim = fillw(abs(dBody + 0.048) - 0.022, 0.07) * step(dBody, 0.0);
  metal = mix(metal, mix(c0, c1, 0.62), rim * 0.85);

  // Forehead status strip that breathes on each beat.
  float ledHalfH = max(0.024 + 0.014 * min(beat, 1.5), PIXEL * 1.2);
  float dLed = sdRoundBox(uv - vec2(0.0, 0.585), vec2(0.14 + 0.04 * min(beat, 1.5), ledHalfH), 0.018);
  metal = mix(metal, c2, fillw(dLed, 0.08));

  // Ear pod lamps with a dark seat.
  float podR = max(0.022 + 0.010 * beat, PIXEL * 1.1);
  float dPod = min(length(uv - vec2(-0.80, 0.085)), length(uv - vec2(0.80, 0.085))) - podR;
  metal = mix(metal, c0 * 0.20, fillw(dPod - 0.024, 0.08));
  metal = mix(metal, c2, fillw(dPod, 0.08));

  // Recessed mouth grille panel with three dark horizontal vent slots.
  float dPanel = sdRoundBox(uv - vec2(0.0, -0.40), vec2(0.26, 0.15), 0.05);
  metal = mix(metal, c0 * 0.30, fillw(dPanel, 0.18) * 0.9);
  float slotH = max(0.026, PIXEL * 0.65);
  float dSlot = min(sdRoundBox(uv - vec2(0.0, -0.30), vec2(0.175, slotH), 0.018),
                min(sdRoundBox(uv - vec2(0.0, -0.40), vec2(0.175, slotH), 0.018),
                    sdRoundBox(uv - vec2(0.0, -0.50), vec2(0.175, slotH), 0.018)));
  metal = mix(metal, c0 * 0.10, fillw(dSlot, 0.07));

  // Cheek vents: two short slanted grooves on each side of the jaw.
  vec2 sm = vec2(abs(uv.x), uv.y);
  vec2 vl = rot2(0.30) * (sm - vec2(0.56, -0.34));
  float dVent = min(sdRoundBox(vl - vec2(0.0, 0.045), vec2(0.082, 0.016), 0.014),
                    sdRoundBox(vl - vec2(0.0, -0.045), vec2(0.082, 0.016), 0.014));
  metal = mix(metal, c0 * 0.18, fillw(dVent, 0.06) * 0.85);

  float body = fill(dBody);
  float haloA = (1.0 - S) * EDGE * 0.42 * halo(max(dBody, 0.0), 0.06) * outerMask;
  float a = max(body, haloA);
  vec3 finalCol = inked(metal, dBody * 1.35);
  vec3 haloCol = mix(c1, c0, 0.45);
  vec3 rgb = mix(haloCol, finalCol, clamp(body / max(a, 1e-4), 0.0, 1.0));
  return vec4(rgb, a);
}`,
});

/** Twin pulsing robot optic eyes. c0 accent iris and housing, c1 primary rim, c2 core hot pupil. */
export const pulsingRobotEyes = defineShape({
  name: 'pulsing-robot-eyes',
  about:
    'A mirrored pair of circular robot optic lenses in metal sockets with slanted mechanical brow shutters, accent irises, primary rim rings, hot core pupils that swell with a pulse and soft outer glow.',
  params: {
    /** Half-distance between the two eye centres, in quad uv units. */
    sep: 0.42,
    /** Radius of each lens, in quad uv units. */
    rad: 0.25,
    /** Vertical centre of the eyes, in quad uv units. */
    y: 0.05,
    /** 0 for round open optics, 1 for angry slanted brow shutters over the top of each lens. */
    slant: 0.55,
    /** Pupil radius as a share of the lens radius. */
    pupil: 0.45,
    /** Pulse beat envelope 0..2: swells the pupil and switches the rim toward the hot core colour. */
    pulse: 0,
    /** 1 for flat/opaque styles (fx.look.solid > 0), 0 for soft glowing themes. */
    solid: 0,
  },
  thin: 'rad',
  glsl: `vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float rad = max(p_rad, 0.03);
  float pulse = clamp(p_pulse, 0.0, 2.0);
  float side = uv.x >= 0.0 ? 1.0 : -1.0;
  vec2 q = vec2(side * uv.x - p_sep, uv.y - p_y);
  float r = length(q);
  float rn = r / rad;

  // Slanted upper brow shutter: the lens shows below a lid line, leaving metal above it.
  float topLine = rad * (mix(1.16, 0.22, p_slant) + p_slant * 0.50 * (q.x / rad));
  float dHouse = r - rad * 1.13;
  float dLensOpen = max(r - rad, q.y - topLine);
  float dShutter = max(dHouse, topLine - q.y);
  float outerMask = 1.0 - smoothstep(0.88, 0.99, max(abs(uv.x), abs(uv.y)));

  // Metal socket ring with a bright bevel in primary.
  float hShade = clamp(0.5 + 0.55 * (q.y / rad), 0.0, 1.0);
  vec3 housing = mix(c0 * 0.34, c0 * 0.60, hShade);
  float rimBand = clamp(1.0 - abs(rn - 1.075) / 0.055, 0.0, 1.0);
  housing = mix(housing, c1, rimBand * 0.75);

  // Iris lens: accent body with an aperture groove, primary outer rim flashing toward core on the beat.
  vec3 lensCol = mix(c0, c0 * 0.76, smoothstep(0.15, 0.75, rn));
  float groove = clamp(1.0 - abs(rn - 0.70) / 0.040, 0.0, 1.0);
  lensCol = mix(lensCol, c1 * 0.85, groove * 0.55);
  lensCol = mix(lensCol, c1, 0.12 * min(pulse, 1.5));
  float rimLens = smoothstep(0.84, 0.90, rn);
  vec3 rimCol = mix(c1, c2, clamp(0.10 + 0.48 * min(pulse, 1.6), 0.0, 0.85));
  lensCol = mix(lensCol, rimCol, rimLens);

  // Hot core pupil that swells on each pulse, offered by a dark aperture ring.
  float grow = 1.0 + 0.20 * pulse;
  float pr = min(rad * clamp(p_pupil, 0.15, 0.9) * grow, rad * 0.93);
  float dPupil = r - pr;
  vec3 pupilCol = mix(c1, c2, smoothstep(pr, 0.0, r) * 0.85 + 0.15);
  float pupilRing = clamp(1.0 - abs(r - pr - rad * 0.055) / (rad * 0.045), 0.0, 1.0);
  lensCol = mix(lensCol, c0 * 0.28, pupilRing * 0.85);
  lensCol = mix(lensCol, pupilCol, fillw(dPupil, max(pr * 1.6, 0.08)));

  // Brow shutter metal in a distinct darkened primary tone, with a bright hot lid edge.
  vec3 shutterCol = mix(c1 * 0.56, c0 * 0.34, 0.22);
  shutterCol *= mix(0.82, 1.0, clamp(0.5 + 0.5 * (q.y / rad), 0.0, 1.0));
  float lidEdge = clamp(1.0 - abs(q.y - topLine) / (rad * 0.08), 0.0, 1.0);
  shutterCol = mix(shutterCol, c2, lidEdge * 0.85 * step(r, rad * 1.13));

  float house = fillw(dHouse, rad * 2.4);
  float lensMask = fillw(dLensOpen, rad * 2.2);
  float shutterMask = fillw(dShutter, rad * 2.4);

  vec3 col = housing;
  col = mix(col, shutterCol, shutterMask);
  col = mix(col, inked(lensCol, dLensOpen * 1.5), lensMask);

  // Soft outer optical glow that swells with the pulse (soft themes only; flat stays opaque).
  float haloR = rad * (0.42 + 0.14 * min(pulse, 2.0));
  float haloA = (1.0 - S) * EDGE * (0.42 + 0.30 * min(pulse, 2.0)) * halo(max(dHouse, 0.0), haloR) * outerMask;
  float a = max(house, haloA);
  vec3 finalCol = inked(col, dHouse * 1.7);
  vec3 haloCol = mix(c1, c2, 0.25 + 0.30 * min(pulse, 1.5));
  vec3 rgb = mix(haloCol, finalCol, clamp(house / max(a, 1e-4), 0.0, 1.0));
  return vec4(rgb, a);
}`,
});

/** Expanding pulse rings radiated from each eye. c0 accent, c1 primary, c2 core. */
export const pulsingRobotPulseRings = defineShape({
  name: 'pulsing-robot-pulse-rings',
  about:
    'A pair of thin energy rings expanding outward from the twin robot eyes on every beat, hot core at birth cooling to primary and accent as they widen and fade.',
  params: {
    /** Half-distance between the two eye centres, in quad uv units. */
    sep: 0.38,
    /** Vertical centre of the eyes, in quad uv units. */
    y: 0.05,
    /** Eye lens radius, in quad uv units: the rings start just around the eye sockets. */
    base: 0.22,
    /** Distance the rings travel outward from the eye sockets, in quad uv units. */
    travel: 0.43,
    /** Full stroke width of a ring at birth, in quad uv units. */
    width: 0.043,
    /** Whole beats per period; rounded inside the shader so the loop closes. */
    beats: 2,
    /** Ring width and glow strength 0..2, driven by the pulse depth. */
    power: 1.1,
    /** Per-play pulse phase offset in turns, 0..1, shared with the eye pulse so rings emit on each beat. */
    phase: 0,
    /** 1 for flat/opaque styles (fx.look.solid > 0), 0 for soft glowing themes. */
    solid: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float side = uv.x >= 0.0 ? 1.0 : -1.0;
  vec2 q = vec2(side * uv.x - p_sep, uv.y - p_y);
  float r = length(q);

  float beats = max(floor(p_beats + 0.5), 1.0);
  float b = fract(U * beats + p_phase);
  float e = 1.0 - (1.0 - b) * (1.0 - b);
  float rNow = p_base * 1.10 + p_travel * e;
  float power = clamp(p_power, 0.0, 2.0);

  float wSoft = p_width * (1.0 - 0.55 * b);
  float wFlat = p_width * (1.0 - 0.25 * b);
  float w = mix(wSoft, wFlat, S) * (0.5 + 0.5 * power);
  float minW = step(0.0001, PIXEL) * PIXEL * 2.0;
  w = max(w, minW);
  float cut = step(b, mix(0.995, 0.90, S));
  float d = abs(r - rNow) - w * 0.5;
  float mask = fillw(d, max(w * 2.2, 0.09)) * cut;

  // Colour across the band: hot core leading edge, primary through the middle, accent trailing.
  float t = clamp((r - (rNow - w * 0.5)) / max(w, 1e-4), 0.0, 1.0);
  vec3 col = t < 0.5 ? mix(c2, c1, t * 2.0) : mix(c1, c0, (t - 0.5) * 2.0);
  col = mix(col, c0, b * 0.45);

  float softFade = pow(clamp(1.0 - b, 0.0, 1.0), 0.55);
  float haloW = max(0.025, w * 1.6);
  float h = (1.0 - S) * EDGE * 0.46 * (0.5 + 0.5 * power) * halo(max(d, 0.0), haloW + 0.05) * softFade * cut;
  float outerMask = 1.0 - smoothstep(0.88, 0.99, max(abs(uv.x), abs(uv.y)));
  float bandA = mask * mix(1.0, softFade, 1.0 - S);
  float a = max(bandA, h) * outerMask;
  vec3 haloCol = mix(c1, c2, 0.35);
  vec3 rgb = mix(haloCol, col, clamp(bandA / max(a, 1e-4), 0.0, 1.0));
  return vec4(rgb, a);
}`,
});
