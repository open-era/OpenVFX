// Custom shapes for ui.pit-board-signals: top-hinged motorsport pit-wall signal flaps that flip from an old painted
// face to a bright newly-revealed signal face, plus the pit-wall hinge rail carrying the row.
import { defineShape } from '../core/define.ts';

const ROUND_BOX_GLSL = `
float pbsRoundBox(vec2 p, vec2 b, float r) {
  vec2 k = abs(p) - b + r;
  return length(max(k, 0.0)) + min(max(k.x, k.y), 0.0) - r;
}`;

export const pitWallRail = defineShape({
  name: 'pit-wall-rail',
  about:
    'A horizontal pit-wall mounting rail with hinge knuckles: c1 machined steel beam, c0 bright top bevel edge, ' +
    'and c2 illuminated hinge pins along the row.',
  params: {
    /** Number of board hinge knuckles along the rail (3..6). */
    count: 4,
    /** Normalized sweep position 0..1 lighting hinge pins left-to-right as boards flip. */
    wave: 0,
    /** 1 for flat themes; 0 for soft themes. */
    solid: 0,
  },
  glsl: `${ROUND_BOX_GLSL}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float asp = max(ASPECT, 1.0);
  vec2 q = vec2(uv.x * asp, uv.y);
  // Generous >= 0.30 quad margin so halos and ink never clip on quad borders.
  float halfW = asp - 0.30;
  float halfH = 0.42;
  float d = pbsRoundBox(q, vec2(halfW, halfH), 0.08);
  float body = fillw(d, 0.35);

  float gradY = smoothstep(-halfH, halfH, q.y);
  vec3 railCol = mix(c1 * 0.62, c1 * 1.08, gradY);
  // Bright bevelled upper lip in c0 (primary).
  float topLip = smoothstep(0.10, 0.36, q.y);
  railCol = mix(railCol, c0 * 1.15, topLip * 0.78);

  // Hinge pin accent blocks spaced cleanly along the rail in c2 (accent).
  float N = max(3.0, floor(p_count + 0.5));
  float nx = clamp((q.x + halfW) / max(2.0 * halfW, 0.1), 0.0, 0.999);
  float cell = fract(nx * N) - 0.5;
  float pinX = abs(cell) * (2.0 * halfW / N);
  float dPin = pbsRoundBox(vec2(pinX, q.y + 0.04), vec2(max(0.12, 1.0 * PIXEL), max(0.18, 1.0 * PIXEL)), 0.03);
  float lit = smoothstep(nx - 0.14, nx, p_wave + 0.06);
  railCol = mix(railCol, c2 * mix(0.75, 1.25, lit), fillw(dPin, 0.25) * 0.94);

  float haloA = (1.0 - S) * EDGE * 0.28 * halo(max(d, 0.0), 0.14);
  float a = max(body, haloA);
  vec3 outRgb = mix(c0, inked(railCol, d), body);
  return vec4(outRgb, clamp(a, 0.0, 1.0));
}`,
});

export const pitFlap = defineShape({
  name: 'pit-flap',
  about:
    'A single top-hinged pit-wall signal board flipping over its upper hinge: c1 dark painted back/recess, ' +
    'c0 bright newly revealed signal frame and chevron/stripe graphics, c2 vivid motorsport accent badge.',
  params: {
    /** Flip angle in radians: 0 unflipped front -> PI/2 edge-on -> PI newly revealed bright face (with rebound past PI). */
    angle: 0,
    /** Graphic motif index 0..3 (0 chevron arrow, 1 checkered band, 2 bold lap bars, 3 target pip). */
    motif: 0,
    /** Brief bright snap flash 0..1 right as the flap clacks into place. */
    flash: 0,
    /** 1 for flat themes; 0 for soft themes. */
    solid: 0,
  },
  glsl: `${ROUND_BOX_GLSL}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float asp = max(ASPECT, 0.45);
  vec2 q = vec2(uv.x * asp, uv.y);

  // Hinge pivot sits near the top of the quad (hingeY = 0.66), leaving >= 0.30 margin on all sides so halos never clip.
  float halfW = asp - 0.28;
  float hingeY = 0.66;
  float fullH = 1.32;

  float cAng = cos(p_angle);
  // Keep a crisp visible edge sliver right at 90 degrees so the board never vanishes mid-flip.
  float foreshorten = max(abs(cAng), max(0.09, 1.1 * PIXEL));
  float visH = fullH * foreshorten;
  float flipped = step(0.0, -cAng); // 0 before 90 deg (old face), 1 after 90 deg (bright new face!)

  // Slight perspective trapezoid flare as the bottom edge swings toward the viewer near 90 deg.
  float vFromHinge = clamp((hingeY - q.y) / max(visH, 0.05), 0.0, 1.0);
  float persp = 1.0 + 0.14 * sin(clamp(p_angle, 0.0, 3.14159)) * vFromHinge;
  vec2 localP = vec2(q.x / persp, q.y - (hingeY - visH * 0.5));
  float d = pbsRoundBox(localP, vec2(halfW, visH * 0.5), min(0.08, visH * 0.25));
  float body = fillw(d, 0.32);

  // Board-local normalized coords: lx in -1..1, ly in -1..1 (bottom to top of board).
  float lx = localP.x / max(halfW, 0.05);
  float ly = localP.y / max(visH * 0.5, 0.04);

  // Lighting dim as the flap turns edge-on, popping bright when flat.
  float tiltLight = 0.48 + 0.52 * abs(cAng);

  // ---- OLD FACE (unflipped, muted painted pit board ready to turn): deep c1 panel with subtle c0 frame & faint lines.
  float borderOld = 1.0 - fillw(d + max(0.075, 0.9 * PIXEL), 0.26);
  vec3 oldCol = c1 * mix(0.62, 0.92, 0.5 + 0.5 * ly);
  float oldLine = step(abs(ly), 0.14) * step(abs(lx), 0.62);
  oldCol = mix(oldCol, mix(c1, c0, 0.35), oldLine * 0.45);
  oldCol = mix(oldCol, c0 * 0.78, borderOld * 0.85);

  // ---- NEW FACE (flipped! Vibrant motorsport signal board with bold c0 frame, c1 dark center & c2 vivid signal badge).
  float borderNew = 1.0 - fillw(d + max(0.09, 0.95 * PIXEL), 0.26);
  vec3 newCol = mix(c1 * 0.52, c1 * 0.78, 0.5 + 0.5 * ly);
  // Crisp racing top header band in c2 (accent).
  float headerA = step(0.46, ly) * step(abs(lx), 0.84);
  newCol = mix(newCol, c2 * 1.12, headerA * 0.96);

  // Bold distinctive pit-board graphic motif based on p_motif (0..3) so every board in the row looks hand-signalled!
  float m = floor(mod(p_motif + 0.5, 4.0));
  float glyph = 0.0;
  if (m < 0.5) {
    // Bold racing chevron pointing right.
    float chev = abs(lx - 0.15 + abs(ly + 0.08) * 0.72) - 0.22;
    glyph = step(chev, 0.0) * step(abs(ly + 0.08), 0.44);
  } else if (m < 1.5) {
    // Motorsport checkered signal bar across the middle.
    float chk = step(0.0, sin(lx * 6.283) * sin((ly + 0.08) * 9.42));
    glyph = chk * step(abs(ly + 0.08), 0.38) * step(abs(lx), 0.72);
  } else if (m < 2.5) {
    // Twin bold lap-time horizontal bars.
    float b1 = step(abs(ly - 0.08), 0.13) * step(abs(lx), 0.68);
    float b2 = step(abs(ly + 0.28), 0.13) * step(abs(lx + 0.12), 0.52);
    glyph = max(b1, b2);
  } else {
    // Bold pit-in diamond / position signal emblem.
    float diam = (abs(lx) + abs(ly + 0.08)) - 0.52;
    glyph = step(diam, 0.0);
  }
  vec3 glyphCol = m < 1.5 ? c0 * 1.22 : c2 * 1.18;
  newCol = mix(newCol, glyphCol, glyph * 0.96);

  // Bottom racing stripe accent bar in c0/c2.
  float footA = step(ly, -0.68) * step(abs(lx), 0.82);
  newCol = mix(newCol, c0 * 1.12, footA * 0.92);

  // Crisp outer rim frame in c0 (primary).
  newCol = mix(newCol, c0 * 1.18, borderNew * 0.95);

  vec3 faceCol = mix(oldCol, newCol, flipped) * tiltLight;

  // Bright specular glint across the edge right at 90 deg mid-flip + brief snap flash on lock-in!
  float edgeFlash = pow(abs(1.0 - abs(cAng)), 4.0) * 0.75;
  float flashAmt = clamp(edgeFlash + p_flash * 0.45, 0.0, 1.0);
  faceCol = mix(faceCol, mix(c0, c2, 0.45) * 1.38, flashAmt * 0.68);

  // Subtle top hinge shadow line.
  faceCol *= mix(0.68, 1.0, smoothstep(0.0, 0.16, vFromHinge));

  float haloA = (1.0 - S) * EDGE * (0.24 + 0.28 * flipped + 0.32 * p_flash) * halo(max(d, 0.0), 0.14);
  float a = max(body, haloA);
  vec3 outRgb = mix(mix(c0, c2, flipped * 0.45), inked(faceCol, d), body);
  return vec4(outRgb, clamp(a, 0.0, 1.0));
}`,
});
