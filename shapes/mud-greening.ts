import { defineShape } from '../core/define.ts';

// Ground shapes for a bare mud patch turning green. Both ground shapes share one outline, built from PLAY so the
// green carpet replaces the mud exactly. The flat stand-in of the 3D grass shoots stands upright above them.
const BLOB = `float blobR(vec2 uv, vec2 sv) {
  float n1 = vnoise(uv * 2.3 + sv);
  float n2 = vnoise(uv * 5.1 - sv * 1.3);
  return 0.86 + 0.20 * (n1 - 0.5) + 0.10 * (n2 - 0.5);
}`;

/** The bare mud: drying plates, lumpy clods, deep cracks and wet glints, lying flat on the ground. */
export const mudBed = defineShape({
  name: 'mud-bed',
  about: 'A patch of bare cracked mud with lumpy clods, deep cracks and wet glints, lying flat on the ground.',
  params: { cell: 0.52, crack: 1, wet: 0.65 },
  thin: '',
  glsl: `${BLOB}
vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float sMax = max(SIZE.x, SIZE.y);
  vec2 sv = vec2(PLAY * 17.0 + 1.3, PLAY * 11.0 + 4.1);
  float edgeR = blobR(uv, sv);
  float dEdge = (length(uv) - edgeR) * 0.9;
  float inside = fillw(dEdge, 0.2);

  // Plates of drying mud: one jittered point per grid cell, cracks along their seams.
  vec2 g = q / max(p_cell, 0.16) + vec2(PLAY * 13.0, PLAY * 7.0);
  vec2 ip = floor(g);
  vec2 fp = fract(g);
  float f1 = 9.0;
  float f2 = 9.0;
  float tint = 0.0;
  for (int j = -1; j < 2; j++) {
    for (int i = -1; i < 2; i++) {
      vec2 o = vec2(float(i), float(j));
      vec2 id = ip + o;
      vec2 pt = o + vec2(0.15) + 0.7 * vec2(hash21(id), hash21(id + 17.3));
      float d = length(pt - fp);
      if (d < f1) { f2 = f1; f1 = d; tint = hash21(id + 5.1); }
      else if (d < f2) { f2 = d; }
    }
  }
  float edgeD = (f2 - f1) * 0.5 * p_cell / sMax;
  float crack = clamp(p_crack, 0.0, 1.6);
  float line = stroke(edgeD, (0.018 + 0.024 * crack) / sMax) * clamp(crack * 0.85, 0.0, 1.0);

  // Lumpy clods shaded from the deep mud up to the lit crests.
  float lump = vnoise(q * 2.4 + sv);
  float grain = vnoise(q * 6.4 - sv);
  float tone = 0.42 + 0.5 * tint + 0.34 * smoothstep(0.38, 0.9, lump) + 0.16 * (grain - 0.5);
  vec3 mud = c0 * (0.42 + 0.8 * clamp(tone, 0.0, 1.0));
  // Wet glints in the low spots between the clods.
  float wet = smoothstep(0.58, 0.85, vnoise(q * 1.8 + sv * 0.7)) * p_wet;
  vec3 col = mix(mud, c1, clamp(wet, 0.0, 1.0) * 0.66);
  col = mix(col, c0 * 0.32, min(1.0, line));
  // A faint dried rim just inside the patch edge.
  float rim = smoothstep(0.0, 0.16, -dEdge) * (1.0 - smoothstep(0.16, 0.4, -dEdge));
  col = mix(col, c0 * 1.18, 0.22 * rim);
  return vec4(inked(col, dEdge), inside);
}`,
});

/** The green front creeping over the same patch: leafy cushions spread outward with a bright young rim. */
export const greenCarpet = defineShape({
  name: 'mud-greening',
  about: 'Leafy green cushions spreading over the mud patch from the centre outward, with a bright ragged young rim at the advancing edge.',
  params: { front: 0.15, ragged: 0.6, tufts: 7, band: 0.065 },
  thin: '',
  glsl: `${BLOB}
vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float sMax = max(SIZE.x, SIZE.y);
  vec2 sv = vec2(PLAY * 17.0 + 1.3, PLAY * 11.0 + 4.1);
  float edgeR = blobR(uv, sv);
  float r = length(uv);
  float dEdge = (r - edgeR) * 0.9;
  float patchMask = fillw(dEdge, 0.2);

  // The advancing front is a ragged ring: its wobble grows with its reach, so the young edge breaks into lobes.
  vec2 dir = r > 0.0001 ? uv / r : vec2(1.0, 0.0);
  float wob = (vnoise(dir * 2.7 + sv * 1.7) - 0.5) * 0.2 + (vnoise(uv * 4.6 - sv) - 0.5) * 0.1;
  float fringe = (vnoise(uv * 9.0 + sv * 0.6) - 0.5) * 0.035;
  float front = p_front + wob * p_ragged * (0.3 + 0.7 * clamp(p_front, 0.0, 1.2));
  float lead = front - r + fringe;
  float greenMask = fillw(-lead, 0.14) * patchMask;

  // Leafy cushions: rounded tufts with deep seams between them.
  float cell = 2.0 * sMax * 0.86 / max(p_tufts, 1.5);
  vec2 g = q / cell + vec2(PLAY * 13.0, PLAY * 7.0);
  vec2 ip = floor(g);
  vec2 fp = fract(g);
  float f1 = 9.0;
  float f2 = 9.0;
  float th = 0.0;
  for (int j = -1; j < 2; j++) {
    for (int i = -1; i < 2; i++) {
      vec2 o = vec2(float(i), float(j));
      vec2 id = ip + o;
      vec2 pt = o + vec2(0.18) + 0.64 * vec2(hash21(id), hash21(id + 17.3));
      float d = length(pt - fp);
      if (d < f1) { f2 = f1; f1 = d; th = hash21(id + 5.1); }
      else if (d < f2) { f2 = d; }
    }
  }
  float seam = (f2 - f1) * 0.5;
  float dome = 1.0 - smoothstep(0.0, 0.62, f1);
  vec3 col = c0 * (0.46 + 0.56 * dome) * (0.86 + 0.26 * th);
  // Deep gaps between the cushions show the dark soil under the green.
  col = mix(col, c1, 0.6 * (1.0 - smoothstep(0.0, 0.12, seam)));
  // Bright young growth on the cushion tops and along the advancing rim.
  float tips = smoothstep(0.4, 0.06, f1) * (0.35 + 0.65 * th);
  col = mix(col, c2, 0.78 * tips);
  float band = max(p_band, 0.035);
  float rimB = smoothstep(0.0, band * 0.34, lead) * (1.0 - smoothstep(band * 0.55, band, lead));
  col = mix(col, c0 * 1.32, 0.45 * rimB);
  col = mix(col, c2, 0.85 * rimB);
  return vec4(inked(col, dEdge), greenMask);
}`,
});

/** A row of upright green grass blades: the flat stand-in for the 3D grass shoots. */
export const shootCluster = defineShape({
  name: 'mud-shoots',
  about: 'A row of tapering green grass blades that spring up, lean outward and sway gently.',
  params: { blades: 8, grow: 1, lean: 0.3, phase: 0 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float blades = max(1.0, p_blades);
  float x = (uv.x * 0.5 + 0.5) * blades;
  float idx = floor(x);
  float h = (uv.y + 1.0) * 0.5;
  float rnd = hash21(vec2(idx + p_phase * 3.1, 2.7));
  float rnd2 = hash21(vec2(idx + 7.0, p_phase * 5.3 + 5.0));
  float tip = (0.56 + 0.42 * rnd) * p_grow;
  if (tip < 0.02) return vec4(0.0);
  float yy = clamp(h / tip, 0.0, 1.0);
  float xc = ((idx + 0.5) / blades) * 1.4 - 0.7;
  float sway = 0.04 * sin(T * 2.3 + p_phase + rnd2 * 6.2831853) * yy * yy;
  float xb = xc + xc * p_lean * yy * yy + sway;
  float halfW = (0.34 / blades) * pow(1.0 - yy, 0.78);
  float d = max(abs(uv.x - xb) - halfW, (h - tip) * 1.4);
  d = max(d, -uv.y - 1.0);
  vec3 rgb = mix(c1 * 0.5, c0, 0.24 + 0.76 * yy);
  rgb = mix(rgb, c2, 0.5 * smoothstep(0.62, 1.0, yy));
  return vec4(rgb, fillw(d, 0.35 / blades));
}`,
});
