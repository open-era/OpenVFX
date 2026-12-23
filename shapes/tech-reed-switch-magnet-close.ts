// Shapes for tech.reed-switch-magnet-close: a sealed glass reed-switch capsule with inert gas tint
// (`reedCapsule`) and two thin ferromagnetic reed blades that flex and snap together inside it (`reedBlades`).
import { defineShape } from '../core/define.ts';

export const reedCapsule = defineShape({
  name: 'reed-capsule',
  about:
    'A horizontal sealed glass reed-switch tube with fused end seams, inert gas tint (c0/c1), ' +
    'and a sweeping bench-light specular reflection (c2).',
  params: {
    /** Shifts inert gas tint balance between c0 (0) and c1 (1). */
    gasTint: 0.55,
    /** Glass clarity: 0.2 frosty tinted gas fill, 1.0 crystal-clear glass walls with crisp highlight. */
    clarity: 0.72,
    /** Whole pulse cycles per period U so the specular sheen and gas breath loop seamlessly. */
    cycles: 2,
    /** Brief activation flash boost (0 calm .. 1 bright snap flash). */
    flare: 0,
  },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  // Horizontal rounded glass capsule strictly inside [-0.74, 0.74] x [-0.46, 0.46] of uv.
  float halfLen = 0.46;
  float tubeR = 0.34;
  vec2 p = vec2(abs(uv.x) - halfLen, uv.y);
  float dTube = length(vec2(max(p.x, 0.0), p.y)) - tubeR;

  // Metallic lead wire pins extending out from both fused glass ends.
  float dPinX = max(abs(uv.x) - 0.82, halfLen + tubeR * 0.72 - abs(uv.x));
  float dPinY = abs(uv.y) - max(0.052, PIXEL * 1.05);
  float dPin = max(dPinX, dPinY);

  float d = min(dTube, dPin);
  float inTube = fillw(dTube, 0.14);
  float onPin = fillw(dPin, 0.12) * (1.0 - inTube);

  // Seamless periodic bench-light sweep and gentle inert-gas breath driven strictly by U.
  float cyc = max(1.0, floor(p_cycles + 0.5));
  float wave = 0.5 + 0.5 * cos(U * 6.2831853 * cyc);
  float sweepX = sin(U * 6.2831853 * cyc) * 0.44;
  float glare = exp(-pow(abs((uv.x - sweepX) / 0.28), 2.0));

  float tint = clamp(p_gasTint, 0.0, 1.0);
  float clarity = clamp(p_clarity, 0.2, 1.0);
  float flare = clamp(p_flare, 0.0, 1.2);

  // Fused glass end-seams where wire meets glass.
  float seam = smoothstep(halfLen - 0.02, halfLen + 0.16, abs(uv.x));
  // Curved cylindrical glass wall rim shading (stronger wall refraction when clarity is high).
  float wallRim = smoothstep(tubeR * 0.46, tubeR * 0.96, abs(uv.y));

  // Inert gas interior tint: blends between c0 and c1, brighter in the centre on activation flare.
  vec3 gasCol = mix(c0, c1, tint * 0.88 + wallRim * 0.22);
  float centerBright = (1.0 - smoothstep(0.0, halfLen * 1.05, abs(uv.x))) * (0.2 + 0.24 * wave + 0.55 * flare);
  vec3 interior = mix(gasCol * (0.52 + 0.44 * (1.0 - clarity)), mix(c0, c2, 0.45), clamp(centerBright, 0.0, 1.0));

  // Crisp upper bench-light glass specular streak and lower rim bounce in c2.
  float specTopD = max(abs(uv.y - tubeR * 0.62) - max(0.04, PIXEL * 1.0), abs(uv.x) - halfLen * 0.9);
  float specTop = fillw(specTopD, 0.14) * (0.42 + 0.58 * clarity) * (0.55 + 0.45 * glare);
  float specBotD = max(abs(uv.y + tubeR * 0.7) - max(0.026, PIXEL * 0.9), abs(uv.x) - halfLen * 0.74);
  float specBot = fillw(specBotD, 0.14) * 0.45 * clarity;

  // Outer cylindrical glass wall highlight + fused end collars.
  vec3 tubeCol = mix(interior, mix(c1, c2, 0.5), seam * 0.78);
  tubeCol = mix(tubeCol, mix(c0, c2, 0.68), wallRim * 0.58 * clarity);
  tubeCol = mix(tubeCol, c2, clamp(specTop + specBot, 0.0, 1.0));

  // Metallic lead pin colour (c1 with bright c2 top edge).
  vec3 pinCol = mix(c1, c2, smoothstep(-0.03, 0.045, uv.y) * 0.68);
  vec3 col = mix(tubeCol, pinCol, onPin);

  // Soft glass tube glow on soft themes; crisp opaque cel-shaded tube on flat themes.
  float softGlow = smoothstep(0.18, 0.5, EDGE);
  float wallAlpha = mix(0.86 - 0.36 * clarity, 1.0, max(wallRim, max(seam, max(specTop, onPin))));
  float tubeFill = fill(d) * mix(1.0, wallAlpha, softGlow);
  float a = max(tubeFill, softGlow * (0.34 + 0.24 * flare) * halo(max(dTube, 0.0), 0.1));

  return vec4(inked(col, d), a);
}
`,
});

export const reedBlades = defineShape({
  name: 'reed-blades',
  about:
    'Two thin overlapping magnetic reed blades inside a switch capsule that flex from offset glass roots ' +
    'and snap together at the centre: c0 metal leaves, c1 magnetised edge, and c2 bright contact kiss glint.',
  params: {
    /** 0 = leaves parted open by gap; 1 = flexed inward and snapped closed at the centre contact. */
    closed: 1,
    /** Root offset and open separation of the two reed leaves (0.35..1.4). */
    gap: 0.8,
    /** Whole current-shimmer cycles per period U for seamless loops. */
    cycles: 2,
  },
  thin: '',
  glsl: `float reedSegDist(vec2 p, vec2 a, vec2 b, float r) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0.0, 1.0);
  return length(pa - ba * h) - r;
}

vec4 shape(vec2 uv) {
  float closed = clamp(p_closed, 0.0, 1.0);
  float gapAmt = clamp(p_gap, 0.25, 1.45);
  // Root anchor offset stays visible even when closed, so the blades visibly flex inward to meet.
  float rootY = gapAmt * 0.125;
  float tipY = mix(gapAmt * 0.165, 0.018, closed);
  float cyc = max(1.0, floor(p_cycles + 0.5));
  float hum = 0.5 + 0.5 * cos(U * 6.2831853 * cyc);

  // Two opposing ferromagnetic reed leaves entering from left (+y) and right (-y) toward the centre contact.
  float leafW = max(0.048, PIXEL * 1.05);
  float dLeft = reedSegDist(uv, vec2(-0.68, rootY), vec2(0.13, tipY), leafW);
  float dRight = reedSegDist(uv, vec2(0.68, -rootY), vec2(-0.13, -tipY), leafW);
  float dLeaves = min(dLeft, dRight);

  // Bright rhodium contact bead where the overlapping leaf tips meet at the centre when closed.
  float contactR = mix(0.02, 0.12 + 0.028 * hum, closed * closed);
  float dContact = length(uv * vec2(0.75, 1.0)) - contactR;
  float d = min(dLeaves, dContact);

  // Magnetised current shimmer running from the contact tips outward along the closed leaves.
  float tipFocus = 1.0 - smoothstep(0.0, 0.48, abs(uv.x));
  float flow = 0.5 + 0.5 * cos(abs(uv.x) * 14.0 - U * 6.2831853 * cyc);
  vec3 leafCol = mix(c1, c0, 0.52 + 0.38 * tipFocus);
  leafCol = mix(leafCol, c2, closed * tipFocus * (0.48 + 0.36 * flow));

  float onContact = fillw(dContact, 0.12) * closed;
  vec3 col = mix(leafCol, c2, clamp(onContact * 0.96, 0.0, 1.0));

  float softGlow = smoothstep(0.18, 0.5, EDGE);
  float a = max(fill(d), softGlow * (0.28 + 0.36 * closed) * halo(max(dContact, 0.0), 0.12));

  float inkD = d * 1.4;
  return vec4(inked(col, inkD), a);
}
`,
});
