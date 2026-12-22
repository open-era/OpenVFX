// Bespoke perforated boarding pass cardstock and peeling tear-off stub shape for ui.boarding-pass-stub-tear.
import { defineShape } from '../core/define.ts';

/**
 * Boarding pass cardstock with a vertical row of punched perforation dots, semicircular top/bottom ticket notches,
 * a carrier header stripe, and subtle printed barcode bars. As `p_progress` crawls from 0 to 1, the right-hand stub
 * pivots and peels open away from the perforation line, exposing crisp serrated half-hole edges on both halves.
 * All geometry stays inside uv [-0.90, 0.90] when paired with a padded quad.
 */
export const boardingStub = defineShape({
  name: 'boarding-stub',
  about: 'A perforated boarding pass card whose right-hand stub peels cleanly off along a row of punched dots.',
  params: {
    progress: 0,
    dots: 9,
    gap: 1,
    seamX: 0.16,
    cardW: 0.66,
    cardH: 0.39,
    side: 0,
  },
  glsl: `float sdRoundedBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

float sdHalfCard(vec2 p, float x0, float x1, float h, float seamX, float nDots) {
  vec2 center = vec2(0.5 * (x0 + x1), 0.0);
  vec2 halfSize = vec2(0.5 * (x1 - x0), h);
  float dBox = sdRoundedBox(p - center, halfSize, 0.045);

  // Row of evenly spaced circular punched holes along x = seamX (zero loops via periodic floor/round).
  float span = h * 1.78;
  float stepY = span / max(nDots, 4.0);
  float idx = clamp(floor(p.y / stepY + 0.5), -nDots * 0.5 + 0.5, nDots * 0.5 - 0.5);
  float hy = idx * stepY;
  float holeR = min(stepY * 0.31, 0.036);
  float dHole = length(p - vec2(seamX, hy)) - holeR;

  // Classic semicircular boarding-pass notches at the top and bottom of the perforation seam.
  float dNotchTop = length(p - vec2(seamX, h)) - 0.055;
  float dNotchBot = length(p - vec2(seamX, -h)) - 0.055;
  float dCut = min(dHole, min(dNotchTop, dNotchBot));

  return max(dBox, -dCut);
}

vec3 shadeCard(vec2 p, float h, float seamX, vec3 cBody, vec3 cShade, vec3 cAccent, float isStub) {
  // Carrier header colour stripe across the top edge of both pass and stub.
  float header = smoothstep(h * 0.52, h * 0.58, p.y);
  // Crisp printed boarding lines / barcode bars on the lower cardstock body.
  float barZoneL = step(-0.56, p.x) * step(p.x, seamX - 0.1) * step(-h * 0.65, p.y) * step(p.y, h * 0.18);
  float linesL = step(0.45, sin(p.y * 44.0)) * barZoneL;
  float barZoneR = step(seamX + 0.09, p.x) * step(p.x, 0.56) * step(-h * 0.62, p.y) * step(p.y, h * 0.2);
  float barcodeR = step(0.25, sin(p.x * 78.0 + 1.2)) * barZoneR;

  float printMark = max(linesL * 0.55, barcodeR * 0.65);
  vec3 paper = mix(cBody, cShade, 0.12 * isStub + 0.18 * smoothstep(h, -h, p.y));
  vec3 printed = mix(paper, cShade * 0.72, printMark);
  return mix(printed, cAccent, header * 0.92);
}

vec4 shape(vec2 uv) {
  float nDots = floor(p_dots + 0.5);
  float prog = clamp(p_progress, 0.0, 1.0);
  float gapAmt = clamp(p_gap, 0.25, 2.0);

  // Left main boarding pass stays steady (slight recoil left as stub peels free).
  float recoilX = -0.04 * gapAmt * prog;
  vec2 pLeft = uv - vec2(recoilX, 0.0);
  float dLeft = sdHalfCard(pLeft, -p_cardW, p_seamX, p_cardH, p_seamX, nDots);

  // Right tear-off stub pivots outward around its bottom perforation hinge as the tear crawls downward,
  // then separates cleanly once the last hole splits.
  float peelAng = -0.22 * gapAmt * prog;
  float detachX = 0.13 * gapAmt * smoothstep(0.45, 1.0, prog) + 0.03 * gapAmt * prog;
  float detachY = -0.03 * gapAmt * smoothstep(0.65, 1.0, prog);
  vec2 pivot = vec2(p_seamX, -p_cardH);
  vec2 rel = uv - pivot - vec2(detachX, detachY);
  vec2 pRight = rot2(-peelAng) * rel + pivot;
  float dRight = sdHalfCard(pRight, p_seamX, p_cardW, p_cardH, p_seamX, nDots);

  // When un-torn below the active tear front, softly hide the tiny wedge overlap cleanly via min.
  float showL = step(p_side, 0.5);
  float showR = step(-0.5, p_side);
  float dL = mix(10.0, dLeft, showL);
  float dR = mix(10.0, dRight, showR);
  float d = min(dL, dR);
  float a = fill(d);
  if (EDGE > 0.2) {
    a = max(a, EDGE * 0.22 * halo(max(d, 0.0), 0.05));
  }

  float rightPick = step(dR, dL);
  vec3 colLeft = shadeCard(pLeft, p_cardH, p_seamX, c0, c1, c2, 0.0);
  vec3 colRight = shadeCard(pRight, p_cardH, p_seamX, c0, c1, c2, 1.0);
  vec3 col = mix(colLeft, colRight, rightPick);

  // Bright split-edge fibre highlight right along the freshly torn perforation seam.
  float tearY = mix(p_cardH, -p_cardH, prog);
  float tornZone = smoothstep(tearY - 0.06, tearY + 0.08, uv.y) * step(0.02, prog);
  float nearTearL = stroke(abs(pLeft.x - p_seamX), 0.032) * (1.0 - rightPick);
  float nearTearR = stroke(abs(pRight.x - p_seamX), 0.032) * rightPick;
  col = mix(col, c2, 0.45 * tornZone * max(nearTearL, nearTearR));

  return vec4(inked(col, d), a);
}`,
});
