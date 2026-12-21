import { defineShape } from '../core/define.ts';

export const charmPlate = defineShape({
  name: 'charm-counter-plate',
  about: 'A chamfered HUD charm plaque with a beveled rim, recessed display face, corner rivets, a small crest and a soft edge glow.',
  params: { pulse: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 a = abs(uv);
  float hw = 0.83;
  float hh = 0.67;
  float cut = 0.22;
  float rectD = max(a.x - hw, a.y - hh);
  float clipD = (a.x + a.y - (hw + hh - cut)) * 0.70710678;
  float d = max(rectD, clipD);
  float body = fill(d);

  float iw = hw - 0.115;
  float ih = hh - 0.11;
  float iRect = max(a.x - iw, a.y - ih);
  float iClip = (a.x + a.y - (iw + ih - cut * 0.78)) * 0.70710678;
  float di = max(iRect, iClip);
  float face = fillw(di, 0.58);
  float rim = body * (1.0 - face);

  // Diagonal bevel light on the rim and a recessed top-to-bottom gradient across the face.
  vec3 rimCol = mix(c1, c2, clamp(0.34 + 0.30 * smoothstep(-hh, hh, uv.y) + 0.24 * smoothstep(-hw, hw, uv.x), 0.0, 1.0));
  rimCol = mix(rimCol, c1, 0.20 * p_pulse);
  vec3 faceCol = mix(c0, c1, clamp(0.16 + 0.36 * smoothstep(-ih, ih, uv.y) + 0.12 * smoothstep(-iw, iw, uv.x), 0.0, 1.0));
  faceCol = mix(faceCol, c1, 0.14 * p_pulse);

  // Bright keyline inside the recessed display window.
  float key = stroke(di + 0.032, 0.016) * face;
  vec3 keyCol = mix(c2, c1, 0.35 + 0.45 * p_pulse);

  // Four symmetric corner rivets and a small diamond crest on the top rim.
  vec2 rv = abs(uv) - vec2(0.735, 0.575);
  float rivets = fillw(length(rv) - 0.032, 0.08) * (1.0 - step(0.01, PIXEL));
  float crest = fillw(abs(uv.x) + abs(uv.y - 0.585) - 0.082, 0.10);
  float crestInner = fillw(abs(uv.x) + abs(uv.y - 0.585) - 0.034, 0.07);

  vec3 col = faceCol;
  col = mix(col, keyCol, key * 0.92);
  col = mix(col, rimCol, rim);
  col = mix(col, c2, rivets * rim * 0.96);
  col = mix(col, c2, crest * body * 0.98);
  col = mix(col, c1, crestInner * body * 0.88);
  col = inked(col, d);

  float glowRim = 1.0 - smoothstep(0.84, 0.99, max(a.x, a.y));
  float glow = EDGE * (0.42 + 0.15 * p_pulse) * halo(max(d, 0.0), 0.16) * glowRim;
  float alpha = clamp(max(body, glow), 0.0, 1.0);
  vec3 rgb = mix(mix(c2, c0, 0.35), col, clamp(body / max(alpha, 0.001), 0.0, 1.0));
  return vec4(rgb, alpha);
}`,
});

export const charmGem = defineShape({
  name: 'charm-counter-gem',
  about: 'A faceted diamond charm pendant with a top bail loop, shaded facets and a pulsing inner glint.',
  params: { pulse: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv;
  vec2 q = (p - vec2(0.0, -0.12)) * 1.2;
  float d = abs(q.x) + abs(q.y) * 0.82 - 0.66;
  float body = fill(d);

  float table = abs(q.x) + abs(q.y) * 0.82 - 0.31;
  float edgeLight = smoothstep(-0.62, 0.20, q.y - q.x * 0.45);
  vec3 gemCol = mix(c2, c0, 0.50 + 0.42 * edgeLight);
  float topHi = smoothstep(0.15, 0.65, q.y);
  gemCol = mix(gemCol, c1, clamp(0.10 + 0.26 * topHi + 0.18 * p_pulse, 0.0, 0.64));
  gemCol = mix(gemCol, c0, 0.28 * fillw(table, 0.35));

  // The thin centre facet is skipped in pixel styles where a line is a whole art pixel wide.
  float spine = stroke(q.x, 0.012) * body * (1.0 - step(0.01, PIXEL));
  gemCol = mix(gemCol, c2, spine * 0.42);
  gemCol = inked(gemCol, d);

  // Small bail loop joining the gem to its charm ring.
  vec2 bc = p - vec2(0.0, 0.62);
  float bail = stroke(length(bc) - 0.115, 0.038);
  vec3 bailCol = mix(c2, c1, 0.35 + 0.45 * p_pulse);

  float rimFade = 1.0 - smoothstep(0.84, 0.99, length(p));
  float glow = EDGE * (0.44 + 0.18 * p_pulse) * halo(max(d, 0.0), 0.19) * rimFade;
  float solid = max(body, bail);
  float alpha = clamp(max(solid, glow), 0.0, 1.0);
  vec3 col = mix(bailCol, gemCol, body / max(solid, 0.001));
  vec3 rgb = mix(mix(c1, c0, 0.5), col, clamp(solid / max(alpha, 0.001), 0.0, 1.0));
  return vec4(rgb, alpha);
}`,
});
