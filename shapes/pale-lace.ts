import { defineShape } from '../core/index.ts';

// One wedge of a pale openwork lace medallion. The pattern is a full doily in unit doily coordinates, centred on the
// origin; the fragment carries its own original centroid (cx, cy) and angular wedge (angle, half), so neighbouring
// wedges tile an intact medallion at rest and can be moved, turned and frayed as rigid pieces by the effect.
export const paleLace = defineShape({
  name: 'pale-lace',
  about: 'One scalloped wedge of a pale lace medallion with eyelets, leaves and a rosette, fraying as it breaks away.',
  params: {
    cx: 0, cy: 0, sc: 0.68, angle: 0, half: 0.4, phase: 0,
    points: 8, thread: 1, wear: 0, flash: 0,
  },
  thin: '',
  glsl: `void addLace(float dd, vec3 cc, inout float d, inout vec3 col) {
  if (dd < d) { d = dd; col = cc; }
}
vec4 shape(vec2 uv) {
  const float PI = 3.14159265;
  const float TAU = 6.2831853;
  vec2 P = vec2(p_cx, p_cy) + uv * p_sc;
  float r = length(P);
  float th = atan(P.y, P.x + 0.00001);
  float fold = PI / max(p_points, 3.0);
  float af = abs(mod(th - p_phase + fold, 2.0 * fold) - fold);
  vec2 q = vec2(r * cos(af), r * sin(af));
  float px = PIXEL * p_sc;
  float pix = step(0.5, PIXEL);
  float fl = clamp(p_flash, 0.0, 1.0);
  float w = max(0.028 * p_thread, 0.52 * px) * (1.0 + 0.32 * fl);
  float wn = w * (1.0 - 0.32 * p_wear);

  float d = 1e5;
  vec3 col = c2;

  // Outer scalloped rim, widest on each motif spoke and pinched to a cusp between motifs.
  float rEdge = 0.845 + 0.105 * cos(PI * af / fold);
  addLace(abs(r - rEdge) - 1.25 * wn, mix(c0, c2, 0.55), d, col);

  // Picot bead on each cusp.
  if (pix < 0.5) {
    vec2 cusp = vec2(0.74 * cos(fold), 0.74 * sin(fold));
    addLace(length(q - cusp) - 1.9 * w, mix(c1, c2, 0.45), d, col);
  }

  if (pix > 0.5) {
    // Bold pixel-art lace: a ring of big eyelet holes and a centre bead, with room between the 1-pixel threads.
    float er = min(0.11, 0.34 * sin(fold));
    addLace(abs(length(q - vec2(0.40, 0.0)) - er) - 0.95 * wn, mix(c1, c2, 0.45), d, col);
    addLace(length(q) - 0.05, mix(c1, c2, 0.5), d, col);
  } else {
    // Eyelet ring in each scallop, with a bead inside it.
    vec2 qe = vec2(0.815, 0.0);
    float de = length(q - qe);
    addLace(abs(de - 0.056) - 0.85 * wn, mix(c1, c2, 0.45), d, col);
    addLace(de - 0.022, mix(c2, c0, 0.35), d, col);

    // Double inner hoop with a spoke joining it to the eyelet and a rib along the motif boundary.
    addLace(abs(r - 0.665) - 1.0 * wn, mix(c2, c0, 0.30), d, col);
    addLace(abs(r - 0.628) - 0.6 * wn, mix(c1, c2, 0.45), d, col);
    addLace(abs(q.y) - 0.55 * wn - max(0.665 - r, r - 0.736), mix(c2, c0, 0.30), d, col);
    float latB = q.x * sin(fold) - q.y * cos(fold);
    addLace(abs(latB) - 0.55 * wn - max(0.255 - r, r - 0.628), mix(c2, c0, 0.35), d, col);

    // A tall openwork leaf on each spoke, with a vein and a bead in its heart.
    float rx = 0.18;
    float ry = min(0.105, 0.3 * sin(fold));
    vec2 pc = vec2(0.465, 0.0);
    float pe = length(vec2((q.x - pc.x) / rx, q.y / ry));
    addLace(abs(pe - 1.0) * min(rx, ry) - 1.0 * wn, mix(c2, c0, 0.35), d, col);
    addLace(abs(q.y) - 0.5 * wn - max(pc.x - 0.16 - q.x, q.x - (pc.x + 0.16)), mix(c1, c2, 0.45), d, col);
    addLace(length(q - pc) - 0.032, mix(c1, c2, 0.55), d, col);

    // Inner hoop, a ring of round petals and a centre bead.
    addLace(abs(r - 0.255) - 0.9 * wn, mix(c2, c0, 0.35), d, col);
    float rp = min(0.065, 0.95 * 0.155 * sin(fold));
    addLace(abs(length(q - vec2(0.155, 0.0)) - rp) - 0.78 * wn, mix(c2, c1, 0.45), d, col);
    addLace(length(q) - 0.038, mix(c1, c2, 0.5), d, col);
  }

  // Keep only this wedge of the doily, with a hair of overlap so tiled edges never show a seam.
  float rel = mod(th - p_angle + PI, TAU) - PI;
  float dWedge = max(r - 1.0, max(-r * sin(p_half - rel), -r * sin(p_half + rel)));
  float dAll = max(d, dWedge);

  // Fray: noise eats the threads away as the fragment breaks up.
  float nz = 0.10 + 0.90 * clamp(fbm(P * 6.0 + vec2(13.0, 5.0) * PLAY) * 1.12, 0.0, 1.0);
  dAll = max(dAll, (p_wear * 1.02 - nz) * 0.11);

  col = mix(col, c2, fl * 0.85);
  return vec4(col, fillw(dAll, 0.16));
}`,
});
