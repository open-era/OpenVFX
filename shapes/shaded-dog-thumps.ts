import { defineShape } from '../core/define.ts';

/** A hound lying on its belly in the shade, head resting on its paws, one hind leg lifting and slapping the dust. */
export const lyingDog = defineShape({
  name: 'lying-dog',
  about: 'A lying hound silhouette: raised head and floppy ear, stretched front paws, tail and one hind paw thumping the ground.',
  params: { lift: 0, tail: 0.3, ear: 1, bounce: 0 },
  glsl: `float sdEll(vec2 p, vec2 c, vec2 r) {
  vec2 q = (p - c) / r;
  return (length(q) - 1.0) * min(r.x, r.y);
}
float sdSeg(vec2 p, vec2 a, vec2 b, float r) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - r;
}
float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
vec4 shape(vec2 uv) {
  // Local units: the ground is p.y = -1 and x is stretched by the quad's aspect so curves stay round.
  vec2 p = vec2(uv.x * ASPECT, uv.y);
  float b = p_bounce * 0.055;
  vec2 q = p - vec2(0.0, b);
  // Barrel, chest, haunch and the neck that lifts the head clear of the back.
  float body = sdEll(q, vec2(-0.10, -0.40), vec2(1.12, 0.34));
  float chest = sdEll(q, vec2(-0.92, -0.44), vec2(0.46, 0.38));
  float haunch = sdEll(q, vec2(0.82, -0.40), vec2(0.48, 0.42));
  float neck = sdSeg(q, vec2(-1.02, -0.30), vec2(-1.42, -0.18), 0.23);
  // Raised head, muzzle and nose resting down toward the front paws.
  float head = sdEll(q, vec2(-1.62, -0.10), vec2(0.36, 0.30));
  float muzzle = sdEll(q, vec2(-1.88, -0.36), vec2(0.28, 0.16));
  float nose = sdEll(q, vec2(-2.10, -0.38), vec2(0.095, 0.085));
  // Floppy ear hanging beside the cheek.
  vec2 earTip = vec2(-1.68 - 0.10 * p_ear, -0.06 - 0.30 * p_ear);
  float earD = sdSeg(q, vec2(-1.38, 0.06), earTip, 0.135);
  // Two front paws stretched forward along the ground.
  float frontLeg = sdSeg(p, vec2(-1.14, -0.66), vec2(-1.70, -0.86), 0.15);
  float frontPaw = sdEll(p, vec2(-1.82, -0.88), vec2(0.24, 0.115));
  float frontPaw2 = sdEll(p, vec2(-1.56, -0.93), vec2(0.22, 0.10));
  // Tail: lies along the ground and its tip lifts with the thumps.
  vec2 tailBase = vec2(1.16, -0.62) + vec2(0.0, b);
  vec2 tailMid = vec2(1.60, -0.84) + vec2(0.0, b * 0.5);
  vec2 tailTip = vec2(1.95, -0.84 + 0.40 * p_tail) + vec2(0.0, b * 0.4);
  float tail1 = sdSeg(p, tailBase, tailMid, 0.115);
  float tail2 = sdSeg(p, tailMid, tailTip, 0.075);
  // Hind leg: the thigh and shin run out past the rump to a paw that lifts and slaps back down.
  float lift = p_lift;
  vec2 hip = vec2(0.90, -0.42) + vec2(0.0, b);
  vec2 knee = vec2(1.34 + 0.05 * lift, -0.54 + 0.14 * lift + b * 0.5);
  vec2 paw = vec2(1.80 - 0.05 * lift, -0.885 + 0.46 * lift);
  float thigh = sdSeg(p, hip, knee, 0.155);
  float shin = sdSeg(p, knee, paw, 0.115);
  float pawD = sdEll(p, paw + vec2(0.05, 0.0), vec2(0.23, 0.105));
  float legD = min(min(thigh, shin), pawD);
  // Smooth union of every part into one silhouette.
  float d = body;
  d = smin(d, chest, 0.14);
  d = smin(d, haunch, 0.12);
  d = smin(d, neck, 0.12);
  d = smin(d, head, 0.10);
  d = smin(d, muzzle, 0.10);
  d = smin(d, nose, 0.05);
  d = smin(d, earD, 0.05);
  d = smin(d, tail1, 0.09);
  d = smin(d, tail2, 0.06);
  d = smin(d, legD, 0.08);
  d = smin(d, frontLeg, 0.09);
  d = smin(d, frontPaw, 0.06);
  d = smin(d, frontPaw2, 0.06);
  // Shade along the underside, lighter back, warm rim on the top edge.
  float up = clamp((p.y + 1.0) / 1.15, 0.0, 1.0);
  vec3 col = mix(c1, c0, smoothstep(0.16, 0.74, up));
  col = mix(col, c2, 0.34 * smoothstep(0.52, 0.95, up) * smoothstep(-0.78, -0.46, p.y));
  col *= mix(0.72, 1.0, smoothstep(-1.0, -0.60, p.y));
  // The floppy ear sits in deeper shade.
  col = mix(col, mix(c1, col, 0.22), fillw(earD + 0.02, 0.22) * 0.65);
  // The hind leg is picked out so its thumping reads even in a small cell.
  col = mix(col, mix(col, c2, 0.55), fillw(legD, 0.26) * 0.80);
  // Closed eye, dark nose and a short mouth line keep the face readable.
  float eye = sdSeg(q, vec2(-1.74, -0.12), vec2(-1.58, -0.16), 0.05);
  col = mix(col, col * 0.38, fillw(eye, 0.10));
  col = mix(col, col * 0.30, fillw(nose, 0.10));
  float mouth = sdSeg(q, vec2(-2.16, -0.45), vec2(-1.92, -0.48), 0.032);
  col = mix(col, col * 0.55, fillw(mouth, 0.10) * 0.7);
  return vec4(inked(col, d), fill(d));
}`,
});

/** A dappled pool of leaf shade lying on the dusty ground. */
export const treeShade = defineShape({
  name: 'tree-shade',
  about: 'An irregular pool of shade with dappled gaps of light through leaves.',
  params: { turn: 0.5, leaf: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = vec2(uv.x * ASPECT, uv.y);
  float ang = atan(uv.y, uv.x);
  float r = length(vec2(uv.x, uv.y * 1.22));
  // Lobed edge: a broad canopy shadow with a few smaller notches.
  float wob = 0.09 * sin(ang * 3.0 + p_turn)
            + 0.05 * sin(ang * 5.0 - p_turn * 1.7)
            + 0.03 * sin(ang * 8.0 + p_turn * 2.6);
  float edge = 0.84 + wob;
  float d = r - edge;
  // Dappled flecks of light falling through leaves: crisp in flat art, soft in the soft styles.
  vec2 q = p * 2.9 + vec2(p_turn * 1.9, p_turn * 0.7);
  float n = vnoise(q) * 0.66 + vnoise(q * 2.07 + 4.1) * 0.34;
  float soft = clamp(EDGE * 1.6, 0.0, 1.0);
  float gap = mix(step(0.68, n), smoothstep(0.58, 0.84, n), soft);
  float leaf = p_leaf * gap * smoothstep(0.03, 0.16, edge - r);
  float a = fill(d);
  vec3 col = mix(c0, c1, leaf);
  col *= mix(0.84 + 0.16 * (1.0 - clamp(r / max(edge, 0.01), 0.0, 1.0)), 1.0, leaf);
  return vec4(col, a);
}`,
});
