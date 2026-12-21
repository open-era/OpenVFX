import { defineShape } from '../core/define.ts';

/** A stout winter worker leaning into a rope harness, stamping forward with heavy boots, mittens, cap and scarf. */
export const hauler = defineShape({
  name: 'cheese-sledge-hauler',
  about: 'A bundled winter worker leaning into a tow harness, striding forward with swinging boots, cap, scarf and mittens.',
  params: { phase: 0, stride: 0.24, lift: 0.14 },
  glsl: `float hSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}
float hCap(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}
vec4 shape(vec2 uv) {
  // Padded 1.12x inside the quad so straps, nose and boots never touch its edge.
  vec2 p = vec2(uv.x * 0.58, uv.y) * 1.12;
  float ph = p_phase;
  float sw = sin(ph);
  float cw = cos(ph);
  float bob = -0.05 * sw * sw;
  float surge = 0.02 * sin(ph * 2.0 + 0.5);
  float gy = -0.93;
  vec2 hip = vec2(-0.05 + surge, -0.33 + bob);

  // Far leg and boot, in deeper shade.
  vec2 fF = vec2(hip.x + 0.01 - sw * p_stride, gy + p_lift * max(-cw, 0.0));
  vec2 aF = fF + vec2(-0.02, 0.085);
  vec2 kF = mix(hip, aF, 0.52) + vec2(0.12, 0.015);
  float farLeg = min(hCap(p, hip + vec2(-0.02, 0.0), kF, 0.105, 0.092), hCap(p, kF, aF, 0.088, 0.07));
  float farBoot = min(hCap(p, aF + vec2(-0.04, 0.0), aF + vec2(0.1, 0.052), 0.07, 0.062),
                      hCap(p, aF + vec2(0.1, 0.052), aF + vec2(0.18, 0.02), 0.062, 0.05));
  vec3 paint = c1 * 0.5;
  float d = min(farLeg, farBoot);
  paint = mix(paint, c1 * 0.42, fillw(farBoot, 0.2));
  paint = mix(paint, c1 * 0.62, fillw(farLeg, 0.24));

  // Near leg and boot.
  vec2 fN = vec2(hip.x + 0.06 + sw * p_stride, gy + p_lift * max(cw, 0.0));
  vec2 aN = fN + vec2(-0.015, 0.088);
  vec2 kN = mix(hip, aN, 0.52) + vec2(0.135, 0.02);
  float nearLeg = min(hCap(p, hip + vec2(0.03, 0.0), kN, 0.108, 0.095), hCap(p, kN, aN, 0.09, 0.072));
  float nearBoot = min(hCap(p, aN + vec2(-0.04, 0.0), aN + vec2(0.105, 0.055), 0.072, 0.064),
                       hCap(p, aN + vec2(0.105, 0.055), aN + vec2(0.185, 0.02), 0.064, 0.052));
  vec3 trouser = mix(c1, c0, 0.22);
  paint = mix(paint, inked(trouser, nearLeg), fillw(nearLeg, 0.26));
  paint = mix(paint, c1 * 0.9, fillw(abs(hSeg(p, kN, aN) - 0.032) - 0.011, 0.06) * fillw(nearLeg, 0.26));
  paint = mix(paint, c1 * 0.44, fillw(nearBoot, 0.2));
  paint = mix(paint, c2 * 0.86, fillw(max(nearBoot, abs(p.y - (aN.y + 0.078)) - 0.016), 0.09));
  d = min(d, min(farLeg, farBoot));
  d = min(d, min(nearLeg, nearBoot));

  // Far arm tucked behind the coat.
  vec2 sh = hip + vec2(0.26, 0.62);
  float farArm = min(hCap(p, hip + vec2(0.18, 0.55), hip + vec2(0.0, 0.28), 0.095, 0.08),
                     hCap(p, hip + vec2(0.0, 0.28), hip + vec2(0.1, 0.06), 0.08, 0.07));
  paint = mix(paint, c0 * 0.6, fillw(farArm, 0.22));
  d = min(d, farArm);

  // Heavy winter coat: rounded torso leaning into the pull, belly, and a flared tail behind.
  float coat = hCap(p, hip + vec2(0.02, 0.05), sh, 0.23, 0.25);
  coat = min(coat, length(p - (hip + vec2(0.12, 0.22))) - 0.225);
  coat = min(coat, hCap(p, hip + vec2(-0.05, 0.02), hip + vec2(-0.18, -0.17), 0.19, 0.235));
  float rise = smoothstep(-0.24, 0.26, p.y - hip.y + (0.06 - p.x) * 0.35);
  float weave = vnoise(vec2(p.x * 8.0 + p.y * 3.0, p.y * 4.0 + 2.0));
  vec3 coatBase = mix(c1 * 0.74, c0, 0.3 + 0.7 * rise);
  coatBase = mix(coatBase, c1, 0.26 * smoothstep(0.58, 0.86, weave));
  paint = mix(paint, inked(coatBase, coat), fillw(coat, 0.27));
  d = min(d, coat);

  // Harness belt and shoulder strap in the accent role.
  float belt = hCap(p, hip + vec2(-0.08, 0.1), hip + vec2(0.3, 0.085), 0.05, 0.05);
  float strap = hCap(p, sh + vec2(-0.03, -0.02), hip + vec2(0.26, 0.09), 0.045, 0.05);
  float harness = min(belt, strap);
  paint = mix(paint, mix(c2 * 0.82, c2, fillw(harness, 0.1)), fillw(harness, 0.14) * fillw(coat, 0.27));
  paint = mix(paint, c2, fillw(belt, 0.08));
  paint = mix(paint, c2, fillw(strap, 0.08));
  paint = mix(paint, c2 * 0.72, fillw(abs(p.y - (hip.y + 0.088)) - 0.014, 0.05) * fillw(harness, 0.12));
  d = min(d, harness);

  // Head, nose, beard, eye.
  vec2 hc = sh + vec2(0.13, 0.22);
  float head = length(p - hc) - 0.17;
  float nose = length(p - (hc + vec2(0.148, -0.015))) - 0.05;
  float beard = max(length(p - (hc + vec2(0.015, -0.075))) - 0.155, (hc.y - 0.015) - p.y);
  float eye = length(p - (hc + vec2(0.085, 0.022))) - 0.024;
  paint = mix(paint, inked(mix(c0 * 0.88, c0, 0.45 + 0.55 * smoothstep(-0.1, 0.12, p.y - hc.y)), head), fillw(head, 0.25));
  paint = mix(paint, c1, fillw(beard, 0.16));
  paint = mix(paint, c1 * 0.82, fillw(max(beard, length(p - (hc + vec2(0.07, -0.07))) - 0.1), 0.1) * 0.5);
  paint = mix(paint, c0, fillw(nose, 0.08));
  paint = mix(paint, c1 * 0.45, fillw(eye, 0.045));
  d = min(d, head);
  d = min(d, beard);
  d = min(d, nose);

  // Knitted cap with folded brim and pom, and a fluttering scarf.
  float beanie = max(length(p - (hc + vec2(-0.01, 0.075))) - 0.176, (hc.y + 0.03) - p.y);
  float brim = hCap(p, hc + vec2(-0.176, 0.035), hc + vec2(0.156, 0.035), 0.042, 0.042);
  float pom = length(p - (hc + vec2(-0.02, 0.255))) - 0.06;
  paint = mix(paint, c2, fillw(beanie, 0.22));
  paint = mix(paint, c2 * 0.72, fillw(brim, 0.11));
  paint = mix(paint, mix(c2 * 0.85, c0, 0.35), fillw(pom, 0.1));
  d = min(d, beanie);
  d = min(d, brim);
  d = min(d, pom);

  float wave = 0.035 * sin(ph * 2.0 + 0.8);
  float scarf = min(hCap(p, sh + vec2(0.0, 0.085), sh + vec2(0.215, 0.02), 0.095, 0.082),
                    hCap(p, sh + vec2(-0.02, 0.07), sh + vec2(-0.21, 0.01 + wave), 0.075, 0.045));
  paint = mix(paint, inked(c2, scarf * 1.3), fillw(scarf, 0.16));
  paint = mix(paint, c0, fillw(abs(p.x - (sh.x + 0.09)) - 0.012, 0.04) * fillw(scarf, 0.14));
  d = min(d, scarf);

  // Near arm pulling the harness, with a mitten.
  float nearArm = min(hCap(p, sh + vec2(-0.04, -0.07), hip + vec2(0.36, 0.28), 0.098, 0.086),
                      hCap(p, hip + vec2(0.36, 0.28), hip + vec2(0.31, 0.08), 0.086, 0.076));
  float mitten = length(p - (hip + vec2(0.32, 0.06))) - 0.088;
  paint = mix(paint, inked(mix(c1, c0, 0.35 + 0.5 * smoothstep(-0.1, 0.3, p.y - hip.y)), nearArm), fillw(nearArm, 0.2));
  paint = mix(paint, c2, fillw(mitten, 0.12));
  d = min(d, nearArm);
  d = min(d, mitten);

  return vec4(inked(paint, d * 1.4), fillw(d, 0.26));
}`,
});

/** A low wooden runner sledge seen side-on, bow curled up to the right, with deck plank, stakes and tow ring. */
export const sledge = defineShape({
  name: 'cheese-sledge',
  about: 'A low wooden sled with a curled front runner, slatted deck, three stakes and an iron tow ring at the bow.',
  params: {},
  glsl: `float sCap(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}
vec4 shape(vec2 uv) {
  // Padded 1.12x inside the quad so runner, bow and tow ring clear its edge.
  vec2 p = vec2(uv.x * 2.0, uv.y) * 1.12;
  float ry = -0.895;

  // Curved runner blade: flat on the snow then curling up to the bow on the right.
  float run = sCap(p, vec2(-1.78, ry), vec2(0.42, ry), 0.056, 0.056);
  run = min(run, sCap(p, vec2(0.42, ry), vec2(0.95, ry - 0.025), 0.056, 0.055));
  run = min(run, sCap(p, vec2(0.95, ry - 0.025), vec2(1.3, ry + 0.075), 0.055, 0.05));
  run = min(run, sCap(p, vec2(1.3, ry + 0.075), vec2(1.58, ry + 0.25), 0.05, 0.047));
  run = min(run, sCap(p, vec2(1.58, ry + 0.25), vec2(1.76, ry + 0.52), 0.047, 0.044));
  run = min(run, sCap(p, vec2(1.76, ry + 0.52), vec2(1.79, ry + 0.8), 0.044, 0.042));
  vec3 paint = mix(c0 * 0.7, c0, fillw(run, 0.18));
  paint = mix(paint, c1, fillw(max(run, abs(p.y - (ry + 0.052)) - 0.014), 0.06) * 0.8);
  float d = run;

  // Upright stakes from runner to deck.
  float post = min(sCap(p, vec2(-1.5, ry + 0.02), vec2(-1.5, -0.28), 0.05, 0.055),
               min(sCap(p, vec2(-0.55, ry + 0.02), vec2(-0.55, -0.28), 0.05, 0.055),
                   sCap(p, vec2(0.78, ry + 0.02), vec2(0.78, -0.28), 0.05, 0.055)));
  paint = mix(paint, mix(c2 * 0.72, c2, 0.5), fillw(post, 0.12));
  paint = mix(paint, c0 * 0.9, fillw(max(post, abs(p.y + 0.33) - 0.028), 0.06));
  paint = mix(paint, c0 * 0.9, fillw(max(post, abs(p.y + 0.82) - 0.028), 0.06));
  d = min(d, post);

  // Deck plank with seams and worn grain.
  float deck = sCap(p, vec2(-1.7, -0.27), vec2(1.32, -0.27), 0.062, 0.062);
  deck = min(deck, sCap(p, vec2(1.32, -0.27), vec2(1.52, -0.185), 0.062, 0.052));
  float grain = vnoise(vec2(p.x * 4.5, p.y * 27.0 + p.x * 1.8));
  vec3 wood = mix(c1 * 0.62, c1, 0.45 + 0.55 * grain);
  wood = mix(wood, c0, 0.4 * smoothstep(0.58, 0.9, vnoise(vec2(p.x * 11.0, p.y * 8.0 + 4.0))));
  paint = mix(paint, inked(wood, deck), fillw(deck, 0.2));
  float seam = abs(fract((p.x + 1.66) / 0.36 + 0.5) - 0.5) * 0.36 - 0.011;
  paint = mix(paint, c0 * 0.8, fillw(max(deck, seam), 0.05) * 0.85);
  d = min(d, deck);

  // Iron tow ring bolted at the bow.
  float ring = abs(length(p - vec2(1.78, -0.14)) - 0.078) - 0.03;
  float bolt = length(p - vec2(1.68, -0.2)) - 0.036;
  paint = mix(paint, inked(c2, ring), fillw(ring, 0.07));
  paint = mix(paint, c2, fillw(bolt, 0.06));
  d = min(d, min(ring, bolt));

  return vec4(inked(paint, d * 1.2), fillw(d, 0.24));
}`,
});

/** A big waxed cheese wheel seen face-on, with a rind band, drilled eyes and one wedge cut away. */
export const cheeseWheel = defineShape({
  name: 'cheese-wheel',
  about: 'A round waxed cheese wheel with a rind ring, scattered drilled holes and one triangular wedge cut out.',
  params: { variant: 0, cut: 0.62 },
  glsl: `vec4 shape(vec2 uv) {
  // Padded 1.1x inside the quad so rind, ink and wedge cut clear its edge.
  vec2 p = uv * 1.1;
  float r = length(p);
  float ang = atan(p.y, p.x);
  float wob = 0.94 + 0.01 * sin(ang * 9.0 + p_variant * 2.1);
  float disc = r - wob;

  // A wedge cut out of the upper-left of the wheel.
  float halfW = 0.24;
  float dA = abs(mod(ang - p_cut + 3.14159265, 6.2831853) - 3.14159265);
  float cut = (halfW - dA) * r;
  float d = max(disc, cut);

  // Paste face with soft mottling.
  float mott = vnoise(p * 5.0 + p_variant * 3.7);
  vec3 paint = mix(c0 * 0.82, c0, 0.5 + 0.5 * mott);

  // Thick pale rind band around the wheel.
  float inner = 0.7 + 0.015 * sin(ang * 8.0 + p_variant * 1.7);
  float rindD = max(r - wob, inner - r);
  float wax = 0.35 + 0.65 * smoothstep(-0.75, 0.75, p.y * 0.62 - p.x * 0.4);
  vec3 rind = mix(c1 * 0.78, c1, wax);
  paint = mix(paint, rind, fillw(rindD, 0.18));
  paint = mix(paint, c2 * 0.85, fillw(abs(r - inner) - 0.015, 0.05) * 0.75);
  paint = mix(paint, c2 * 0.7, fillw(abs(r - wob + 0.02) - 0.012, 0.05) * 0.6);

  // Cut-face shading along the open wedge.
  float faceD = abs(dA - (halfW + 0.03)) * r - 0.02 * max(0.2, r);
  paint = mix(paint, c2 * 0.8, fillw(faceD, 0.06) * 0.85);

  // Scattered small eyes.
  float hd = length(p - vec2(0.3, 0.26 + 0.03 * p_variant)) - 0.115;
  hd = min(hd, length(p - vec2(0.44, -0.1 + 0.04 * p_variant)) - 0.09);
  hd = min(hd, length(p - vec2(-0.06, -0.38 - 0.03 * p_variant)) - 0.12);
  hd = min(hd, length(p - vec2(-0.4, -0.2 + 0.03 * p_variant)) - 0.08);
  hd = min(hd, length(p - vec2(0.12, -0.08)) - 0.07);
  hd = min(hd, length(p - vec2(0.36, 0.06 - 0.02 * p_variant)) - 0.06);
  paint = mix(paint, c2, fillw(hd, 0.13));
  paint = mix(paint, c2 * 0.62, fillw(hd + 0.03, 0.06));

  return vec4(inked(paint, d * 1.1), fillw(d, 0.2));
}`,
});
