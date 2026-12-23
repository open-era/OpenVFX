// Screen shapes for the ASCII art transition (transition.ascii-art): a procedural landscape picture that is replaced
// cell by cell by a grid of shading characters, plus a bright glint on each cell as it flips.
// uv is -1..1 across the screen; q = uv * vec2(ASPECT, 1.0) has the screen 2 units high.
import { defineShape } from '../core/define.ts';

/**
 * Shared math: the ten-glyph shading ramp ' .:-=+*#%@' as 5x7 bitmaps (one 5-bit row per entry, top row first, bit 0
 * is the leftmost column); the procedural sunset landscape (tone and role colours); and the character-cell grid with
 * its seeded cover/reveal order and per-cell conversion progress.
 */
const ART = `
const int GLYPH[70] = int[70](
  0, 0, 0, 0, 0, 0, 0,
  0, 0, 0, 0, 0, 4, 4,
  0, 0, 4, 4, 0, 4, 4,
  0, 0, 0, 14, 0, 0, 0,
  0, 0, 14, 0, 14, 0, 0,
  0, 4, 4, 14, 4, 4, 0,
  0, 4, 21, 14, 21, 4, 0,
  10, 10, 31, 10, 31, 10, 10,
  3, 27, 12, 6, 3, 25, 24,
  14, 17, 23, 21, 23, 17, 14
);

const float HORIZON = -0.12;
const float SUN_R = 0.28;

vec2 sunAt() { return vec2(ASPECT * 0.10, 0.30); }

float cloudMask(vec2 q) {
  float x = q.x * 1.35 + 0.22 * sin(q.y * 4.0 + 0.7);
  float streak = 0.5 + 0.5 * sin(x * 2.3 + 0.4 * sin(q.y * 9.0));
  float envelope = smoothstep(HORIZON + 0.22, HORIZON + 0.46, q.y) * (1.0 - smoothstep(0.55, 0.95, q.y));
  return smoothstep(0.58, 0.92, streak) * envelope;
}

float hillFar(float x) {
  float t = x / max(ASPECT, 0.35);
  float left = 0.46 * exp(-pow(abs((t + 0.62) / 0.44), 2.0));
  float right = 0.34 * exp(-pow(abs((t - 0.70) / 0.40), 2.0));
  return HORIZON + left + right + 0.035 * sin(t * 5.0 + 0.6);
}

float hillNear(float x) {
  float t = x / max(ASPECT, 0.35);
  return -0.42 + 0.26 * exp(-pow(abs((t - 0.12) / 0.62), 2.0)) + 0.04 * sin(t * 4.2 - 0.5);
}

float sceneTone(vec2 q) {
  vec2 s = sunAt();
  float d = length(q - s);
  float cloud = cloudMask(q);
  float skyT = clamp((q.y - HORIZON) / (1.0 - HORIZON), 0.0, 1.0);
  float t = 0.84 - 0.44 * pow(skyT, 0.85);
  t += 0.14 * cloud;
  t += 0.30 * exp(-pow(abs(d / max(SUN_R * 2.6, 0.05)), 2.0));
  t = mix(t, 1.0, smoothstep(SUN_R + 0.03, SUN_R - 0.03, d));
  float hf = hillFar(q.x);
  if (q.y < hf) {
    float depth = clamp((hf - q.y) / 0.42, 0.0, 1.0);
    t = mix(0.48, 0.27, depth);
    t += 0.10 * (1.0 - smoothstep(0.0, 0.035, hf - q.y));
  }
  float hn = hillNear(q.x);
  if (q.y < hn) {
    float depth = clamp((hn - q.y) / 0.40, 0.0, 1.0);
    t = mix(0.16, 0.04, depth);
    t += 0.10 * (1.0 - smoothstep(0.0, 0.03, hn - q.y));
  }
  return clamp(t, 0.0, 1.0);
}

// Picture layer 1 (c0 primary, c1 secondary, c2 accent): sky, accent horizon glow and clouds, hills and near dune.
vec3 groundColor(vec2 q) {
  vec2 s = sunAt();
  float d = length(q - s);
  float cloud = cloudMask(q);
  float skyT = clamp((q.y - HORIZON) / (1.0 - HORIZON), 0.0, 1.0);
  // Halfway at most toward secondary keeps the sky out of saturated red in themes whose deeper shade is orange-red.
  vec3 col = mix(c0, c1, 0.5 * smoothstep(0.15, 0.95, skyT));
  float low = exp(-pow(max(q.y - HORIZON, 0.0) / 0.42, 2.0)) * step(HORIZON - 0.04, q.y);
  float near = exp(-pow(abs(d / max(SUN_R * 2.3, 0.05)), 2.0));
  col = mix(col, c2, clamp(0.55 * low + 0.5 * near, 0.0, 0.9));
  col = mix(col, mix(c2, c0, 0.35), 0.55 * cloud);
  float hf = hillFar(q.x);
  if (q.y < hf) {
    col = mix(c1, c0, 0.42);
    col = mix(col, c2, 0.12);
    col = mix(col, c2, 0.45 * (1.0 - smoothstep(0.0, 0.035, hf - q.y)));
  }
  float hn = hillNear(q.x);
  if (q.y < hn) {
    col = mix(c1, c0, 0.46);
    col = mix(col, c2, 0.35 * (1.0 - smoothstep(0.0, 0.03, hn - q.y)));
  }
  return col;
}

// Picture layer 2 (c0 core, c1 accent, c2 primary): the hot sun disc and its soft accent halo.
vec4 sunColor(vec2 q) {
  vec2 s = sunAt();
  float d = length(q - s);
  float halo = exp(-pow(max(d - SUN_R, 0.0) / max(SUN_R * 1.5, 0.04), 2.0));
  float disc = smoothstep(SUN_R + 0.02, SUN_R - 0.02, d);
  vec3 col = mix(c1, c0, clamp(0.55 + 0.45 * halo, 0.0, 1.0));
  col = mix(col, c0, disc);
  return vec4(col, max(disc, halo * 0.62));
}

// Character grid: columns across the screen width and rows down the screen height, with cell width and height.
vec4 gridInfo(float colsIn) {
  float cols = max(2.0, colsIn);
  if (PIXEL > 0.0) {
    // Pixel themes decide whole art pixels: keep every glyph pixel over one art pixel wide.
    float minCellW = 5.0 * PIXEL * 1.3 / 0.84;
    cols = min(cols, max(6.0, floor(2.0 * ASPECT / max(minCellW, 0.0001))));
  }
  cols = max(2.0, floor(cols + 0.5));
  float rows = max(2.0, floor(0.75 * cols / max(ASPECT, 0.2) + 0.5));
  return vec4(cols, rows, 2.0 * ASPECT / cols, 2.0 / rows);
}

struct CellInfo {
  vec2 cell;
  vec2 local;
  float bt;
  float h;
};

CellInfo cellAt(vec2 uv, float colsIn, float prog, float phase, float sweep, float angle, float flip, float seed) {
  vec4 gi = gridInfo(colsIn);
  vec2 q = uv * vec2(ASPECT, 1.0);
  vec2 gc = vec2((q.x + ASPECT) / gi.z, (q.y + 1.0) / gi.w);
  vec2 cell = floor(gc);
  vec2 local = fract(gc);
  vec2 wc = mod(cell + 512.0, 1024.0);
  float s = fract(seed);
  float hIn = hash21(wc + vec2(s * 37.3 + 1.7, s * 19.1 + 3.1));
  float hOut = hash21(wc + vec2(s * 53.7 + 19.4, s * 29.3 + 7.9));
  vec2 sn = clamp(uv * 0.5 + 0.5, 0.0, 1.0);
  vec2 dir = vec2(cos(angle), sin(angle));
  float proj = 0.5 + 0.5 * ((sn.x - 0.5) * 2.0 * dir.x + (sn.y - 0.5) * 2.0 * dir.y) / max(1e-4, abs(dir.x) + abs(dir.y));
  proj = clamp(proj, 0.0, 1.0);
  float orderIn = mix(hIn, clamp(proj * 0.84 + hIn * 0.16, 0.0, 1.0), sweep);
  float orderOut = mix(hOut, clamp((1.0 - proj) * 0.84 + hOut * 0.16, 0.0, 1.0), sweep);
  float span = clamp(flip, 0.04, 0.7);
  float bt = clamp(prog, 0.0, 1.0);
  if (phase > 0.5) {
    bt = clamp((prog - orderIn * (1.0 - span)) / span, 0.0, 1.0);
  } else if (phase < -0.5) {
    bt = 1.0 - clamp((prog - orderOut * (1.0 - span)) / span, 0.0, 1.0);
  }
  CellInfo c;
  c.cell = cell;
  c.local = local;
  c.bt = bt;
  c.h = hIn;
  return c;
}
`;

/**
 * The source picture: a sunset landscape of sky gradient, accent horizon glow and cloud streaks, far hills and a near
 * dune. Cells drop away as they convert to glyphs, so the picture is replaced rather than merely covered.
 */
export const asciiPictureBase = defineShape({
  name: 'ascii-picture-base',
  about: 'A procedural sunset landscape: a sky grading from primary to secondary with accent glow and clouds, far hills and a near dune. Fades out cell by cell as the glyphs take over.',
  params: { prog: 0, phase: 1, cols: 22, sweep: 0.5, angle: 0, flip: 0.24, seed: 0, calm: 0 },
  glsl: `${ART}
vec4 shape(vec2 uv) {
  CellInfo ci = cellAt(uv, p_cols, p_prog, p_phase, p_sweep, p_angle, p_flip, p_seed);
  float e = ci.bt * ci.bt * (3.0 - 2.0 * ci.bt);
  float keep = p_phase < -0.5 ? 0.0 : 1.0 - e;
  vec2 q = uv * vec2(ASPECT, 1.0);
  vec3 col = groundColor(q);
  // Reduced motion dims the picture to a calm twilight veil under the flash threshold.
  col = mix(col, col * 0.34, step(0.5, p_calm));
  return vec4(col, keep);
}`,
});

/**
 * The bright sun disc and its accent halo, drawn over the base picture. Fades with its cells in the same way.
 */
export const asciiPictureSun = defineShape({
  name: 'ascii-picture-sun',
  about: 'The sun disc of the source picture in core with an accent halo. Fades out cell by cell as the glyphs take over.',
  params: { prog: 0, phase: 1, cols: 22, sweep: 0.5, angle: 0, flip: 0.24, seed: 0, calm: 0 },
  glsl: `${ART}
vec4 shape(vec2 uv) {
  CellInfo ci = cellAt(uv, p_cols, p_prog, p_phase, p_sweep, p_angle, p_flip, p_seed);
  float e = ci.bt * ci.bt * (3.0 - 2.0 * ci.bt);
  float keep = p_phase < -0.5 ? 0.0 : 1.0 - e;
  vec2 q = uv * vec2(ASPECT, 1.0);
  vec4 s = sunColor(q);
  vec3 col = mix(s.rgb, s.rgb * 0.34, step(0.5, p_calm));
  return vec4(col, s.a * keep);
}`,
});

/**
 * The ASCII art itself: each converted cell paints a dark paper tinted by secondary and one shading character in
 * core/primary chosen from the cell's average tone through the ten-glyph ramp, its ink weight adjustable.
 */
export const asciiGlyphs = defineShape({
  name: 'ascii-glyphs',
  about: 'A grid of shading characters (space to @) in core and accent on dark secondary-tinted paper, one glyph per cell chosen by the picture tone; cells flip in and clear away in a seeded order.',
  params: { prog: 0, phase: 1, cols: 22, sweep: 0.5, angle: 0, flip: 0.24, contrast: 1, weight: 0.68, seed: 0, calm: 0 },
  glsl: `${ART}
vec4 shape(vec2 uv) {
  CellInfo ci = cellAt(uv, p_cols, p_prog, p_phase, p_sweep, p_angle, p_flip, p_seed);
  float e = ci.bt * ci.bt * (3.0 - 2.0 * ci.bt);
  vec4 gi = gridInfo(p_cols);
  vec2 centre = vec2((ci.cell.x + 0.5) * gi.z - ASPECT, (ci.cell.y + 0.5) * gi.w - 1.0);
  vec2 halfSz = vec2(gi.z * 0.3, gi.w * 0.3);
  float tone = sceneTone(centre) * 0.4
    + 0.15 * (sceneTone(centre + vec2(halfSz.x, halfSz.y)) + sceneTone(centre + vec2(-halfSz.x, halfSz.y))
      + sceneTone(centre + vec2(halfSz.x, -halfSz.y)) + sceneTone(centre + vec2(-halfSz.x, -halfSz.y)));
  float t = clamp((tone - 0.5) * p_contrast + 0.5, 0.0, 0.9999);
  int g = min(9, int(floor(t * 10.0)));
  vec2 gp = (ci.local - vec2(0.05, 0.05)) / 0.90;
  float inside = step(0.0, gp.x) * step(gp.x, 1.0) * step(0.0, gp.y) * step(gp.y, 1.0);
  vec2 cp = clamp(gp, vec2(0.0), vec2(0.9999));
  vec2 pix = floor(cp * vec2(5.0, 7.0));
  int col = int(pix.x);
  int row = 6 - int(pix.y);
  int mask = GLYPH[g * 7 + row];
  float on = step(0.5, float((mask >> col) & 1));
  vec2 fp = fract(cp * vec2(5.0, 7.0)) - 0.5;
  float halfInk = 0.5 * clamp(p_weight, 0.2, 1.0);
  float box = max(abs(fp.x), abs(fp.y));
  float aa = max(fwidth(box) * 0.8, 0.02);
  // Crisp anti-aliased glyph dots; pixel themes draw the whole art pixel for a lit dot so small type never breaks up.
  float ink = (PIXEL > 0.0 ? 1.0 : 1.0 - smoothstep(halfInk - aa, halfInk + aa, box)) * inside;
  vec3 paper = mix(c2, INK, 0.56);
  vec3 glyphCol = mix(mix(c1, c2, 0.22), c0, smoothstep(0.5, 0.92, tone));
  vec3 col3 = mix(paper, glyphCol, on * ink);
  col3 = mix(col3, col3 * 0.34, step(0.5, p_calm));
  return vec4(col3, e);
}`,
});

/**
 * The conversion glint: a cell that is mid-flip gets a bright core frame and a soft accent wash that peak halfway
 * through its change, so the eye follows the picture turning into text cell by cell.
 */
export const asciiGlint = defineShape({
  name: 'ascii-glint',
  about: 'Bright core frames and soft accent washes flashing on cells while they flip between picture and glyph.',
  params: { prog: 0, phase: 1, cols: 22, sweep: 0.5, angle: 0, flip: 0.24, seed: 0 },
  glsl: `${ART}
vec4 shape(vec2 uv) {
  CellInfo ci = cellAt(uv, p_cols, p_prog, p_phase, p_sweep, p_angle, p_flip, p_seed);
  float pulse = sin(ci.bt * 3.14159265);
  if (pulse <= 0.002) return vec4(c0, 0.0);
  vec2 lp = ci.local - 0.5;
  float edge = 0.5 - max(abs(lp.x), abs(lp.y));
  float frame = (1.0 - smoothstep(0.015, 0.10, edge)) * smoothstep(0.0, 0.015, edge);
  float wash = (1.0 - smoothstep(0.0, 0.42, edge)) * 0.22;
  float a = pow(pulse, 1.6) * clamp(frame * 0.75 + wash, 0.0, 1.0);
  return vec4(mix(c0, c1, frame), a);
}`,
});
