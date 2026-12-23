// Custom shapes for spawn.bat-membrane-wing-stretch:
// `batWingMembrane` draws the symmetric unfurling bat-wing cloak and scalloped backlit membrane panels;
// `batWingSpars` draws the locked skeletal wing frame, hooked wrist thumbs, radiating finger spars and vein tracery.
// Both share identical wing kinematics so the spars stay locked to the membrane bays at every parameter and frame.
import { defineShape } from '../core/define.ts';

const WING_PARAMS = {
  /** 0 folded cloak hugging the shoulders .. 1 full sweeping wingspan. */
  unfurl: 1,
  /** Number of scalloped membrane bays per wing (2..6, rounded to a whole number). */
  folds: 4,
  /** Scallop arch bite along each trailing bay, as a fraction of bay chord (0.08..0.38). */
  scallop: 0.22,
  /** Backlit translucence / vein pulse strength (0.25..1.8). */
  backlight: 1,
  /** 0..1 sweep-dissolve progress at the end of the play so flat themes vanish cleanly without alpha ghosts. */
  retract: 0,
};

// Shared wing kinematics and exact 2D distance helpers (100% WGSL-portable: fixed loop bounds, no discard/while).
// Wing geometry fits cleanly inside x in [0, 0.82] and y in [-0.78*invAsp, +0.78*invAsp] so soft glow halos never touch the quad border.
const WING_GLSL = `
float wingCross2(vec2 a, vec2 b) { return a.x * b.y - a.y * b.x; }

float wingSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
  return length(pa - ba * h);
}

// Signed distance to triangle (a, b, c): strictly negative inside, positive outside.
float wingTri(vec2 p, vec2 a, vec2 b, vec2 c) {
  vec2 e0 = b - a, e1 = c - b, e2 = a - c;
  vec2 v0 = p - a, v1 = p - b, v2 = p - c;
  vec2 pq0 = v0 - e0 * clamp(dot(v0, e0) / max(dot(e0, e0), 1e-6), 0.0, 1.0);
  vec2 pq1 = v1 - e1 * clamp(dot(v1, e1) / max(dot(e1, e1), 1e-6), 0.0, 1.0);
  vec2 pq2 = v2 - e2 * clamp(dot(v2, e2) / max(dot(e2, e2), 1e-6), 0.0, 1.0);
  float s = sign(wingCross2(e0, -e2));
  vec2 d = min(min(
    vec2(dot(pq0, pq0), s * wingCross2(e0, v0)),
    vec2(dot(pq1, pq1), s * wingCross2(e1, v1))),
    vec2(dot(pq2, pq2), s * wingCross2(e2, v2)));
  return -sqrt(max(d.x, 0.0)) * sign(d.y);
}

// Signed distance to a scalloped bay triangle (w, t0, t1) with a concave circular arch carved into edge t0..t1.
float wingBay(vec2 p, vec2 w, vec2 t0, vec2 t1, float scallopAmt) {
  float dTri = wingTri(p, w, t0, t1);
  vec2 edge = t1 - t0;
  float chord = length(edge);
  if (chord < 0.015) return dTri;
  vec2 mid = 0.5 * (t0 + t1);
  vec2 dir = edge / chord;
  // Outward normal of edge t0..t1 pointing away from wrist w.
  vec2 nOut = vec2(-dir.y, dir.x);
  if (dot(nOut, mid - w) < 0.0) nOut = -nOut;
  float h = clamp(chord * scallopAmt, 0.004, chord * 0.44);
  float a = 0.5 * chord;
  float rad = (a * a + h * h) / max(2.0 * h, 1e-4);
  vec2 center = mid + nOut * (rad - h);
  float dCarve = rad - length(p - center);
  return max(dTri, dCarve);
}

vec2 wingShoulder(float f, float maxY) {
  return vec2(0.0, mix(0.30, 0.05, f) * maxY);
}

vec2 wingHip(float f, float maxY) {
  return vec2(0.0, mix(-0.82, -0.52, f) * maxY);
}

vec2 wingWrist(float f, float maxY) {
  float lift = pow(clamp(f, 0.0, 1.0), 0.78);
  return vec2(mix(0.10, 0.29, f), mix(0.32, 0.66, lift) * maxY);
}

vec2 wingThumb(vec2 w, float f, float maxY) {
  return w + vec2(-0.038, 0.16 * maxY) * mix(0.2, 1.0, f);
}

// Majestic gothic bat-wing tip arc: soaring high outer tip fanning smoothly into broad scalloped bays.
vec2 wingTip(float tk, float f, float maxY) {
  // Outer leading spars whip open first; inner cloak folds stretch taut right behind.
  float fk = clamp(f * 1.28 - tk * 0.28, 0.0, 1.0);
  fk = fk * fk * (3.0 - 2.0 * fk);
  vec2 folded = vec2(mix(0.20, 0.0, tk), mix(-0.72, -0.82, tk) * maxY);
  // Sweeping soaring wingtip at (0.81, +0.74) fanning through (0.71, +0.06), (0.51, -0.44), (0.26, -0.62) to hip (0, -0.52).
  float u = clamp(tk, 0.0, 1.0);
  float ox = 0.81 * pow(max(1.0 - u, 0.0), 0.60);
  float oy = (0.74 * pow(max(1.0 - u, 0.0), 1.48)
    - 0.45 * sin(3.14159265 * pow(u, 0.92))
    - 0.52 * pow(u, 1.75)) * maxY;
  return mix(folded, vec2(ox, oy), fk);
}
`;

export const batWingMembrane = defineShape({
  name: 'bat-wing-membrane',
  about:
    'Twin symmetric bat-wing membranes unfurling from a folded shoulder cloak: c0 backlit panels, c1 deeper cloak/fold shade, c2 dusk rim glow.',
  params: {
    ...WING_PARAMS,
  },
  glsl: `${WING_GLSL}
vec4 shape(vec2 uv) {
  float invAsp = 1.0 / max(ASPECT, 0.25);
  vec2 p = vec2(abs(uv.x), uv.y * invAsp);
  float maxY = invAsp * 0.78;
  float f = clamp(p_unfurl, 0.0, 1.0);
  float folds = clamp(floor(p_folds + 0.5), 2.0, 6.0);
  float sc = clamp(p_scallop, 0.06, 0.42) * mix(0.22, 1.0, f);

  vec2 S = wingShoulder(f, maxY);
  vec2 W = wingWrist(f, maxY);
  vec2 H = wingHip(f, maxY);

  // Inner cloak/arm web connecting shoulder, wrist and hip.
  float dWing = wingTri(p, S, W, H);
  // Track nearest finger spar distance so membrane panels glow brightest between the taut spars.
  float dSpar = min(wingSeg(p, S, W), wingSeg(p, W, H));

  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    if (fi < folds) {
      vec2 t0 = wingTip(fi / folds, f, maxY);
      vec2 t1 = wingTip((fi + 1.0) / folds, f, maxY);
      float baySc = sc * mix(1.16, 0.86, fi / folds);
      dWing = min(dWing, wingBay(p, W, t0, t1, baySc));
      dSpar = min(dSpar, wingSeg(p, W, t0));
    }
  }

  // Clean geometric retraction at the end of the play: sweeps outward from the shoulder and thins cleanly to 0.
  float ret = clamp(p_retract, 0.0, 1.0);
  if (ret > 0.001) {
    float sweep = ret * 1.08 - length(p - vec2(0.0, -0.08 * maxY));
    dWing = max(dWing + ret * 0.14, sweep);
  }

  float bodyA = fill(dWing);
  // Atmospheric backlit halo outside the wing on soft themes only, kept well inside the quad margin.
  float rimHalo = EDGE * 0.34 * clamp(p_backlight, 0.25, 1.6) * halo(max(dWing, 0.0), 0.10) * (1.0 - ret);
  float a = max(bodyA, rimHalo);

  // Balanced three-tone backlit translucence so primary (c0), secondary (c1) and accent (c2) each paint a bold share:
  // - c1 (secondary): inner cloak shoulder-to-wrist mantle and deep spar folds
  // - c0 (primary): luminous backlit middle panels across the stretching bays
  // - c2 (accent): radiant outer backlit scallop crescents and trailing rim
  float distWrist = clamp(length(p - W) / 0.72, 0.0, 1.0);
  float distCenter = clamp(p.x / 0.80, 0.0, 1.0);
  float panelMid = smoothstep(0.025, 0.12, dSpar);
  float edgeThin = smoothstep(-0.16, -0.01, dWing);
  float grain = vnoise(p * 7.0 + vec2(PLAY * 13.0, f * 1.2));

  // Inner half near shoulders/wrist and creases stays rich c1 (secondary); stretched mid-outer bays glow c0 (primary).
  float litRaw = clamp((0.06 + 0.42 * panelMid + 0.44 * distCenter + 0.16 * edgeThin) * (0.42 + 0.58 * f) * (0.6 + 0.4 * p_backlight), 0.0, 1.0);
  float litMask = EDGE < 0.2 ? smoothstep(0.46, 0.60, litRaw) : smoothstep(0.34, 0.76, litRaw * (0.9 + 0.2 * grain));

  vec3 col = mix(c1, c0, litMask);

  float accentRaw = panelMid * (0.45 * edgeThin + 0.55 * smoothstep(0.36, 0.86, distWrist)) * clamp(p_backlight * 0.82, 0.28, 1.2);
  float accentBand = EDGE < 0.2 ? smoothstep(0.42, 0.58, accentRaw) : smoothstep(0.22, 0.72, accentRaw);
  col = mix(col, c2, accentBand * 0.76);

  // Crisp backlit dusk rim highlight along the outer trailing contour.
  float rimGlow = smoothstep(-0.045, -0.004, dWing) * (1.0 - smoothstep(0.0, 0.022, dWing));
  col = mix(col, c2, rimGlow * 0.48 * clamp(p_backlight, 0.3, 1.2));

  vec3 outCol = mix(mix(c1, c0, 0.5), inked(col, dWing), bodyA);
  return vec4(outCol, a);
}`,
});

export const batWingSpars = defineShape({
  name: 'bat-wing-spars',
  about:
    'Taut bat-wing skeletal spars, hooked wrist thumbs and luminous vein pulse locked to batWingMembrane: c0 veins/spars, c1 hot pulse core, c2 inner arm trim.',
  thin: 'sparWidth',
  params: {
    ...WING_PARAMS,
    /** Half-width of the main arm and finger spars in horizontal uv units. */
    sparWidth: 0.015,
    /** 0..1 wave position of the vein-ignition pulse sweeping outward from shoulder to wingtips. */
    pulse: 0.5,
  },
  glsl: `${WING_GLSL}
vec4 shape(vec2 uv) {
  float invAsp = 1.0 / max(ASPECT, 0.25);
  vec2 p = vec2(abs(uv.x), uv.y * invAsp);
  float maxY = invAsp * 0.78;
  float f = clamp(p_unfurl, 0.0, 1.0);
  float folds = clamp(floor(p_folds + 0.5), 2.0, 6.0);
  float ret = clamp(p_retract, 0.0, 1.0);
  float wBase = p_sparWidth * (1.0 - ret);
  if (wBase <= 0.0005) return vec4(c0, 0.0);

  vec2 S = wingShoulder(f, maxY);
  vec2 W = wingWrist(f, maxY);
  vec2 C = wingThumb(W, f, maxY);

  // Main shoulder-to-wrist forearm spar + hooked thumb spur.
  float dArm = wingSeg(p, S, W) - wBase * 1.18;
  float dThumb = wingSeg(p, W, C) - wBase * 0.82;
  float d = min(dArm, dThumb);

  // Radiating finger spars from wrist to each pointed tip, tapering gracefully toward the tip.
  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    if (fi < folds) {
      vec2 tip = wingTip(fi / folds, f, maxY);
      vec2 ba = tip - W;
      float tAlong = clamp(dot(p - W, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
      float wFinger = wBase * mix(0.92, 0.34, tAlong) * (i == 0 ? 1.24 : 0.78);
      float df = length((p - W) - ba * tAlong) - wFinger;
      d = min(d, df);
    }
  }

  // Retract sweep matching the membrane so spars vanish cleanly from shoulder outward.
  if (ret > 0.001) {
    float sweep = ret * 1.10 - length(p - vec2(0.0, -0.08 * maxY));
    d = max(d, sweep);
  }

  float pxMin = max(0.0, PIXEL * 0.42);
  float dSolid = d - pxMin * 0.32;
  float lineA = fillw(dSolid, 0.25);
  // Keep halo compact (<= 0.065) so it stays strictly inside the quad border (wingtip is at x = 0.81).
  float glowA = EDGE * 0.52 * clamp(p_backlight, 0.25, 1.5) * halo(max(d, 0.0), wBase * 2.6 + 0.015);
  float a = max(lineA, glowA);

  // Outward vein-ignition pulse traveling from shoulder -> wrist -> wingtips.
  float rOut = clamp(length(p - S) / 0.92, 0.0, 1.0);
  float wave = exp(-pow(abs((rOut - p_pulse) * 4.8), 2.0));
  float wristHot = exp(-length(p - W) * 10.0) * 0.65;
  float hot = clamp((wave + wristHot) * clamp(p_backlight * 0.78, 0.25, 1.1), 0.0, 1.0);

  // Inner forearm/wrist base carries c2 (secondary), radiating finger veins carry c0 (accent), pulse crest flashes c1 (core).
  vec3 col = mix(mix(c2, c0, smoothstep(0.18, 0.68, rOut)), c1, hot);
  float inkD = dSolid * max(1.0, 0.12 / max(wBase, 1e-4));
  return vec4(mix(col, inked(col, inkD), lineA), a);
}`,
});
