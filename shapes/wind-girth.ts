// A saddle girth, side on: a leather strap that hangs down from the saddle, its stitching, its row of holes, the
// buckle that holds it and a band of sheen that runs along it. The strap, the stitching and the sheen share one
// quad (the same size and place) and one centre line, so they stay together as the strap goes from slack to taut.
// All sizes below are in effect units (SIZE is the quad's half-size in units); a distance is divided by SIZE.y to
// give the uv-sized distance that fill() and inked() expect.
import { defineShape } from '../core/define.ts';

const SHARED = `
// Where the strap's centre line is at height y: slack leather waves, a taut strap is straight. The top, where it is
// held by the buckle, never moves.
float gsCx(float y, float sag, float ph, float top) {
  float k = 1.0 - smoothstep(top - 1.2, top - 0.05, y);
  return sag * k * (0.27 * sin(y * 2.7 + ph) + 0.07 * sin(y * 6.3 + ph * 1.7));
}
// Signed distance, in units, to the strap: a rounded band between bot and top, w wide, round its centre line.
float gsBody(vec2 q, float cx, float w, float top, float bot) {
  float r = min(w * 0.4, 0.09);
  vec2 hs = vec2(max(w * 0.5 - r, 0.0), max((top - bot) * 0.5 - r, 0.0));
  vec2 d = abs(q - vec2(cx, (top + bot) * 0.5)) - hs;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}
`;

/** The leather band, with its holes, its edges and the creases of slack. */
export const girthStrap = defineShape({
  name: 'girth-strap',
  about:
    'A vertical leather strap: c0 the leather, c1 its lit edge and ridge, c2 its dark edge, holes and creases. The ' +
    'quad half-size is in units; top and bottom are the ends of the strap in the same units.',
  params: {
    /** Strap width, in units. */
    width: 0.5,
    /** 1 is a slack, waving strap and 0 a straight one. */
    sag: 1,
    phase: 0,
    top: 0.8,
    bottom: -0.85,
    /** Distance between holes, in units. */
    pitch: 0.28,
    /** How far the row of holes has been pulled up, in units. */
    shift: 0,
    /** Hole radius, in units. */
    hole: 0.065,
    /** The row of holes runs between these two heights. */
    holeLow: -0.62,
    holeHigh: 0.2,
    /** Ridge and edge strength. Flat themes keep it low. */
    ridge: 1,
  },
  thin: 'width',
  glsl: `${SHARED}
vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float cx = gsCx(q.y, p_sag, p_phase, p_top);
  float w = p_width;
  float d = gsBody(q, cx, w, p_top, p_bottom) / SIZE.y;
  float a = (q.x - cx) / max(w * 0.5, 0.001);
  // The leather: a lit ridge near one edge, a dark rim on the other, and creases across it while it is slack.
  vec3 rgb = c0;
  float ridge = (1.0 - smoothstep(0.0, 0.14, abs(a + 0.52))) * p_ridge;
  rgb = mix(rgb, c1, ridge * 0.9);
  rgb = mix(rgb, c2, smoothstep(0.62, 0.95, a) * 0.8 * p_ridge);
  float crease = smoothstep(0.78, 0.98, sin(q.y * 17.0 + p_phase * 2.0 + a * 1.3)) * clamp(p_sag, 0.0, 1.0);
  rgb = mix(rgb, c2, crease * 0.55);
  // Holes in a row, which slide up as the strap is drawn through the buckle. Each hole shrinks away before it
  // reaches the buckle, and grows as it comes in at the foot.
  float k = floor((q.y - p_shift) / p_pitch + 0.5);
  float cy = p_shift + k * p_pitch;
  float grow = clamp((p_holeHigh - cy) / 0.14, 0.0, 1.0) * clamp((cy - p_holeLow) / 0.14, 0.0, 1.0);
  float hr = max(p_hole * grow, 0.0);
  float hd = (length(vec2(q.x - cx, q.y - cy)) - hr) / SIZE.y;
  float hole = fillw(hd, 0.08) * step(0.001, hr);
  rgb = mix(rgb, c2, hole);
  return vec4(inked(rgb, d), fill(d));
}`,
});

/** Two rows of stitches along the strap's edges, crooked while it is slack and straight once it is taut. */
export const girthStitch = defineShape({
  name: 'girth-stitch',
  about:
    'Two rows of dashes along the edges of the strap, c0 the thread. wob is how crooked they are (1 slack, 0 straight). ' +
    'Draw it in the same quad as girth-strap with the same width, sag, phase, top, bottom and shift.',
  params: {
    width: 0.5,
    sag: 1,
    phase: 0,
    top: 0.8,
    bottom: -0.85,
    pitch: 0.2,
    shift: 0,
    /** Distance of each row in from the edge, in units. */
    inset: 0.075,
    /** Half-length of a dash, in units. */
    dash: 0.05,
    /** Half-thickness of a dash, in units. */
    thick: 0.032,
    /** How crooked the stitches are. */
    wob: 1,
  },
  thin: 'thick',
  glsl: `${SHARED}
vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float cx = gsCx(q.y, p_sag, p_phase, p_top);
  float s = q.x >= cx ? 1.0 : -1.0;
  float k = floor((q.y - p_shift) / p_pitch);
  float cy = p_shift + (k + 0.5) * p_pitch;
  float zig = p_wob * 0.055 * sin(k * 2.9 + p_phase * 3.0 + s * 1.7);
  float tilt = p_wob * 0.55 * sin(k * 1.7 + s * 2.1 + p_phase);
  float xs = cx + s * (p_width * 0.5 - p_inset) + zig;
  float dy = q.y - cy;
  vec2 e = vec2(q.x - tilt * dy - xs, max(abs(dy) - p_dash, 0.0));
  float th = max(p_thick / SIZE.y, 0.7 * PIXEL);
  float d = length(e) / SIZE.y - th;
  // Only along the strap, between the buckle and the foot, and never past its width.
  float inside = step(p_bottom + 0.14, cy) * step(cy, p_top - 0.12);
  return vec4(c0, fillw(d, 0.06) * inside);
}`,
});

/** A buckle: a frame with a prong that lifts when the strap is slack and lies across when it is shut. */
export const girthBuckle = defineShape({
  name: 'girth-buckle',
  about:
    'A buckle drawn in units: c0 the frame, c1 the prong and the lit edge. open is how far the prong is lifted ' +
    '(1 lifted, 0 shut); glint lights it up for a moment.',
  params: {
    open: 1,
    glint: 0,
    /** Scale of the whole buckle, in units of half width. */
    frameW: 0.34,
    frameH: 0.26,
    bar: 0.075,
  },
  glsl: `
float gbBox(vec2 p, vec2 h, float r) {
  vec2 d = abs(p) - (h - r);
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float frame = max(gbBox(q, vec2(p_frameW, p_frameH), 0.05), -gbBox(q, vec2(p_frameW - p_bar * 2.0, p_frameH - p_bar * 2.0), 0.02));
  // The prong turns about the middle of the left bar.
  vec2 pv = vec2(-(p_frameW - p_bar), 0.0);
  float ang = p_open * 0.8;
  vec2 dir = vec2(cos(ang), sin(ang));
  vec2 pa = q - pv;
  float t = clamp(dot(pa, dir), 0.0, (p_frameW - p_bar) * 1.45);
  float prong = length(pa - dir * t) - p_bar * 0.62;
  float d = min(frame, prong) / SIZE.y;
  // A lit top edge on the frame.
  float lit = smoothstep(0.0, 0.09, q.y - (p_frameH - p_bar * 1.3));
  vec3 rgb = mix(c0, c1, clamp(lit, 0.0, 1.0));
  rgb = mix(rgb, c1, step(prong, frame) * 0.9);
  rgb = mix(rgb, c1, clamp(p_glint, 0.0, 1.0) * 0.4);
  return vec4(inked(rgb, d), fill(d));
}`,
});

/** A bright band that crosses the strap on a slant, to read as light on wet leather. */
export const girthSheen = defineShape({
  name: 'girth-sheen',
  about:
    'A slanted band of light that runs along the strap, c0 its middle and c1 its edge, only where there is strap. ' +
    'at is its height in units, band its half-length. Draw it in the same quad as girth-strap.',
  params: {
    width: 0.5,
    sag: 1,
    phase: 0,
    top: 0.8,
    bottom: -0.85,
    at: -0.8,
    band: 0.14,
    slant: 0.5,
  },
  thin: 'band',
  glsl: `${SHARED}
vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float cx = gsCx(q.y, p_sag, p_phase, p_top);
  float d = gsBody(q, cx, p_width, p_top, p_bottom) / SIZE.y;
  float off = abs(q.y - p_at - p_slant * (q.x - cx));
  float bd = (off - p_band) / SIZE.y;
  float core = fillw(bd + 0.06 / SIZE.y, 0.06);
  float edgeBand = fillw(bd, 0.06);
  float a = edgeBand * step(d, 0.0);
  vec3 rgb = mix(c1, c0, core);
  return vec4(rgb, a);
}`,
});
