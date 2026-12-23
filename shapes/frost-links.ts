// Interlocking chain links coated in jagged frost and rime buildup.
import { defineShape } from '../core/define.ts';

export const frostChainLinks = defineShape({
  name: 'frost-chain-links',
  about: 'A gently draped row of interlocking forged chain links encrusted with jagged frost and rime.',
  params: {
    aspect: 3.2,
    rime: 0.6,
    sway: 0.15,
    bloom: 0.8,
  },
  glsl: `vec4 shape(vec2 uv) {
  float asp = max(p_aspect, 1.0);
  vec2 q = vec2(uv.x * asp, uv.y);
  float spanHalf = asp * 0.92;
  float pitch = 0.62;
  float wave = p_sway * sin(U * 6.2831853 + PLAY * 6.2831853);
  float sagAmp = 0.24 + 0.09 * wave;

  float base = floor(q.x / pitch + 0.5);
  float dFace = 10.0;
  float dEdge = 10.0;
  float bestCy = 0.0;
  float bestLocY = 0.0;
  float edgeGroove = 0.0;

  for (int di = -1; di <= 1; di++) {
    float ci = base + float(di);
    float cx = ci * pitch;
    float outSpan = step(spanHalf - 0.36, abs(cx)) * 10.0;
    float xn = clamp(cx / max(spanHalf, 0.5), -1.0, 1.0);
    float cy = 0.14 - sagAmp * (1.0 - xn * xn);
    float slope = sagAmp * 2.0 * xn / max(spanHalf, 0.5);
    float ang = atan(slope);
    vec2 lp = rot2(-ang) * (q - vec2(cx, cy));
    float parity = mod(abs(ci), 2.0);
    if (parity < 0.5) {
      float seg = length(lp - vec2(clamp(lp.x, -0.22, 0.22), 0.0));
      float d = abs(seg - 0.29) - 0.105 + outSpan;
      if (d < dFace) {
        dFace = d;
        bestCy = cy;
        bestLocY = lp.y;
      }
    } else {
      float seg = length(lp - vec2(clamp(lp.x, -0.30, 0.30), 0.0));
      float d = seg - 0.125 + outSpan;
      if (d < dEdge) {
        dEdge = d;
        edgeGroove = (1.0 - smoothstep(0.01, 0.06, abs(lp.y)));
        if (d < dFace) {
          bestCy = cy;
          bestLocY = lp.y;
        }
      }
    }
  }

  float dChain = min(dFace, dEdge);
  float onEdge = step(dEdge, dFace);

  // Crystalline frost and hanging rime teeth clinging along the upper ridge and underside of the links,
  // keeping each face-on oval hole clean and legible while showing frost ready to flake off underneath.
  float n1 = vnoise(q * 3.6 + vec2(PLAY * 5.3, 1.9));
  float n2 = vnoise(q * 8.6 + vec2(PLAY * 11.7, 4.1));
  float frostTex = n1 * 0.58 + n2 * 0.42;
  float outerBand = smoothstep(0.15, 0.33, abs(q.y - bestCy));
  float topBias = smoothstep(-0.04, 0.32, q.y - bestCy);
  float hangTeeth = (1.0 - smoothstep(-0.38, -0.10, q.y - bestCy)) * smoothstep(0.38, 0.82, n2);
  float rimeAmt = p_rime * outerBand * (0.04 + 0.165 * frostTex * (0.45 + 0.70 * topBias + 1.15 * hangTeeth));
  float dFrost = dChain - rimeAmt;
  float dAll = min(dChain, dFrost);

  // Bevel, interlocking collar highlight and frost crust using only role colours c0, c1, c2.
  float bevel = smoothstep(-0.20, 0.24, bestLocY);
  vec3 metalCol = mix(c0, c1, 0.18 * bevel + 0.24 * onEdge * edgeGroove);
  float frostMask = smoothstep(0.34 - 0.28 * p_rime, 0.70 - 0.24 * p_rime, frostTex + 0.32 * topBias + 0.48 * hangTeeth);
  float outsideMetal = smoothstep(-0.02, 0.025, dChain);
  float crest = smoothstep(0.50, 0.88, frostTex + 0.28 * bevel + 0.35 * hangTeeth) * max(frostMask, outsideMetal);

  vec3 col = mix(metalCol, c1, clamp(max(frostMask * 0.85 * p_rime, outsideMetal), 0.0, 1.0));
  col = mix(col, c2, clamp(crest * 0.90 + 0.38 * outsideMetal * n2, 0.0, 1.0));

  float bodyA = fillw(dAll, 0.26);
  float glowA = EDGE * 0.36 * p_bloom * halo(max(dAll, 0.0), 0.15);
  float a = max(bodyA, glowA);
  vec3 outCol = mix(c2, inked(col, dAll), bodyA);
  return vec4(outCol, a);
}`,
  thin: 'rime',
});
