// Shapes for Rainbow Shell Buttons Glowing Warmly: a row of pearlescent scallop shell buttons with a drifting
// rainbow sheen, a warm glow halo around the row and a crisp warm ring for flat themes.
import { defineShape } from '../core/define.ts';

// Rotate a role colour around the grey axis, preserving its lightness and chroma, for pearly rainbow bands.
// Uses only the layer's colour roles (c0, c1, c2), so a game's recolour reaches the whole sheen.
const PEARL_HUE = `vec3 pearlHue(vec3 col, float turn) {
  float high = max(col.r, max(col.g, col.b));
  float low = min(col.r, min(col.g, col.b));
  float chroma = high - low;
  if (chroma < 0.0005) return col;
  vec3 plane = col - vec3((col.r + col.g + col.b) / 3.0);
  float cs = cos(turn);
  float sn = sin(turn) * 0.57735027;
  vec3 rot = plane * cs + vec3(plane.b - plane.g, plane.r - plane.b, plane.g - plane.r) * sn;
  float lo2 = min(rot.r, min(rot.g, rot.b));
  float hi2 = max(rot.r, max(rot.g, rot.b));
  return vec3(low) + (rot - lo2) * (chroma / max(hi2 - lo2, 1e-5));
}`;

/**
 * A horizontal row of scalloped mother-of-pearl buttons glowing warmly. Each button has a wavy scallop rim,
 * thin radial shell ribs, two small thread holes and smooth diagonal rainbow nacre bands drifting over the face.
 * c0 is the main pearl tint and rainbow base, c1 the deeper band tint, c2 the rim and second rainbow tint.
 */
export const shellButtons = defineShape({
  name: 'shell-buttons',
  about: 'A row of round scalloped pearlescent shell buttons with fine radial ribs, two thread holes and drifting rainbow nacre bands.',
  params: {
    count: 3, cell: 1.6, radius: 0.66, ribs: 10, phase: 0, drift: 1.5, bands: 1.6, gloss: 1, breath: 0.5,
  },
  glsl: `${PEARL_HUE}
vec4 shape(vec2 uv) {
  vec2 p = uv * vec2(ASPECT, 1.0);
  float n = max(1.0, floor(p_count + 0.5));
  float rowHalf = 0.5 * (n - 1.0) * p_cell;
  float t = clamp((p.x + rowHalf) / max(p_cell, 1e-3), 0.0, n - 1.0);
  float idx = floor(t + 0.5);
  float cx = (idx - 0.5 * (n - 1.0)) * p_cell;
  vec2 q = p - vec2(cx, 0.0);
  float N = max(4.0, floor(p_ribs + 0.5));
  float spin = idx * 0.37;
  float r = length(q);
  float a = atan(q.y, q.x);
  float rimR = p_radius * (1.0 + 0.09 * cos(a * N + spin));
  float d = r - rimR;
  float body = fillw(d, 1.0);
  if (body <= 0.0) return vec4(0.0);

  float lobe = cos(a * N + spin);
  float rib = 0.5 + 0.5 * lobe;
  float groove = smoothstep(0.72, 1.0, -lobe);
  float rr = clamp(r / max(rimR, 1e-3), 0.0, 1.0);

  // Pearl body: the theme roles glide from the centre tint to the rim tint.
  vec3 pearl = mix(c0, c1, smoothstep(0.15, 0.95, rr));
  pearl = mix(pearl, c2, smoothstep(0.66, 1.0, rr) * 0.58);

  // Smooth vivid rainbow nacre bands drifting across the whole row and each shell face.
  float diag = q.x * 0.55 + q.y * 0.78;
  float wave = p_phase + p_drift * T + idx * 0.18 + p.x * 0.28 + diag * p_bands * 0.36 + rr * 0.10;
  float turn = 6.28318531 * fract(wave);
  vec3 irid = pearlHue(c0, turn) * 0.40 + pearlHue(c1, turn + 2.094) * 0.34 + pearlHue(c2, turn + 4.189) * 0.26;
  vec3 nacre = mix(pearl, irid, 0.60);

  // Fine radial rib grooves and a gentle shell-lobe shading, with ridges catching the light.
  nacre *= (0.94 + 0.10 * rib) * (1.0 - 0.24 * groove * smoothstep(0.12, 0.4, rr));

  // Pearly highlight: a soft upper-left gleam and a bright rim bevel.
  vec3 hi = vec3(max(nacre.r, max(nacre.g, nacre.b)));
  float rimBevel = smoothstep(0.82, 0.95, rr) * (1.0 - smoothstep(0.96, 1.0, rr));
  float glossD = length(q - vec2(-0.24, 0.28));
  float gloss = (1.0 - smoothstep(0.02, 0.24, glossD)) * p_gloss * (0.26 + 0.14 * p_breath);
  nacre = mix(nacre, hi, clamp(rimBevel * 0.28 + gloss, 0.0, 0.45));

  // Warm inner edge highlight before the ink outline.
  nacre = mix(nacre, c2, smoothstep(-0.05, -0.015, d) * 0.28 * (0.6 + 0.4 * p_breath));

  // Two small thread holes at the centre, like a sewn shell button.
  float holeD = min(length(q - vec2(-0.16, 0.0)), length(q - vec2(0.16, 0.0))) - 0.058;
  float hole = fillw(holeD, 0.12);
  nacre = mix(nacre, c0 * 0.24, hole * 0.9);

  vec3 col = inked(nacre, d);
  return vec4(col, body);
}`,
});

/**
 * Warm glowing aura around the row of shell buttons. Soft themes draw a layered warm halo; flat themes
 * (EDGE 0.2 or less) draw a crisp warm ring just outside every button so the glow still reads solid.
 * c0 is the outer glow rim tint, c1 the warm mid glow, c2 the hot inner core.
 */
export const shellAura = defineShape({
  name: 'shell-aura',
  about: 'A warm glow halo behind a row of buttons, soft in glowing themes and a crisp warm ring in flat themes.',
  params: { count: 3, cell: 1.6, radius: 0.66, reach: 0.26, breath: 0.5, strength: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv * vec2(ASPECT, 1.0);
  float n = max(1.0, floor(p_count + 0.5));
  float flatM = step(EDGE, 0.2);
  float bre = 0.65 + 0.35 * p_breath;
  float glowA = 0.0;
  vec3 glowC = vec3(0.0);
  float ringA = 0.0;
  vec3 ringC = vec3(0.0);
  for (int i = 0; i < 5; i++) {
    if (float(i) < n - 0.5) {
      float cx = (float(i) - 0.5 * (n - 1.0)) * p_cell;
      vec2 q = p - vec2(cx, 0.0);
      float r = length(q);
      // Soft warm halo fading outward from the shell rim.
      float g = halo(max(r - p_radius * 0.88, 0.0), max(p_reach, 1e-3));
      g *= bre;
      vec3 lc = mix(c0, c1, smoothstep(0.0, 0.35, g));
      lc = mix(lc, c2, smoothstep(0.40, 0.90, g));
      glowA += g;
      glowC += lc * g;
      // Crisp warm ring just outside each button for flat themes.
      float rr = p_radius * 1.04 + p_reach * 0.52;
      float rw = max(0.070, p_reach * 0.26) * (0.85 + 0.30 * p_breath);
      float dRing = abs(r - rr) - rw * 0.5;
      float ra = fillw(dRing, max(rw * 2.4, 0.10));
      vec3 rc = mix(c0, c2, 0.10 + 0.28 * clamp(1.0 - abs(r - rr) / max(rw, 1e-3), 0.0, 1.0));
      ringA = max(ringA, ra);
      ringC += rc * ra;
    }
  }
  if (flatM > 0.5) {
    if (ringA <= 0.0) return vec4(0.0);
    return vec4(clamp(ringC / max(ringA, 1e-3), 0.0, 1.0), clamp(ringA, 0.0, 1.0));
  }
  float a = clamp(glowA * p_strength, 0.0, 1.0);
  if (a <= 0.0) return vec4(0.0);
  vec3 col = clamp(glowC / max(glowA, 1e-3), 0.0, 1.0);
  return vec4(col, a);
}`,
});

/**
 * Rainbow sheen gliding over the faces of the shell buttons: drifting spectral diagonal bands and a sweeping
 * glossy glint masked to each button face, with hard crisp bands in flat themes.
 * c0 is the main sheen tint, c1 the mid band tint, c2 the second rainbow tint.
 */
export const shellSheen = defineShape({
  name: 'shell-sheen',
  about: 'Drifting rainbow spectral sheen bands and a sweeping pearly glint gliding across a row of round button faces.',
  params: { count: 3, cell: 1.6, radius: 0.66, phase: 0, drift: 1.5, bands: 1.6 },
  glsl: `${PEARL_HUE}
vec4 shape(vec2 uv) {
  vec2 p = uv * vec2(ASPECT, 1.0);
  float n = max(1.0, floor(p_count + 0.5));
  float rowHalf = 0.5 * (n - 1.0) * p_cell;
  float t = clamp((p.x + rowHalf) / max(p_cell, 1e-3), 0.0, n - 1.0);
  float idx = floor(t + 0.5);
  float cx = (idx - 0.5 * (n - 1.0)) * p_cell;
  vec2 q = p - vec2(cx, 0.0);
  float r = length(q);
  float flatM = step(EDGE, 0.2);

  float diag = q.x * 0.71 + q.y * 0.70;
  float ph = p_phase + idx * 0.23 + p_drift * T + PLAY * 0.5;
  float stripe = 0.5 + 0.5 * cos(diag * p_bands * 1.7 - ph);
  float sweep = pow(0.5 + 0.5 * cos(p.x * 0.8 + q.y * 0.55 - ph * 1.1), 6.0);
  float peak = clamp(0.28 * stripe + 0.68 * sweep * (0.38 + 0.62 * stripe), 0.0, 1.0);

  float turn = 6.28318531 * fract(ph * 0.2 + stripe * 0.5 + idx * 0.15);
  vec3 spec = pearlHue(c0, turn) * 0.40 + pearlHue(c1, turn + 2.1) * 0.32 + pearlHue(c2, turn + 4.2) * 0.28;
  vec3 col = mix(spec, mix(c2, c1, stripe), 0.20);
  vec3 hi = vec3(max(col.r, max(col.g, col.b)));
  vec3 softCol = mix(col, hi, clamp(sweep * 0.32 + stripe * 0.08, 0.0, 0.42));

  if (flatM > 0.5) {
    float band = step(0.48, peak);
    float edgeMask = fillw(r - p_radius * 0.92, 0.4);
    if (band * edgeMask <= 0.0) return vec4(0.0);
    return vec4(clamp(col, 0.0, 1.0), 1.0);
  }
  float mask = 1.0 - smoothstep(p_radius * 0.84, p_radius * 0.98, r);
  float a = clamp(peak * mask * 0.62, 0.0, 1.0);
  if (a <= 0.0) return vec4(0.0);
  return vec4(clamp(softCol, 0.0, 1.0), a);
}`,
});
