import { defineShape } from '../core/define.ts';

/**
 * Brushed ink drawing of a rocket on a note card. One shared set of hand-wobble, brush-stroke and brush-fill helpers
 * keeps every part on the same sheet, and each part's reveal `draw` runs 0..1 as the pen travels over it (or back).
 */
const common = `
float inkHead(float draw, float s0, float s1) {
  return clamp((draw - s0) / max(s1 - s0, 1e-4), 0.0, 1.0);
}

// One unsteady hand across the whole sheet, so the card and every stroke wander together a little.
vec2 inkHand(vec2 uv, float salt, float wobble) {
  return uv + (wobble * 0.009) * vec2(
    sin(uv.y * 11.0 + salt * 5.0) + 0.45 * sin(uv.y * 26.0 - salt * 2.3),
    cos(uv.x * 9.5 + salt * 4.0) + 0.45 * sin(uv.x * 24.0 + salt * 1.7));
}

// The rocket leans by tilt inside the card: evaluate the upright drawing in these turned coordinates.
vec2 inkRocket(vec2 plate, float tilt) {
  return rot2(-tilt) * plate;
}

float inkBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

float inkHalf(vec2 p, vec2 a, vec2 b) {
  vec2 e = b - a;
  return dot(p - a, vec2(-e.y, e.x)) / max(length(e), 1e-4);
}

// Convex triangle wound counter-clockwise: negative inside.
float inkTri(vec2 p, vec2 a, vec2 b, vec2 c) {
  return max(max(-inkHalf(p, a, b), -inkHalf(p, b, c)), -inkHalf(p, c, a));
}

// A brush stroke from a to b, drawn up to head (0..1) of its length, with pressure, tapered ends and a hand bow.
float inkLine(vec2 p, vec2 a, vec2 b, float head, float w, float seed, float wobble) {
  if (head <= 0.0015) return 1000.0;
  float h = clamp(head, 0.0, 1.0);
  vec2 ab = b - a;
  float l2 = max(dot(ab, ab), 1e-6);
  float len = sqrt(l2);
  float t = clamp(dot(p - a, ab) / l2, 0.0, h);
  vec2 n = vec2(-ab.y, ab.x) / len;
  float bow = wobble * 0.011 * sin(t * 3.14159) * sin(seed * 4.0 + 0.6);
  vec2 q = p - (a + ab * t + n * bow);
  float press = 0.84 + 0.16 * sin(t * 5.4 + seed * 4.0) + 0.10 * sin(t * 11.7 + seed * 9.0);
  float ends = mix(0.55, 1.0, smoothstep(0.0, 0.09, t)) * mix(0.70, 1.0, smoothstep(0.0, 0.12, 1.0 - t));
  float r = max(w * press * ends, 0.58 * PIXEL);
  return length(q) - r;
}

// A round pen ring (or an arc) revealed from angle a0 along span as head runs 0..1.
float inkRing(vec2 p, vec2 c, float R, float head, float w, float a0, float span, float seed, float wobble) {
  if (head <= 0.0015) return 1000.0;
  float h = clamp(head, 0.0, 1.0);
  vec2 q = p - c;
  float ang = atan(q.y, q.x);
  float rr = length(q);
  float wob = 1.0 + wobble * (0.030 * sin(ang * 5.0 + seed * 4.0) + 0.016 * sin(ang * 9.0 - seed * 3.0));
  float edge = max(w * (0.86 + 0.14 * sin(ang * 3.0 + seed * 5.0)), 0.58 * PIXEL);
  float da = fract((ang - a0) / 6.2831853) * 6.2831853;
  float reach = h * span;
  if (reach >= span - 0.002 || da <= reach) return abs(rr - R * wob) - edge;
  vec2 tip = R * wob * vec2(cos(a0 + reach), sin(a0 + reach));
  return length(q - tip) - edge;
}

// An irregular ink blob centred at c that grows to its full radius r with head 0..1.
float inkBlob(vec2 p, vec2 c, float r, float head, float seed) {
  if (head <= 0.0015) return 1000.0;
  vec2 q = p - c;
  float ang = atan(q.y, q.x);
  float lump = 0.84 + 0.14 * sin(ang * 3.0 + seed * 6.0) + 0.10 * sin(ang * 5.0 - seed * 9.0);
  float rr = max(r * clamp(head, 0.0, 1.0), 0.55 * PIXEL);
  return length(q) - rr * lump;
}
`;

/** The paper note card behind everything: a coloured front sheet over a darker backing sheet, with a folded dog-ear. */
export const inkCard = defineShape({
  name: 'ink-card',
  about: 'A hand-cut note card with a coloured backing sheet, a folded bottom-right corner and flecked paper grain.',
  params: { wobble: 1, salt: 0.5 },
  glsl: `${common}
vec4 shape(vec2 uv) {
  vec2 p = inkHand(uv, p_salt, p_wobble * 0.8);
  float grain = vnoise(uv * 44.0 + p_salt * 7.0);
  float fibre = vnoise(uv * 104.0 + p_salt * 3.0);
  // Backing sheet, a shade larger and shifted, peeking out as a coloured frame along the right and foot.
  vec2 pb = p - vec2(0.032, -0.036);
  float dBack = inkBox(pb, vec2(0.85, 0.85), 0.06);
  // Front sheet with the bottom-right corner cut for the fold.
  float dBox = inkBox(p, vec2(0.79, 0.79), 0.05);
  float crease = (p.x - p.y - 1.27) / 1.41421356;
  float dFront = max(dBox, crease);
  float mBack = fillw(dBack, 0.55);
  float mFront = fillw(dFront, 0.3);
  vec3 backCol = mix(c1 * 0.84, c1, 0.55 + 0.45 * grain);
  vec3 paper = mix(c0, c1, 0.07 + 0.09 * (0.5 - 0.5 * uv.y) + 0.15 * (grain - 0.5));
  paper = mix(paper, c2, 0.09 * smoothstep(0.1, 1.0, uv.x * 0.6 + uv.y * 0.4));
  paper *= 0.97 + 0.06 * fibre;
  vec3 col = backCol;
  float a = mBack;
  col = mix(col, paper, mFront);
  a = max(a, mFront);
  // Printed accent band along the foot of the card, under the ink.
  float mBand = fillw(p.y + 0.615, 0.2) * mFront;
  vec3 bandCol = mix(c2, c0, 0.16 + 0.12 * grain) * (0.96 + 0.08 * fibre);
  col = mix(col, bandCol, mBand);
  // The turned-over corner flap, in the accent tone with its own fold shading.
  float dFlap = max(max(0.48 - p.x, p.y + 0.48), crease);
  float mFlap = fillw(dFlap, 0.1) * mFront;
  col = mix(col, mix(c2, c0, 0.22) * (0.88 + 0.18 * fibre), mFlap);
  return vec4(col, a);
}`,
});

/** The rocket body: tapered fuselage outline, ogive nose cone, inked nose band, seam, rivets, nozzle and hatched shading. */
export const inkHull = defineShape({
  name: 'ink-hull',
  about: 'Brush outline of a rocket hull with an ogive nose, a solid inked nose band, seam rivets, a nozzle bell and diagonal hatching.',
  params: { draw: 1, weight: 1, hatch: 0.65, wobble: 1, tilt: 0.12, salt: 0.5 },
  glsl: `${common}
vec4 shape(vec2 uv) {
  vec2 plate = inkHand(uv, p_salt, p_wobble * 0.8);
  vec2 r = inkRocket(plate, p_tilt);
  float w = 0.040 * p_weight;
  float wl = 0.026 * p_weight;
  float d = 1000.0;
  float h;

  // Left flank, drawn from the foot up to the shoulder.
  h = inkHead(p_draw, 0.00, 0.075);
  d = min(d, inkLine(r, vec2(-0.215, -0.34), vec2(-0.212, 0.02), h, w, 1.1, p_wobble));
  h = inkHead(p_draw, 0.06, 0.14);
  d = min(d, inkLine(r, vec2(-0.212, 0.02), vec2(-0.195, 0.30), h, w, 1.7, p_wobble));
  // Nose curve, left shoulder to tip.
  h = inkHead(p_draw, 0.13, 0.18);
  d = min(d, inkLine(r, vec2(-0.195, 0.30), vec2(-0.178, 0.42), h, w, 2.1, p_wobble));
  h = inkHead(p_draw, 0.175, 0.225);
  d = min(d, inkLine(r, vec2(-0.178, 0.42), vec2(-0.125, 0.532), h, w, 2.4, p_wobble));
  h = inkHead(p_draw, 0.22, 0.265);
  d = min(d, inkLine(r, vec2(-0.125, 0.532), vec2(-0.048, 0.622), h, w, 2.7, p_wobble));
  h = inkHead(p_draw, 0.26, 0.30);
  d = min(d, inkLine(r, vec2(-0.048, 0.622), vec2(0.0, 0.66), h, w * 0.92, 2.9, p_wobble));
  // Nose curve, tip down to the right shoulder.
  h = inkHead(p_draw, 0.295, 0.335);
  d = min(d, inkLine(r, vec2(0.0, 0.66), vec2(0.048, 0.622), h, w * 0.92, 3.2, p_wobble));
  h = inkHead(p_draw, 0.33, 0.375);
  d = min(d, inkLine(r, vec2(0.048, 0.622), vec2(0.125, 0.532), h, w, 3.5, p_wobble));
  h = inkHead(p_draw, 0.37, 0.425);
  d = min(d, inkLine(r, vec2(0.125, 0.532), vec2(0.178, 0.42), h, w, 3.8, p_wobble));
  h = inkHead(p_draw, 0.42, 0.46);
  d = min(d, inkLine(r, vec2(0.178, 0.42), vec2(0.195, 0.30), h, w, 4.0, p_wobble));
  // Right flank, shoulder down to the foot.
  h = inkHead(p_draw, 0.455, 0.535);
  d = min(d, inkLine(r, vec2(0.195, 0.30), vec2(0.212, 0.02), h, w, 4.3, p_wobble));
  h = inkHead(p_draw, 0.53, 0.60);
  d = min(d, inkLine(r, vec2(0.212, 0.02), vec2(0.215, -0.34), h, w, 4.6, p_wobble));
  // Foot of the hull.
  h = inkHead(p_draw, 0.59, 0.66);
  d = min(d, inkLine(r, vec2(0.215, -0.34), vec2(-0.215, -0.34), h, w, 4.9, p_wobble));

  // Solid inked stripe across the nose shoulder, brushed on left to right.
  h = inkHead(p_draw, 0.56, 0.64);
  float bandY = r.y - 0.238 - 0.03 * (r.x * r.x) / 0.04;
  float dBand = max(abs(bandY) - 0.030, abs(r.x) - 0.198);
  dBand = max(dBand, r.x - mix(-0.215, 0.215, h));
  d = min(d, dBand);

  // Panel seam and three rivets below the porthole.
  h = inkHead(p_draw, 0.63, 0.69);
  d = min(d, inkLine(r, vec2(-0.195, -0.045), vec2(0.195, -0.045), h, wl, 5.2, p_wobble));
  h = inkHead(p_draw, 0.68, 0.75);
  d = min(d, inkBlob(r, vec2(-0.115, -0.085), 0.021, h, 5.6));
  d = min(d, inkBlob(r, vec2(0.0, -0.085), 0.021, h, 5.9));
  d = min(d, inkBlob(r, vec2(0.115, -0.085), 0.021, h, 6.2));

  // Nozzle bell under the hull foot.
  h = inkHead(p_draw, 0.68, 0.73);
  d = min(d, inkLine(r, vec2(-0.135, -0.34), vec2(-0.175, -0.43), h, w * 0.9, 6.5, p_wobble));
  d = min(d, inkLine(r, vec2(0.135, -0.34), vec2(0.175, -0.43), h, w * 0.9, 6.8, p_wobble));
  h = inkHead(p_draw, 0.72, 0.77);
  d = min(d, inkLine(r, vec2(-0.175, -0.43), vec2(0.175, -0.43), h, w * 0.9, 7.1, p_wobble));

  // Diagonal hatching shading the lower hull, one nail of the pen per stroke.
  for (int i = 0; i < 7; i++) {
    float fi = float(i);
    float show = clamp(p_hatch * 7.0 - fi, 0.0, 1.0);
    if (show > 0.01) {
      float x0 = -0.110 + 0.040 * fi;
      vec2 ha = vec2(x0, -0.100);
      vec2 hb = vec2(x0 - 0.065, -0.255);
      float hh = inkHead(p_draw, 0.76 + 0.028 * fi, 0.80 + 0.028 * fi) * show;
      float dl = inkLine(r, ha, hb, hh, 0.018 * p_weight, 8.0 + fi, p_wobble * 0.7);
      d = min(d, max(dl, abs(r.x) - 0.188));
    }
  }

  return vec4(c0, fillw(d, 0.12));
}`,
});

/** The swept tail fins, filled solid with ink and finished with a thick brush along the leading edge. */
export const inkFins = defineShape({
  name: 'ink-fins',
  about: 'Two swept rocket fins filled solid black ink, each with a heavier brush stroke along its leading edge.',
  params: { draw: 1, weight: 1, wobble: 1, tilt: 0.12, salt: 0.5 },
  glsl: `${common}
vec4 shape(vec2 uv) {
  vec2 plate = inkHand(uv, p_salt, p_wobble * 0.8);
  vec2 r = inkRocket(plate, p_tilt);
  vec2 q = vec2(abs(r.x), r.y);
  float d = 1000.0;
  float h = inkHead(p_draw, 0.0, 0.72);
  if (h > 0.0015) {
    vec2 grow = (q - vec2(0.20, -0.22)) / max(h, 0.05) + vec2(0.20, -0.22);
    d = min(d, inkTri(grow, vec2(0.20, -0.02), vec2(0.20, -0.36), vec2(0.56, -0.44)));
  }
  float ah = inkHead(p_draw, 0.32, 1.0);
  d = min(d, inkLine(q, vec2(0.20, -0.02), vec2(0.56, -0.44), ah, 0.026 * p_weight, 3.3, p_wobble * 0.7));
  return vec4(c0, fillw(d, 0.14));
}`,
});

/** The round porthole: a bold brush ring around dark ink glass with two paper glints bitten out. */
export const inkPorthole = defineShape({
  name: 'ink-porthole',
  about: 'A bold brushed ring porthole with dark ink glass and two paper-coloured glints, drawn after the hull.',
  params: { draw: 1, weight: 1, wobble: 1, tilt: 0.12, salt: 0.5 },
  glsl: `${common}
vec4 shape(vec2 uv) {
  vec2 plate = inkHand(uv, p_salt, p_wobble * 0.8);
  vec2 r = inkRocket(plate, p_tilt);
  vec2 c = vec2(0.0, 0.105);
  float d = 1000.0;
  float h1 = inkHead(p_draw, 0.0, 0.60);
  d = min(d, inkRing(r, c, 0.086, h1, 0.030 * p_weight, -2.3, 6.2831853, 2.1, p_wobble));
  float h2 = inkHead(p_draw, 0.50, 0.86);
  if (h2 > 0.0015) {
    vec2 g = (r - c) / max(h2, 0.05);
    float disc = length(g) - 0.046;
    float glintR = max(0.019, 0.62 * PIXEL);
    float glint = length(g - vec2(-0.018, 0.019)) - glintR;
    d = min(d, max(disc, -glint));
  }
  return vec4(c0, fillw(d, 0.12));
}`,
});

/** The exhaust flame: a solid ink flame with a bare card tongue, an inner ember and smoke wisps curling beside it. */
export const inkExhaust = defineShape({
  name: 'ink-exhaust',
  about: 'A solid ink exhaust flame with an uninked inner tongue, a dark ember curling in it and smoke wisps beside the nozzle.',
  params: { draw: 1, weight: 1, flame: 1, wobble: 1, tilt: 0.12, salt: 0.5 },
  glsl: `${common}
vec4 shape(vec2 uv) {
  vec2 plate = inkHand(uv, p_salt, p_wobble * 0.8);
  vec2 r = inkRocket(plate, p_tilt);
  float baseY = -0.415;
  float L = 0.205 * p_flame;
  vec2 q = vec2(r.x, baseY - r.y);
  float d = 1000.0;
  float w = 0.022 * p_weight;

  float hf = inkHead(p_draw, 0.0, 0.60);
  if (hf > 0.0015) {
    vec2 f = q / max(hf, 0.04);
    float s = clamp(f.y / max(L, 0.05), 0.0, 1.0);
    float sway = 0.070 * p_flame * sin(s * 4.2 + 0.9) * s * s;
    float halfW = 0.155 * pow(max(1.0 - s, 0.0), 0.72) * (0.86 + 0.14 * sin(s * 9.0 + 1.0));
    float outer = max(abs(f.x - sway) - halfW, max(-f.y, f.y - L));
    float s2 = clamp((f.y - 0.045) / max(L * 0.48, 0.04), 0.0, 1.0);
    float half2 = 0.062 * pow(max(1.0 - s2, 0.0), 0.80);
    float inner = max(abs(f.x - sway * 0.50) - half2, max(0.045 - f.y, f.y - (0.045 + L * 0.48)));
    d = max(outer, -inner);
  }

  // A short ember stroke curling inside the bare tongue.
  float hy = baseY - max(0.055, 0.32 * L);
  float he = inkHead(p_draw, 0.30, 0.62);
  d = min(d, inkLine(r, vec2(0.0, hy), vec2(-0.022 * p_flame, baseY - 0.62 * L), he, 0.013 * p_weight, 4.4, p_wobble * 0.5));

  // Smoke wisps curling away to either side of the nozzle, and two flying ink sparks.
  float fy = baseY - 0.03;
  float hw = inkHead(p_draw, 0.56, 0.86);
  d = min(d, inkLine(r, vec2(-0.24, fy), vec2(-0.34, fy - 0.13), hw, w, 9.1, p_wobble));
  d = min(d, inkLine(r, vec2(-0.34, fy - 0.13), vec2(-0.29, fy - 0.21), inkHead(p_draw, 0.80, 1.0), w * 0.9, 9.5, p_wobble));
  d = min(d, inkLine(r, vec2(0.24, fy), vec2(0.35, fy - 0.11), hw, w, 9.9, p_wobble));
  d = min(d, inkBlob(r, vec2(-0.40, fy - 0.20), 0.020, inkHead(p_draw, 0.84, 1.0), 7.3));
  d = min(d, inkBlob(r, vec2(0.36, fy - 0.17), 0.016, inkHead(p_draw, 0.88, 1.0), 7.8));

  return vec4(c0, fillw(d, 0.12));
}`,
});

/** Loose doodles around the rocket: speed lines, sparkles, ink spatter and a scribbled signature mark. */
export const inkDoodles = defineShape({
  name: 'ink-doodles',
  about: 'Loose ink doodles framing the rocket: speed lines beside the hull, four-point sparkles, ink spatter and a corner scribble.',
  params: { draw: 1, weight: 1, marks: 9, wobble: 1, tilt: 0.12, salt: 0.5 },
  glsl: `${common}
vec4 shape(vec2 uv) {
  vec2 plate = inkHand(uv, p_salt, p_wobble * 0.8);
  vec2 r = inkRocket(plate, p_tilt);
  float w = 0.026 * p_weight;
  float wl = 0.012 * p_weight;
  float count = p_marks;
  float d = 1000.0;
  float h;

  // Speed lines beside the leaning hull.
  if (count > 0.5) {
    h = inkHead(p_draw, 0.0, 0.30);
    d = min(d, inkLine(r, vec2(-0.58, 0.16), vec2(-0.58, -0.12), h, w * 1.05, 1.3, p_wobble));
  }
  if (count > 1.5) {
    h = inkHead(p_draw, 0.08, 0.38);
    d = min(d, inkLine(r, vec2(-0.66, 0.03), vec2(-0.66, -0.17), h, w * 0.85, 1.9, p_wobble));
  }
  if (count > 2.5) {
    h = inkHead(p_draw, 0.06, 0.36);
    d = min(d, inkLine(r, vec2(0.58, 0.14), vec2(0.58, -0.10), h, w * 1.05, 2.3, p_wobble));
  }
  if (count > 3.5) {
    h = inkHead(p_draw, 0.14, 0.44);
    d = min(d, inkLine(r, vec2(0.66, 0.01), vec2(0.66, -0.16), h, w * 0.85, 2.7, p_wobble));
  }

  // Two small four-point sparkles.
  if (count > 4.5) {
    vec2 c = vec2(-0.42, 0.50);
    float ha = inkHead(p_draw, 0.32, 0.55);
    float hb = inkHead(p_draw, 0.42, 0.65);
    d = min(d, inkLine(plate, c + vec2(-0.085, 0.0), c + vec2(0.085, 0.0), ha, wl * 1.15, 3.1, p_wobble * 0.5));
    d = min(d, inkLine(plate, c + vec2(0.0, -0.085), c + vec2(0.0, 0.085), hb, wl * 1.15, 3.4, p_wobble * 0.5));
  }
  if (count > 5.5) {
    vec2 c = vec2(0.44, 0.28);
    float ha = inkHead(p_draw, 0.42, 0.65);
    float hb = inkHead(p_draw, 0.52, 0.75);
    d = min(d, inkLine(plate, c + vec2(-0.070, 0.0), c + vec2(0.070, 0.0), ha, wl * 1.15, 3.7, p_wobble * 0.5));
    d = min(d, inkLine(plate, c + vec2(0.0, -0.070), c + vec2(0.0, 0.070), hb, wl * 1.15, 4.0, p_wobble * 0.5));
  }

  // Ink spatter dots flicked out around the sketch.
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    if (count > 6.5 + fi) {
      vec2 c;
      if (i == 0) c = vec2(-0.56, -0.40);
      else if (i == 1) c = vec2(0.55, -0.44);
      else if (i == 2) c = vec2(-0.54, 0.60);
      else c = vec2(0.54, 0.58);
      float rad = 0.026 + 0.012 * mod(fi, 2.0);
      float hd = inkHead(p_draw, 0.50 + 0.07 * fi, 0.66 + 0.07 * fi);
      d = min(d, inkBlob(plate, c, rad, hd, 5.0 + fi));
    }
  }

  // A small scribbled signature by the bottom-left corner.
  if (count > 10.5) {
    float h1 = inkHead(p_draw, 0.72, 0.86);
    float h2 = inkHead(p_draw, 0.84, 1.0);
    d = min(d, inkLine(plate, vec2(-0.58, -0.62), vec2(-0.50, -0.57), h1, wl * 1.5, 6.1, p_wobble));
    d = min(d, inkLine(plate, vec2(-0.50, -0.57), vec2(-0.42, -0.64), h1, wl * 1.5, 6.4, p_wobble));
    d = min(d, inkLine(plate, vec2(-0.42, -0.64), vec2(-0.32, -0.60), h2, wl * 1.5, 6.7, p_wobble));
  }

  return vec4(c0, fillw(d, 0.11));
}`,
});
