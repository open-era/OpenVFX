import { defineShape } from '../core/define.ts';

/** A round floor-polish track: spiral pad ribs under a glossy crescent, inside a bright rim. */
export const floorBufferSwirl = defineShape({
  name: 'floor-buffer-swirl',
  about: 'A glossy circular floor-polish track with spiral pad ribs, a bright rim and a hot crescent highlight.',
  params: { radius: 0.9, twist: 0.85, phase: 0, turn: 2.2, shine: 1 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x + 0.00001);
  float hard = step(EDGE, 0.2);
  float soft = 1.0 - hard;
  float edgeD = r - p_radius;
  float bodyA = fillw(edgeD, 0.3);

  float spA = sin(ang * 2.0 + r * (5.0 + 5.0 * p_twist) - p_phase);
  float spB = sin(ang * 4.0 - r * (3.0 + 3.0 * p_twist) + p_phase * 1.4);
  float rib = 0.74 * spA + 0.26 * spB;
  float band = mix(smoothstep(-0.45, 0.45, rib), step(-0.02, rib), hard);
  float radial = clamp(r / max(p_radius, 0.001), 0.0, 1.0);
  float tone = 0.08 + 0.88 * band;
  vec3 deep = mix(c1 * 0.42, c1, 0.3);
  vec3 body = mix(deep, c0, clamp(tone, 0.0, 1.0));
  float crest = smoothstep(0.72, 0.98, spA);
  body = mix(body, mix(c0, c2, 0.7), crest * mix(0.55, 0.68, hard));

  vec2 n = uv / max(r, 0.0001);
  float lobe = max(dot(n, vec2(cos(p_turn), sin(p_turn))), 0.0);
  float crescent = pow(lobe, 3.5) * smoothstep(0.48, 0.62, radial) * (1.0 - smoothstep(0.78, 0.90, radial));
  float lobe2 = max(dot(n, vec2(cos(p_turn + 2.5), sin(p_turn + 2.5))), 0.0);
  float inner = pow(lobe2, 7.0) * smoothstep(0.16, 0.28, radial) * (1.0 - smoothstep(0.42, 0.56, radial));
  float gloss = clamp((crescent * 1.05 + inner * 0.42) * p_shine, 0.0, 1.0);
  float glossM = mix(gloss, smoothstep(0.20, 0.36, gloss), hard);
  body = mix(body, mix(c2, c0, 0.12), glossM * 0.8);

  float rim = stroke(r - (p_radius - 0.042), 0.02 + 0.004 * soft);
  rim *= 0.82 + 0.18 * sin(ang * 2.0 - p_phase);
  body = mix(body, c2, rim * 0.86);

  float hub = 1.0 - smoothstep(0.02, 0.07, r);
  body = mix(body, c2, clamp(hub * (0.45 + 0.25 * p_shine), 0.0, 1.0));

  float bloom = soft * (0.25 + 0.4 * p_shine) * halo(max(edgeD, 0.0), 0.08) * (1.0 - smoothstep(0.84, 0.94, r));
  float bodyAlpha = mix(bodyA * mix(0.62, 0.86, glossM), bodyA, hard);
  float cover = clamp(max(bodyAlpha, bloom), 0.0, 1.0);
  vec3 rgb = mix(mix(c0, c2, 0.55), inked(body, edgeD), clamp(bodyA / max(cover, 0.0001), 0.0, 1.0));
  return vec4(rgb, cover);
}`,
});

/** A tapered crescent gloss with an inner echo arc and a hot bead at its leading tip. */
export const polishSheen = defineShape({
  name: 'polish-sheen',
  about: 'A tapered crescent highlight with an inner echo arc and a hot bead, as gloss sweeps around a buffed circle.',
  params: { radius: 0.74, span: 1.7, turn: 0.5, width: 0.075, echo: 0.56, shine: 1 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x + 0.00001);
  float hard = step(EDGE, 0.2);
  float soft = 1.0 - hard;

  float da = atan(sin(ang - p_turn), cos(ang - p_turn));
  float u = clamp(da / max(p_span, 0.001), -1.0, 1.0);
  float taper = pow(max(0.0, 1.0 - u * u), 0.65);
  float w = p_width * (0.16 + 0.84 * taper);
  float mainArc = max(abs(r - p_radius) - w, (abs(da) - p_span) * 0.75);

  float turn2 = p_turn - 0.72;
  float da2 = atan(sin(ang - turn2), cos(ang - turn2));
  float u2 = clamp(da2 / max(p_span * 0.56, 0.001), -1.0, 1.0);
  float taper2 = pow(max(0.0, 1.0 - u2 * u2), 0.7);
  float w2 = p_width * 0.48 * (0.2 + 0.8 * taper2);
  float echoArc = max(abs(r - p_radius * p_echo) - w2, abs(da2) - p_span * 0.56);

  vec2 beadPos = vec2(cos(p_turn + p_span * 0.68), sin(p_turn + p_span * 0.68)) * (p_radius - 0.015);
  float bead = length(uv - beadPos) - p_width * 0.7;

  float sMain = fillw(mainArc, 0.18);
  float sEcho = fillw(echoArc, 0.12);
  float sBead = fillw(bead, 0.14);
  float solid = max(sMain, max(sEcho, sBead));

  float hot = clamp((1.0 - clamp(abs(r - p_radius) / max(w, 0.001), 0.0, 1.0)) * 0.82 + (1.0 - abs(u)) * 0.35, 0.0, 1.0) * p_shine;
  vec3 mainRgb = mix(c1, c0, smoothstep(0.05, 0.7, hot));
  mainRgb = mix(mainRgb, c2, smoothstep(0.6, 0.98, hot) * 0.72);
  vec3 echoRgb = mix(c1, c0, 0.4 + 0.3 * p_shine);
  vec3 rgb = mix(echoRgb, mainRgb, clamp(max(sMain, sBead) / max(solid, 0.0001), 0.0, 1.0));
  rgb = mix(rgb, c2, clamp(sBead, 0.0, 1.0));

  float glow = soft * p_shine * (0.62 * halo(max(mainArc, 0.0), 0.14) + 0.3 * halo(max(echoArc, 0.0), 0.09) + 0.42 * halo(max(bead, 0.0), 0.1));
  float cover = clamp(max(solid, glow), 0.0, 1.0);
  float inkD = min(mainArc, min(echoArc, bead));
  return vec4(inked(rgb, inkD), cover);
}`,
});
