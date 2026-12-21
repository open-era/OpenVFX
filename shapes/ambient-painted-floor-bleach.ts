import { defineShape } from '../core/define.ts';

const ROUND_BOX = `float pfbRound(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - r;
}
`;

/** A painted tile floor: chequer tiles with diamonds and pips, painted chequer border and piping, worn brush grain. */
export const paintedFloor = defineShape({
  name: 'painted-floor-bleach-floor',
  about: 'A painted tile floor panel with chequer tiles, painted diamonds and a chequer border, worn by brush grain.',
  params: { tiles: 6, border: 0.2, phase: 0, brush: 0.6, erase: 0, mottle: 0.55 },
  glsl: `${ROUND_BOX}vec4 shape(vec2 uv) {
  float dPanel = pfbRound(uv, vec2(0.93), 0.05);
  vec2 p = uv / 0.93;
  vec2 ap = abs(p);
  float edge = 1.0 - max(ap.x, ap.y);

  // Hand-painted grain: broad blotches and dragged brush ridges.
  float grain = fbm(uv * vec2(8.0, 6.5) + p_phase);
  float streak = 0.5 + 0.5 * sin((uv.x * 0.7 + uv.y * 1.3) * 34.0 + p_phase + grain * 3.0);
  float tex = 0.87 + 0.15 * grain + 0.06 * streak * p_brush;

  // Painted border band with a chequer of blocks and an inner piping line.
  float along = ap.x > ap.y ? p.y : p.x;
  float block = step(0.5, fract((along * 0.5 + 0.5) * p_tiles * 1.5 + 0.25));
  vec3 borderPaint = mix(c2, c0, block);
  borderPaint = mix(borderPaint, c1, 0.18);

  // Chequer tiles, each with a painted diamond and a centre pip.
  vec2 g = (p * 0.5 + 0.5) * p_tiles;
  vec2 f = fract(g) * 2.0 - 1.0;
  float parity = mod(floor(g.x) + floor(g.y), 2.0);
  vec3 base = mix(c0, c1, 0.16 + 0.6 * parity);
  float diamond = step(abs(f.x) + abs(f.y), 0.62);
  vec3 motif = parity > 0.5 ? c0 : c2;
  vec3 tilePaint = mix(base, motif, diamond * 0.9);
  float pip = step(length(f), 0.21);
  tilePaint = mix(tilePaint, parity > 0.5 ? c2 : c1, pip * 0.85);
  float seam = step(0.9, max(abs(f.x), abs(f.y)));
  tilePaint = mix(tilePaint, c1 * 0.55, seam * 0.45);

  vec3 col = mix(tilePaint, borderPaint, step(edge, p_border));
  float pipe = step(abs(edge - p_border), 0.02);
  col = mix(col, mix(c2, c0, 0.35), pipe * 0.8);
  col *= tex;
  // Worn patches where the paint has thinned.
  float wear = smoothstep(0.62, 0.86, fbm(uv * 4.6 + 3.1 + p_phase));
  col = mix(col, mix(col, c0, 0.5), wear * 0.5);

  // Dissolve away in ragged flecks from the centre outward at the end.
  float en = fbm(uv * 3.2 + 11.0 - p_phase);
  float en2 = fbm(uv * 9.0 - 3.0 + p_phase);
  float er = mix(-0.05, 1.72, p_erase);
  float dKeep = er - (0.65 * length(uv) + 0.55 * en + 0.25 * en2);
  float d = max(dPanel, dKeep);
  return vec4(inked(col, d), fillw(d, 0.2));
}`,
});

/** The pale chalky bleach film creeping inward from the rim, with a ghost of the old painted pattern. */
export const bleachFilm = defineShape({
  name: 'painted-floor-bleach-film',
  about: 'A mottled pale bleaching wash sweeping inward from the panel rim, with faded ghost lines of the old paint and a bright reaction flush at the front.',
  params: { front: 1.62, edge: 0.15, mottle: 0.55, ghost: 0.5, tiles: 6, border: 0.2, phase: 0, erase: 0 },
  glsl: `${ROUND_BOX}vec4 shape(vec2 uv) {
  float dPanel = pfbRound(uv, vec2(0.93), 0.05);
  float r = length(uv);
  float n1 = fbm(uv * 2.4 + vec2(p_phase, p_phase * 0.6)) - 0.5;
  float n2 = fbm(uv * 6.8 + 4.3 - p_phase) - 0.5;
  float frontR = p_front + p_mottle * (0.26 * n1 + 0.085 * n2);
  // Bleached where outside the front: r > frontR.
  float dMask = frontR - r;

  // Pale chalky wash tinted by the paint, with whiter chalk blooms.
  float chalk = clamp(0.55 + 0.8 * n1 + 0.5 * n2 + 0.3 * (fbm(uv * 11.0 + p_phase) - 0.5), 0.0, 1.0);
  vec3 film = mix(c1, c0, 0.3 + 0.62 * chalk);

  // Faded ghost lines of the old painted pattern showing through.
  vec2 p = uv / 0.93;
  vec2 ap = abs(p);
  float edge = 1.0 - max(ap.x, ap.y);
  vec2 g = (p * 0.5 + 0.5) * p_tiles;
  vec2 f = fract(g) * 2.0 - 1.0;
  float parity = mod(floor(g.x) + floor(g.y), 2.0);
  float diamond = step(abs(f.x) + abs(f.y), 0.62);
  float pip = step(length(f), 0.21);
  float seam = step(0.9, max(abs(f.x), abs(f.y)));
  float motif = max(diamond * 0.7 + pip * 0.55, seam * 0.5);
  float along = ap.x > ap.y ? p.y : p.x;
  float block = step(0.5, fract((along * 0.5 + 0.5) * p_tiles * 1.5 + 0.25));
  float patternAmt = mix(motif, 0.3 + 0.55 * block, step(edge, p_border));
  vec3 ghostCol = mix(c1 * 0.72, c2 * 0.78, 0.4 + 0.4 * parity);
  film = mix(film, ghostCol, clamp(p_ghost * patternAmt * 0.82, 0.0, 0.78));

  // Bright reaction flush just inside the front and powdery specks over the bleached film.
  float swell = smoothstep(p_edge * 1.8, 0.0, r - frontR);
  film = mix(film, c0, 0.55 * swell);
  float specks = step(0.87, hash21(floor(uv * 46.0) + p_phase));
  film = mix(film, c0, 0.35 * specks * p_mottle);

  // Dissolve away in ragged flecks with the floor.
  float en = fbm(uv * 3.2 + 11.0 - p_phase);
  float en2 = fbm(uv * 9.0 - 3.0 + p_phase);
  float er = mix(-0.05, 1.72, p_erase);
  float dKeep = er - (0.65 * r + 0.55 * en + 0.25 * en2);
  float d = max(max(dMask, dPanel), dKeep);
  return vec4(film, fillw(d, 0.22));
}`,
});

/** The bright bubbling line at the advancing bleach front. */
export const bleachFront = defineShape({
  name: 'painted-floor-bleach-front',
  about: 'A ragged bright foaming band at the advancing bleach front, broken into bubbles along its edge.',
  params: { front: 1.62, width: 0.14, mottle: 0.55, phase: 0 },
  glsl: `${ROUND_BOX}vec4 shape(vec2 uv) {
  float dPanel = pfbRound(uv, vec2(0.93), 0.05);
  float r = length(uv);
  float n1 = fbm(uv * 2.4 + vec2(p_phase, p_phase * 0.6)) - 0.5;
  float n2 = fbm(uv * 6.8 + 4.3 - p_phase) - 0.5;
  float frontR = p_front + p_mottle * (0.26 * n1 + 0.085 * n2);
  float bandW = p_width * (0.55 + 0.9 * clamp(0.5 + n1 + n2, 0.0, 1.0));
  float d = abs(r - frontR) - bandW;
  // Break the band into froth and bubbles.
  float bubble = vnoise(uv * 30.0 + p_phase * 2.0);
  float froth = step(0.42, bubble + 0.25 * n2);
  float foam = clamp(0.2 + 1.0 * bubble + 0.5 * n2, 0.0, 1.0);
  vec3 col = mix(c1, c0, foam);
  col = mix(col, c2, 0.35 * smoothstep(0.0, -bandW, d));
  d = max(d, dPanel);
  return vec4(col, fillw(d, 0.16) * froth);
}`,
});
