// An open armoured hand seen from the front: a palm with a cuff and a fan of fingers, each finger three jointed steel
// plates that hinge open one after another, with a band of light that slides along each finger and flares at its seams.
import { defineShape } from '../core/define.ts';

export const gauntlet = defineShape({
  name: 'gauntlet',
  about:
    'A steel gauntlet: bevelled plate faces from c1 at the edges to c0 in the middle with a ridge and the light along the seams in c2. Lengths are in units from the palm centre ' +
    '(the quad is square). open 0 is a closed fist and 1 a flat open hand; light moves the glint along the fingers from 0 (at the palm) to 1 (past the tips).',
  params: {
    scale: 1, open: 1, light: 0, count: 5, fan: 2.2, palm: 0.55, plate: 0.45, seam: 0.02, curl: 1.9, stag: 0.5, shine: 1, glow: 0, mark: 1,
  },
  // The hand is drawn at p_scale, so a flat theme thins it by scale and a quad's edge never cuts through the palm.
  thin: 'scale',
  glsl: `
// Rounded box distance, half sizes h, corner radius r.
float rbox(vec2 p, vec2 h, float r) {
  vec2 e = abs(p) - (h - r);
  return length(max(e, 0.0)) + min(max(e.x, e.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  float sc = max(p_scale, 0.02);
  vec2 q = uv * SIZE / sc;
  float k = sc / SIZE.x;
  // One screen pixel in units: seams and edges never go thinner than that.
  float px = max(PIXEL * SIZE.y / sc, 0.7071 * length(fwidth(q)));
  float hard = step(EDGE, 0.2);
  float P = p_palm;
  float L = p_plate;
  float sw = max(p_seam, 1.5 * px);
  float best = 1e3;
  vec3 col = c0;
  // The palm: a disc with a ring set in it that lights up once the hand lies flat.
  float dp = length(q) - P;
  float ringD = abs(length(q) - 0.55 * P) - max(0.03, 1.5 * px);
  vec3 palm = mix(mix(c1, c0, 0.45 + 0.5 * smoothstep(P, 0.0, length(q))), c2, step(ringD, 0.0) * (0.55 + 0.45 * p_glow) * p_mark);
  palm = mix(palm, c2, (1.0 - smoothstep(0.0, 0.5 * P, length(q))) * 0.35);
  best = dp; col = palm;
  // The cuff below it.
  float dc = rbox(q - vec2(0.0, -P * 1.18), vec2(P * 0.78, P * 0.34), 0.05);
  float ridge = 1.0 - abs(q.x) / (P * 0.78);
  vec3 cuff = mix(c1, c0, 0.3 + 0.6 * ridge);
  cuff = mix(cuff, c2, step(abs(q.x), P * 0.14) * 0.5);
  float seamC = 1.0 - smoothstep(0.0, sw, abs(q.y + P * 1.18));
  cuff = mix(cuff, mix(INK, c2, p_glow * 0.8), seamC * 0.7);
  if (dc < best) { best = dc; col = cuff; }
  // The fingers. Each hinges on the palm's edge, one plate after another, and curls like a fan folded shut.
  float span = max(p_count - 1.0, 1.0);
  float width = clamp(P * p_fan / span * 1.25, 0.15, 0.34);
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    float on = step(fi + 0.5, p_count);
    float frac = p_count > 1.5 ? fi / span : 0.5;
    float a = 1.5707963 + (0.5 - frac) * p_fan;
    float t = clamp((p_open - p_stag * 0.85 * frac) / (1.0 - p_stag * 0.85), 0.0, 1.0);
    float pr = 1.0 - pow(1.0 - t, 3.0);
    float bend = (1.0 - pr) * p_curl;
    // A knuckle plate snaps open with a little overshoot.
    float flick = 0.12 * sin(3.14159 * t) * t;
    vec2 pos = 0.85 * P * vec2(cos(a), sin(a));
    float ang = a - flick;
    // Where the light is on this finger: it reaches the next finger a little later.
    float ell = mix(-0.35, 1.35, p_light) - 0.45 * frac;
    for (int j = 0; j < 3; j++) {
      ang += bend;
      vec2 dir = vec2(cos(ang), sin(ang));
      vec2 ctr = pos + dir * (0.5 * L);
      vec2 r = q - ctr;
      vec2 l = vec2(dot(r, dir), dot(r, vec2(-dir.y, dir.x)));
      float wj = width * (1.0 - 0.14 * float(j));
      float d = rbox(l, vec2(0.5 * L, 0.5 * wj), 0.035) + (1.0 - on) * 10.0;
      float across = l.y / (0.5 * wj);
      float along = (float(j) + l.x / L + 0.5) / 3.0;
      float bevel = 1.0 - across * across;
      vec3 plate = mix(c1, c0, 0.2 + 0.75 * bevel);
      plate = mix(plate, c2, step(abs(across), 0.2) * 0.45);
      // The band of light across the plate, and brighter on the seams (the plate ends).
      float band = exp(-pow(abs((along - ell) / 0.13), 2.0));
      band = mix(band, step(0.45, band), hard);
      float edgeD = 0.5 * L - abs(l.x);
      float seamAt = (float(j) + 0.5 + 0.5 * sign(l.x)) / 3.0;
      float seamLit = exp(-pow(abs((seamAt - ell) / 0.17), 2.0));
      seamLit = mix(seamLit, step(0.4, seamLit), hard);
      float line = 1.0 - smoothstep(0.0, sw, edgeD);
      plate = mix(plate, c2, clamp(band * 0.55 * p_shine, 0.0, 1.0));
      plate = mix(plate, mix(INK, c2, clamp(seamLit * p_shine, 0.0, 1.0)), line * (0.45 + 0.55 * seamLit * p_shine));
      if (d < best) { best = d; col = plate; }
      pos += dir * L;
    }
  }
  float d = best * k;
  return vec4(inked(col, d), fillw(d, 0.15));
}`,
});
