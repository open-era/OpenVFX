import { defineShape } from '../core/define.ts';

/** A soap bubble film with an iridescent rim, curved window highlights and its pop burst. */
export const soapBubble = defineShape({
  name: 'circling-suds-bubble',
  about: 'A soap bubble film with a curved window highlight; its pop expands into a bright ring and droplets.',
  params: { radius: 0.37, pop: -1, burst: 1, shine: 1, phase: 0, film: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float R = max(p_radius, 0.02);
  float F = clamp(p_film, 0.0, 1.0);
  float Rf = R * F;
  float r = length(uv);
  float d = r - max(Rf, 0.001);
  // Film-space coordinates keep the swirl and highlights registered as the film shrinks.
  vec2 q = uv * (R / max(Rf, 0.001));
  float rq = length(q);
  float ang = atan(q.y, q.x);
  float edge = smoothstep(0.2 * R, R, rq);
  float swirl = 0.5 + 0.5 * sin(ang * 2.0 + p_phase + rq / R * 2.6);
  vec3 film = mix(c1, c0, 0.08 + 0.34 * edge);
  film = mix(film, c2, 0.2 * swirl * edge);
  // A bright rim ring just inside the outline gives the sphere its wall thickness.
  float band = fillw(abs(rq - 0.84 * R) - 0.09 * R, 0.3);
  film = mix(film, c0, band * 0.95);
  // Curved window highlight upper left and a small glint opposite it.
  vec2 hq = (q - vec2(-0.36, 0.36) * R) / R;
  float arc = fillw(abs(length(hq) - 0.27 * p_shine) - 0.085 * p_shine, 0.2) * smoothstep(0.0, 0.5, hq.y - 0.6 * hq.x);
  vec2 sq = (q - vec2(0.33, -0.34) * R) / R;
  float glint = max(arc, fillw(length(sq) - 0.105 * p_shine, 0.14));
  film = mix(film, c2, glint);
  float vis = step(0.03, Rf);
  vec4 col = vec4(inked(film, d), fill(d) * vis);
  if (p_pop >= 0.0) {
    float age = clamp(p_pop, 0.0, 0.97);
    float flight = 1.0 - pow(1.0 - age, 3.0);
    float reach = R * (0.78 + 0.42 * p_burst * flight);
    float wid = R * 0.17 * pow(1.0 - age, 1.4) + 0.008;
    float ringA = stroke(r - reach, wid);
    float flashR = R * 0.8 * max(0.0, 1.0 - age * 3.0);
    float flash = fill(r - flashR) * step(0.01, flashR);
    float dots = 0.0;
    for (int k = 0; k < 6; k++) {
      float fk = float(k);
      float a = (fk + 0.5 + 0.32 * sin(p_phase + fk * 1.7)) * 1.0471976;
      float rr = reach * (0.7 + 0.42 * hash21(vec2(fk + 3.0, 7.0)));
      vec2 c = vec2(cos(a), sin(a)) * rr;
      float dotR = R * 0.14 * pow(1.0 - age, 0.75);
      dots = max(dots, fillw(length(uv - c) - dotR, 0.14));
    }
    float ba = max(max(ringA, dots), flash);
    vec3 hot = mix(c0, c2, 0.6);
    col = vec4(mix(col.rgb, hot, step(0.001, ba)), max(col.a, ba));
  }
  return col;
}`,
});

/** The shallow soapy pool on the floor under the circling ring. */
export const soapPool = defineShape({
  name: 'circling-suds-pool',
  about: 'A soapy film spread on the floor with an iridescent sheen, a foamy rim and scattered bubble freckles.',
  params: { radius: 0.84, hole: 0.5, rim: 0.16, swirl: 0.85, phase: 0, freckles: 0.8 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float R = max(p_radius, 0.05);
  float wob = 1.0 + 0.06 * sin(ang * 3.0 + p_phase) + 0.035 * sin(ang * 5.0 - 2.0 * p_phase);
  float outer = r - R * wob;
  float inner = R * p_hole * (1.0 + 0.12 * sin(ang * 2.0 - p_phase)) - r;
  float edge = max(outer, inner);
  float body = fill(edge);
  float rr = r / R;
  float swirl = 0.5 + 0.5 * sin(ang * 2.0 + rr * 4.0 + p_phase);
  vec3 film = mix(c1, c0, 0.1 + 0.4 * smoothstep(0.35, 1.0, rr));
  film = mix(film, c2, 0.28 * swirl * p_swirl);
  float band = fillw(abs(outer + p_rim * 0.5) - p_rim * 0.5, 0.3);
  film = mix(film, c0, band * 0.9);
  float dots = 0.0;
  for (int k = 0; k < 7; k++) {
    float fk = float(k);
    float ha = hash21(vec2(fk + 1.0, 5.0));
    float hb = hash21(vec2(fk + 4.0, 11.0));
    float a = ha * 6.2831853 + 0.4 * sin(p_phase + hb * 4.0);
    float fr = R * (0.58 + 0.34 * hb);
    vec2 c = vec2(cos(a), sin(a)) * fr;
    float dr = length(uv - c) - R * (0.05 + 0.04 * hb) * p_freckles;
    dots = max(dots, fillw(dr, 0.16));
  }
  film = mix(film, c2, dots);
  return vec4(inked(film, edge), body);
}`,
});
