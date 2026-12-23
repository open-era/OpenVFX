import { defineShape } from '../core/define.ts';

/** One sleeping puppy seen from above: plump rump, chin on its paws, floppy ears and a tail curled round. */
export const sleepingPup = defineShape({
  name: 'sleeping-pup',
  about: 'A curled puppy lying asleep on the floor, its back swelling with each slow breath and its tail wrapped around.',
  params: { swell: 0.09, air: 0.5, ear: 1, curl: 0.55, mark: 0.55 },
  glsl: `float ovalPup(vec2 p, vec2 r) {
  return (length(p / r) - 1.0) * min(r.x, r.y);
}
float limbPup(vec2 p, vec2 a, vec2 b, float r0, float r1) {
  vec2 v = b - a;
  float t = clamp(dot(p - a, v) / max(dot(v, v), 1e-5), 0.0, 1.0);
  return length(p - a - v * t) - mix(r0, r1, t);
}
float joinPup(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
float edgeBand(float d, float w) {
  return smoothstep(-w, 0.0, d) * (1.0 - smoothstep(0.0, w, d));
}
float tailPup(vec2 q, float curl, out float tipT) {
  vec2 p0 = vec2(0.46, -0.17);
  vec2 p1 = vec2(0.08 + 0.10 * curl, -0.62 + 0.17 * curl);
  vec2 p2 = vec2(-0.44 + 0.05 * curl, -0.34 + 0.17 * curl);
  float d = 1e5;
  tipT = 0.0;
  vec2 prev = p0;
  for (int i = 0; i < 5; i++) {
    float t = (float(i) + 1.0) / 5.0;
    vec2 pt = mix(mix(p0, p1, t), mix(p1, p2, t), t);
    vec2 v = pt - prev;
    float h = clamp(dot(q - prev, v) / max(dot(v, v), 1e-5), 0.0, 1.0);
    float along = (float(i) + h) / 5.0;
    float rd = length(q - prev - v * h) - mix(0.105, 0.032, along);
    if (rd < d) { d = rd; tipT = along; }
    prev = pt;
  }
  return d;
}
vec4 shape(vec2 uv) {
  vec2 q = uv;
  float b = p_swell * p_air;
  vec3 shade = mix(c1, c0, 0.25);
  vec3 pale = mix(c2, c0, 0.34);
  vec3 dark = mix(c1, c0, 0.10) * 0.30;

  // Rump and shoulder: the back expands outward and a little toward the head on an inhale.
  float rump = ovalPup(q - vec2(0.185 + 0.09 * b, 0.01 + 0.05 * b), vec2(0.45 + 0.80 * b, 0.42 + 0.65 * b));
  float shoulder = ovalPup(q - vec2(-0.16, 0.055), vec2(0.33 + 0.30 * b, 0.335 + 0.45 * b));
  float body = joinPup(rump, shoulder, 0.11);

  // Head tucked toward the shoulder, snout resting forward-left on the floor.
  vec2 hb = vec2(-0.43 + 0.28 * b, 0.23 - 0.20 * b);
  float head = ovalPup(q - hb, vec2(0.265, 0.235));
  float snout = ovalPup(rot2(0.35) * (q - vec2(-0.71, 0.10)), vec2(0.115, 0.085));
  float face = joinPup(head, snout, 0.07);

  // Two floppy ears folded back over the head.
  float ef = p_ear;
  vec2 eL = hb + vec2(-0.115 * ef, 0.205 * ef);
  vec2 eR = hb + vec2(0.170 * ef, 0.185 * ef);
  float earL = ovalPup(rot2(-0.62) * (q - eL), vec2(0.185 * ef, 0.115 * ef));
  float earR = ovalPup(rot2(0.55) * (q - eR), vec2(0.172 * ef, 0.108 * ef));
  float earsD = joinPup(earL, earR, 0.03);
  face = joinPup(face, earsD, 0.04);
  float inL = ovalPup(rot2(-0.62) * (q - (eL + vec2(0.030, -0.012) * ef)), vec2(0.106 * ef, 0.058 * ef));
  float inR = ovalPup(rot2(0.55) * (q - (eR + vec2(-0.024, -0.014) * ef)), vec2(0.098 * ef, 0.054 * ef));
  float inner = min(inL, inR);

  // Front paws peeking forward from under the chin.
  float pawA = limbPup(q, vec2(-0.34, -0.10), vec2(-0.60, -0.155), 0.088, 0.072);
  pawA = joinPup(pawA, ovalPup(rot2(0.20) * (q - vec2(-0.635, -0.162)), vec2(0.078, 0.062)), 0.02);
  float pawB = limbPup(q, vec2(-0.13, -0.155), vec2(-0.40, -0.255), 0.084, 0.070);
  pawB = joinPup(pawB, ovalPup(rot2(0.35) * (q - vec2(-0.435, -0.268)), vec2(0.076, 0.058)), 0.02);
  float paws = min(pawA, pawB);

  // Folded hind leg and paw.
  float haunch = ovalPup(rot2(0.15) * (q - vec2(0.35 + 0.45 * b, -0.19)), vec2(0.21, 0.16));
  float hindPaw = ovalPup(rot2(0.35) * (q - vec2(0.53 + 0.35 * b, -0.28)), vec2(0.10, 0.066));
  float hind = joinPup(haunch, hindPaw, 0.03);

  // Tail: a tapered band curling round the bottom toward the paws.
  float tipT = 0.0;
  float tail = tailPup(q, p_curl, tipT);

  float lower = joinPup(paws, hind, 0.045);
  lower = joinPup(lower, tail, 0.04);
  float d = joinPup(joinPup(body, face, 0.035), lower, 0.04);

  // Fur: warm light from the upper left, deepening toward the belly side.
  vec3 fur = mix(c0, c1, 0.16 + 0.56 * smoothstep(-0.45, 0.50, -q.y + 0.30 * q.x));
  // The crest along the back brightens as the breath fills the chest.
  float crest = fillw(body + 0.08 + 0.5 * b, 0.26) * smoothstep(-0.20, 0.25, q.y - 0.30 * q.x);
  fur = mix(fur, mix(c0, c2, 0.55), 0.62 * crest * (0.35 + 0.65 * p_air));
  float belly = (1.0 - smoothstep(-0.42, 0.05, q.y)) * fillw(body + 0.06, 0.30);
  fur = mix(fur, mix(c1, c0, 0.12), 0.55 * belly);

  // Pale saddle and crown patches, sized by the markings parameter.
  float mk = p_mark;
  float saddle = ovalPup(rot2(0.28) * (q - vec2(0.18 + 0.08 * b, 0.10)), vec2(0.10 + 0.19 * mk, 0.07 + 0.12 * mk));
  fur = mix(fur, pale, 0.95 * fillw(saddle, 0.18) * fillw(body + 0.01, 0.16));
  float crown = ovalPup(rot2(-0.22) * (q - (hb + vec2(0.13, 0.13))), vec2(0.065 + 0.08 * mk, 0.05 + 0.06 * mk));
  fur = mix(fur, pale, 0.88 * fillw(crown, 0.14) * fillw(head + 0.015, 0.12));

  // Soft folds where the head rests on the shoulder and the haunch tucks in.
  fur = mix(fur, mix(c1, c0, 0.18) * 0.80, 0.55 * edgeBand(head, 0.075) * fillw(body + 0.012, 0.14));
  fur = mix(fur, mix(c1, c0, 0.15), 0.40 * edgeBand(haunch, 0.055) * fillw(body + 0.012, 0.12));

  // Ears sit a little back in shade with pale interiors.
  float earMix = fillw(min(earL, earR) + 0.012, 0.08);
  fur = mix(fur, shade, 0.50 * earMix);
  fur = mix(fur, pale, 0.85 * fillw(inner, 0.07) * earMix);

  // Pale muzzle, closed eye and nose.
  fur = mix(fur, pale, 0.92 * fillw(snout + 0.012, 0.12));
  vec2 eye = rot2(0.20) * (q - (hb + vec2(-0.070, -0.050)));
  float lid = abs(eye.y + 0.032 - 5.0 * eye.x * eye.x) - 0.0155;
  lid = max(lid, abs(eye.x) - 0.086);
  fur = mix(fur, dark, fillw(lid, 0.045));
  float nose = ovalPup(rot2(0.35) * (q - vec2(-0.778, 0.066)), vec2(0.064, 0.048));
  fur = mix(fur, dark, fillw(nose, 0.05));

  // Front paws in pale socks with toe seams, tucked under the chest.
  float pawOut = fillw(paws + 0.012, 0.09) * (1.0 - fillw(body + 0.004, 0.08));
  fur = mix(fur, pale, 0.90 * pawOut);
  vec2 td1 = normalize(vec2(-0.26, -0.055));
  vec2 tp1 = q - vec2(-0.635, -0.162);
  vec2 tl1 = vec2(dot(tp1, td1), dot(tp1, vec2(-td1.y, td1.x)));
  float toe1 = max(min(abs(tl1.x - 0.016), abs(tl1.x - 0.044)) - 0.0065, abs(tl1.y) - 0.046);
  vec2 td2 = normalize(vec2(-0.27, -0.10));
  vec2 tp2 = q - vec2(-0.435, -0.268);
  vec2 tl2 = vec2(dot(tp2, td2), dot(tp2, vec2(-td2.y, td2.x)));
  float toe2 = max(min(abs(tl2.x - 0.016), abs(tl2.x - 0.042)) - 0.0065, abs(tl2.y) - 0.042);
  fur = mix(fur, dark, 0.80 * fillw(min(toe1, toe2), 0.03) * pawOut);
  fur = mix(fur, pale, 0.88 * fillw(hindPaw + 0.012, 0.08));

  // Tail in a deeper band with a pale tip, shaded over the flank it crosses.
  fur = mix(fur, mix(c1, c0, 0.15) * 0.85, 0.50 * edgeBand(tail, 0.06) * fillw(body + 0.015, 0.12));
  vec3 tailCol = mix(c1, c0, 0.50);
  tailCol = mix(tailCol, pale, 0.90 * smoothstep(0.60, 0.76, tipT));
  tailCol = mix(tailCol, shade, 0.35 * (1.0 - smoothstep(0.0, 0.055, abs(tipT - 0.48) - 0.04)));
  fur = mix(fur, tailCol, fillw(tail + 0.010, 0.10));

  return vec4(inked(fur, d * 2.3), fillw(d, 0.12));
}`,
});

/** A soft pad of contact shade that hugs one pup and widens as it settles on the exhale. */
export const pupContact = defineShape({
  name: 'pup-contact',
  about: 'A soft oval of shade beneath one sleeping pup, widening as the pup settles on its exhale.',
  params: { air: 0.5, depth: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = rot2(0.05) * (uv - vec2(0.05, 0.00));
  float k = 1.0 + 0.055 * (0.5 - p_air) * p_depth;
  float d = (length(q / vec2(0.78 * k, 0.66 * k)) - 1.0) * 0.66;
  vec3 col = mix(c0, c1, 0.30) * 0.58;
  float a = fillw(d, 0.18);
  if (EDGE > 0.2) a = max(a, 0.38 * halo(max(d, 0.0), 0.28));
  return vec4(inked(col, d * 4.0), a);
}`,
});

/** A pool of warm light (or a halo ring in flat styles) on the floor beneath the whole litter. */
export const pupWarmth = defineShape({
  name: 'pup-warmth',
  about: 'A warm pool of floor light or a pale halo ring under a sleeping litter, breathing with it.',
  params: { air: 0.5, heat: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = rot2(-0.04) * uv;
  float r = length(q / vec2(0.92, 0.80));
  if (EDGE > 0.2) {
    float x = clamp(1.0 - r * 0.94, 0.0, 1.0);
    float a = pow(x, 1.35) * 0.70 * p_heat * (0.82 + 0.18 * p_air);
    vec3 col = mix(c0, c1, x);
    col = mix(col, c2, 0.52 * pow(x, 2.0) * p_heat);
    return vec4(col, a);
  }
  float d = (r - 0.90) * 0.80;
  vec3 col = mix(c0, c1, 0.28 + 0.22 * smoothstep(-0.9, 0.9, q.y)) * 0.86;
  col = mix(col, c2, 0.34 * (1.0 - smoothstep(0.0, 0.85, r)));
  col = mix(col, c1, 0.10 * p_air);
  return vec4(inked(col, d * 2.2), fillw(d, 0.20));
}`,
});
