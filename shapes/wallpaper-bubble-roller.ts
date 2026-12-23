// Shapes for ambient.wallpaper-bubble-roller: a patterned wallpaper sheet, the raised air bubble in it, the crease
// left behind once pressed, and the roller cylinder that travels across it.
import { defineShape } from '../core/define.ts';

/** A vertical strip of striped and diamond-patterned wallpaper, with a glossy pressed track behind the roller. */
export const wallpaperSheet = defineShape({
  name: 'wallpaper-sheet',
  about: 'A strip of patterned wallpaper with satin bands, pin lines and staggered diamonds; its left side shows the sheen of a freshly pressed track.',
  params: { stripes: 9, phase: 0, motif: 1, grain: 1, press: 0, roll: -10, salt: 0 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  // Panel with rounded corners, inset a little in the quad so the ink outline has room.
  vec2 p = abs(uv) - vec2(0.95) + 0.05;
  float dPanel = length(max(p, 0.0)) + min(max(p.x, p.y), 0.0) - 0.05;

  // Striped paper: broad satin bands alternating between the first two colours.
  float sx = (uv.x * 0.5 + 0.5) * p_stripes + p_phase;
  float cell = floor(sx);
  float f = fract(sx);
  float odd = mod(cell, 2.0);
  vec3 col = mix(c0, c1, 0.14 + 0.44 * odd);

  // Isotropic local coordinates inside a band, in units of the quad half-height.
  vec2 Q = uv * vec2(ASPECT, 1.0);
  vec2 loc = vec2((f - 0.5) * (2.0 * ASPECT / max(p_stripes, 1.0)), (fract(Q.y * 3.0 + 0.5 * odd) - 0.5) * 0.3333);

  // Fine border pin line between the bands, so the diamonds stay clear in the middle of each band.
  float pin = fillw((min(f, 1.0 - f) - 0.035) * 0.6, 0.06);
  col = mix(col, c2, 0.62 * pin * p_motif);

  // Staggered diamond motifs in the accent colour.
  float diamond = fillw(abs(loc.x) + abs(loc.y) - 0.082, 0.06);
  col = mix(col, c2, 0.82 * diamond * p_motif);

  // A small dot in the secondary tone at the centre of each light band.
  float dotM = fillw(length(loc) - 0.028, 0.035) * (1.0 - odd);
  col = mix(col, c1, 0.55 * dotM * p_motif);

  // Paper fibre grain and a soft top-left wash across the strip.
  float fibre = (vnoise(uv * vec2(46.0, 34.0) + p_salt * 9.0) - 0.5) * 0.09 * p_grain;
  float wash = 0.92 + 0.11 * (uv.y * 0.5 + 0.5) - 0.07 * (uv.x * 0.5 + 0.5);
  col = clamp(col * (wash + fibre), 0.0, 1.0);

  // Pressed track behind the roller: a broad sheen and a fresher bright band just under it.
  float px = uv.x * SIZE.x;
  float behind = 1.0 - smoothstep(p_roll - 0.07, p_roll + 0.05, px);
  float fresh = smoothstep(p_roll - 0.86, p_roll - 0.12, px) * behind;
  col = mix(col, c2, clamp((0.17 * behind + 0.21 * fresh) * p_press, 0.0, 0.82));
  col = clamp(col, 0.0, 1.0);

  return vec4(inked(col, dPanel), fill(dPanel));
}`,
});

/** The raised air bubble: a spherical cap lit from the upper left that flattens as it is pressed. */
export const wallpaperDome = defineShape({
  name: 'wallpaper-dome',
  about: 'A rounded air bubble raised in wallpaper, shaded as a lit dome with a window glint and a contact shade; presses flat and slick at flat 1.',
  params: { flat: 0, shine: 1, radius: 0.84 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float R0 = p_radius;
  float rr = length(uv) / R0;
  float d = length(uv) - R0;
  float inside = clamp(1.0 - rr * rr, 0.0, 1.0);
  float h = sqrt(inside);
  // The dome keeps a little height while it is pressed; flat 1 irons it into the paper.
  float bulge = 1.0 - 0.86 * p_flat;
  // Surface normal of the spherical cap, orthographically projected; lit from the upper left.
  vec3 N = normalize(vec3(uv / R0 * 0.96 * bulge, max(h * bulge, 0.06)));
  vec3 L = normalize(vec3(-0.46, 0.56, 0.69));
  float lit = clamp(dot(N, L) * 0.5 + 0.5, 0.0, 1.0);
  float spec = pow(clamp(dot(N, normalize(vec3(-0.34, 0.42, 0.84))), 0.0, 1.0), 22.0) * p_shine * (1.0 - 0.8 * p_flat);
  vec3 col = mix(c1, c0, smoothstep(0.16, 0.84, lit));
  // Paper lifts off the wall at the lower rim: a soft contact shade.
  float rim = smoothstep(0.55, 1.0, rr);
  float under = 1.0 - smoothstep(-0.35, 0.45, uv.x * 0.45 + uv.y * 0.9);
  col = mix(col, c1, 0.52 * rim * (0.3 + 0.7 * under));
  // A small window glint on the upper-left shoulder of the dome.
  vec2 gl = (uv - vec2(-0.30, 0.34) * (1.0 - 0.65 * p_flat)) * vec2(1.0, 1.55);
  float glint = (1.0 - smoothstep(0.05, 0.26, length(gl))) * p_shine * (1.0 - 0.85 * p_flat);
  col = mix(col, c2, clamp(spec * 0.72 + glint * 0.45, 0.0, 0.85));
  // A crisp edge line where the paper meets the wall.
  float edge = fillw(abs(length(uv) - R0 * 0.985) - 0.018, 0.04);
  col = mix(col, c1, 0.35 * edge);
  return vec4(inked(col, d), fill(d));
}`,
});

/** The pressed crease: radial pinched folds and a ripple ring left where the bubble was ironed flat. */
export const wallpaperCrease = defineShape({
  name: 'wallpaper-crease',
  about: 'Radial pinched crease folds and a pressed ripple ring left in wallpaper where an air bubble was flattened, with light ridges on the folds.',
  params: { width: 0.075, folds: 13, grow: 0, depth: 1, salt: 0 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x);
  float fa = a * p_folds / 6.2831853 + p_salt;
  float spoke = abs(fract(fa) - 0.5) * 2.0;
  float dp = clamp(p_depth, 0.0, 1.0);
  // Radial pinched folds running in from the rim toward the middle as the paper is ironed out.
  float band = smoothstep(0.26 + 0.12 * (1.0 - p_grow), 0.52, r) * (1.0 - smoothstep(0.82, 1.0, r));
  float pinch = (0.55 + 0.45 * (1.0 - p_grow)) * (0.55 + 0.45 * dp);
  float foldD = (spoke - 0.26 * pinch) * (0.42 + 0.22 * r);
  float fold = fillw(foldD, 0.11) * band;
  // Embossed light ridge paired beside each dark fold.
  float hiD = (spoke - 0.46 * pinch) * (0.42 + 0.22 * r);
  float hi = fillw(hiD, 0.085) * band;
  // The main pressed ripple ring and a fainter echo inside it.
  float ringR = 0.80 - 0.06 * p_grow;
  float ring = fillw(abs(r - ringR) - p_width, 0.12);
  float lip = fillw(abs(r - ringR - p_width * 0.85) - p_width * 0.28, 0.09);
  float echoD = abs(r - (0.60 - 0.08 * p_grow)) - p_width * 0.5;
  float echo = fillw(echoD, 0.1);
  float cover = max(max(max(fold, ring), lip), echo);
  vec3 col = mix(c1, c0, 0.55 * echo);
  col = mix(col, c2, clamp(hi + lip * 0.95, 0.0, 1.0));
  return vec4(col, clamp(cover, 0.0, 1.0));
}`,
});

/** A vertical roller cylinder: rounded ends, a rolling rib pattern and a crisp glossy shoulder. */
export const rollerRoll = defineShape({
  name: 'roller-roll',
  about: 'A vertical wallpaper roller cylinder with a rolling rib pattern around its face, rounded ends and a glossy highlight streak.',
  params: { spin: 0, gloss: 0.95, ribs: 7, radius: 0.86 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  vec2 P = uv * SIZE;
  float rx = p_radius * SIZE.x;
  // Rounded capsule ends in physical units.
  float rr = rx * 0.62;
  vec2 hb = vec2(max(rx - rr, 0.001), max(SIZE.y * 0.90 - rr, 0.001));
  vec2 q = abs(P) - hb;
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - rr;
  // Cylinder normal across the width.
  float nx = clamp(uv.x / max(p_radius, 0.05), -1.0, 1.0);
  float nz = sqrt(max(0.0, 1.0 - nx * nx));
  vec3 N = normalize(vec3(nx * 0.96, 0.0, max(nz, 0.05)));
  vec3 L = normalize(vec3(-0.52, 0.42, 0.74));
  float diff = clamp(dot(N, L), 0.0, 1.0);
  vec3 col = mix(c1, c0, smoothstep(0.02, 0.78, diff));
  // Darker edge falloff where the cylinder turns away from the viewer.
  col = mix(col, c1, 0.45 * smoothstep(0.62, 1.0, abs(uv.x / max(p_radius, 0.05))));
  // Ribs slide around the cylinder as it rolls, giving the travel a clear rotation.
  float phi = asin(clamp(nx, -1.0, 1.0));
  float rib = 0.5 + 0.5 * cos(phi * p_ribs * 2.0 - p_spin);
  col = mix(col, c1, 0.24 * rib * smoothstep(0.15, 0.9, nz));
  // Darker band across both rounded ends.
  float cap = smoothstep(SIZE.y * 0.70, SIZE.y * 0.90, abs(P.y));
  col = mix(col, c1, 0.55 * cap);
  // Specular: a bright streak down the lit shoulder plus a soft sheen.
  float spec = pow(clamp(dot(N, normalize(vec3(-0.28, 0.30, 0.91))), 0.0, 1.0), 24.0);
  float streak = fillw(abs(uv.x + 0.5 * p_radius) - 0.045, 0.1) * (1.0 - smoothstep(0.55, 0.92, abs(uv.y)));
  col = mix(col, c2, clamp(spec * 0.80 * p_gloss + streak * 0.70 * p_gloss, 0.0, 0.88));
  return vec4(inked(col, d), fill(d));
}`,
});
