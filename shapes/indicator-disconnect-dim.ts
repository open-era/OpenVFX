// Custom shapes for light.indicator-disconnect-dim: a rounded status panel with a recessed socket,
// the round LED lens that dims, a soft halo, and a broken signal-link ring split into two arcs.
import { defineShape } from '../core/define.ts';

/** Rounded status panel with a recessed circular socket, corner screws and side trim ticks. */
export const indicatorPanel = defineShape({
  name: 'indicator-panel',
  about: 'A rounded status panel with a recessed circular socket, four corner screws and trim ticks.',
  params: { corner: 0.17, socket: 0.68, rim: 0.07, screw: 0.068 },
  glsl: `float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  float asp = SIZE.x / max(SIZE.y, 0.001);
  vec2 q = vec2(uv.x * asp, uv.y);
  float px = max(PIXEL, 0.7071 * length(fwidth(q)));
  vec2 plateHalf = vec2(asp * 0.94, 0.88);

  // Main plate.
  float dPlate = sdRoundBox(q, plateHalf, p_corner);

  // Recessed socket well with a raised rim ring around the lens.
  float r = length(q);
  float dWell = r - p_socket;
  float dRim = abs(r - p_socket) - max(p_rim * 0.5, px * 0.55);

  // Four corner screws mirrored into the first quadrant.
  vec2 screwAt = plateHalf - vec2(0.26, 0.26);
  float dScrew = length(abs(q) - screwAt) - max(p_screw, px * 0.6);

  // Pairs of small trim ticks left and right of the socket.
  float dTick = sdRoundBox(vec2(abs(q.x) - (plateHalf.x - 0.34), abs(q.y) - 0.115), vec2(0.075, 0.03), 0.022);

  vec3 plate = c0;
  vec3 well = c0;
  vec3 trim = c1;
  vec3 col = mix(plate, well, fillw(dWell, 0.4));
  col = mix(col, trim, fillw(dRim, 0.09));
  col = mix(col, trim, fillw(dScrew, 0.08));
  col = mix(col, trim, fillw(dTick, 0.06));
  return vec4(inked(col, dPlate), fill(dPlate));
}`,
});

/** Round indicator LED lens: rim, diffuser dome, hot core and specular glint driven by its level input. */
export const indicatorLens = defineShape({
  name: 'indicator-lens',
  about: 'A round indicator LED lens with a rim, diffuser dome, hot core and glint that dims with its level input.',
  params: { radius: 0.66, level: 1, core: 0.44 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float R = max(p_radius, 0.001);
  float lv = clamp(p_level, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float dOuter = r - R;
  float rimW = max(0.076, px * 0.55);
  float innerR = max(R - rimW, 0.001);
  float dDome = r - innerR;
  float dRim = abs(r - (R - rimW * 0.5)) - rimW * 0.5;

  // Dome heat: accent body with a hot core that widens while the light is lit.
  float heat = clamp(1.0 - r / innerR, 0.0, 1.0);
  float hotR = mix(0.16, p_core, lv);
  float hot = 1.0 - smoothstep(0.0, 1.0, r / max(hotR * innerR, 0.001));
  vec3 dome = mix(c1, c2, clamp(hot * (0.35 + 0.65 * lv) + lv * lv * 0.30 * heat, 0.0, 1.0));

  // Faint diffuser ribs on the dome while it glows.
  float ribs = 0.5 + 0.5 * cos(r / innerR * 20.0);
  dome = mix(dome, c1, 0.12 * ribs * lv * (1.0 - hot));

  vec3 col = mix(c0, dome, fill(dDome));
  col = mix(col, c0, fillw(dRim, 0.12));

  // Specular bead at the upper left of the dome.
  float spec = length(uv - vec2(-R * 0.30, R * 0.32)) - max(R * 0.13, px * 0.45);
  col = mix(col, c2, fillw(spec, 0.06) * (0.35 + 0.65 * lv));
  return vec4(inked(col, dOuter), fill(dOuter));
}`,
});

/** Round halo of light behind the indicator; turns into a hard-edged disc in flat styles. */
export const indicatorHalo = defineShape({
  name: 'indicator-halo',
  about: 'A round halo of light behind an indicator that becomes a flat hard-edged disc in flat styles.',
  params: { radius: 0.9, power: 2.1, solid: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float R = max(p_radius, 0.001);
  float x = clamp(1.0 - r / R, 0.0, 1.0);
  float d = r - R;
  float s = clamp(p_solid, 0.0, 1.0);
  float a = mix(pow(x, p_power), fill(d), s);
  vec3 col = mix(c0, c1, smoothstep(0.1, 0.85, x));
  col = mix(col, c2, pow(x, 2.2));
  col = mix(col, inked(col, d), s);
  return vec4(col, a);
}`,
});

/** Signal-link ring split into two arcs by gaps at top and bottom; the gaps widen as it breaks open. */
export const indicatorLink = defineShape({
  name: 'indicator-link',
  about: 'A signal ring made of two arcs with gaps at top and bottom that breaks open and thins out.',
  params: { radius: 0.6, width: 0.075, gap: 0.4, turn: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = rot2(p_turn) * uv;
  float r = length(q);
  float R = max(p_radius, 0.001);
  float W = max(p_width, 0.0015);
  float ang = atan(q.y, q.x);
  float fromGap = abs(abs(ang) - 1.5707963);
  float gapHalf = mix(0.06, 1.12, clamp(p_gap, 0.0, 1.0));
  float aa = max(PIXEL * 0.5, fwidth(fromGap) * 0.75 + 0.01);
  float arc = smoothstep(gapHalf - aa, gapHalf + aa, fromGap);

  // Thin band without an ink outline: the quad is much larger than the band, so ink would swallow it.
  float band = stroke(r - R, W * 0.5);
  float a = band * arc;
  vec3 col = mix(c1, c0, smoothstep(R - W * 0.5, R + W * 0.5, r));

  // Hot snapped tips at the open ends next to the gaps.
  float tip = 1.0 - smoothstep(0.0, 0.38, fromGap - gapHalf);
  col = mix(col, c2, clamp(tip, 0.0, 1.0) * 0.9);
  return vec4(col, a);
}`,
});
