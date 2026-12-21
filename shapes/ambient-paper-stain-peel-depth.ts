import { defineShape } from '../core/define.ts';

// The slip rests on the receiving surface with its dried blot peeling back to the left:
// the deckled page and its contact shade, the drying tide mark under the lifted roll's shadow,
// and the rolled reverse of the peeled film. Every colour comes from c0, c1 and c2 (the layer's roles).
export const paperStainPeelDepth = defineShape({
  name: 'paper-stain-peel-depth',
  about: 'A deckled slip on the receiving surface, a dried tide mark and its rolled-back film of colour casting a soft shadow as it peels.',
  params: { face: 0, front: 0.9, radius: 0.54, tooth: 0.1, curl: 0.2, tilt: 0.28, grain: 1, lift: 0 },
  glsl: `float blotEdge(vec2 pt) {
    vec2 q = pt / p_radius;
    vec2 key = vec2(PLAY * 17.0, 5.7);
    float tide = (vnoise(q * 3.5 + key) - 0.5) * 2.1 + (vnoise(q * 13.0 + key) - 0.5) * 0.76;
    float d = length(vec2(q.x + 0.12 * sin(q.y * 5.0), q.y * 1.38)) - 0.86 + tide * p_tooth;
    d = min(d, length(q - vec2(-0.81, 0.48)) - 0.135);
    d = min(d, length(q - vec2(-1.07, 0.26)) - 0.067);
    d = min(d, length(q - vec2(0.87, -0.48)) - 0.115);
    d = min(d, length(q - vec2(1.07, -0.34)) - 0.056);
    return d * p_radius;
  }
  vec4 shape(vec2 uv) {
    float fiber = vnoise(uv * vec2(18.0, 105.0) + PLAY * 9.0);
    if (p_face < 0.5) {
      float deckle = (vnoise(uv * 47.0 + PLAY * 8.0) - 0.5) * 0.026 * p_grain;
      vec2 box = abs(uv) - vec2(0.79, 0.57);
      float edge = max(max(box.x, box.y) + deckle, uv.y - uv.x - 1.15);
      float ear = smoothstep(0.927, 0.936, uv.y - uv.x);
      float line = stroke(abs(fract((uv.y + 0.025) * 6.0) - 0.5) / 6.0, 0.019);
      vec3 stock = mix(c0, c1, 0.10 + (0.08 * fiber + 0.46 * line) * p_grain);
      float binding = 1.0 - smoothstep(-0.616, -0.61, uv.x);
      stock = mix(stock, mix(c2, c1, 0.17), binding);
      stock = mix(stock, c2, 0.82 * stroke(uv.x + 0.57, 0.012));
      vec2 hole = vec2(uv.x + 0.70, abs(uv.y + 0.075) - 0.285);
      float punch = length(hole) - 0.038;
      edge = max(edge, -punch);
      stock = mix(stock, c1, 1.0 - smoothstep(0.012, 0.018, punch));
      stock = mix(stock, mix(c1, c2, 0.46), ear);
      // The lifted roll shades the clean paper it has just uncovered, and the slip rests on the surface with a
      // soft contact shade along its edge: an alpha band in soft themes, an opaque darker rim in flat ones.
      float bend0 = uv.y * p_tilt + 0.032 * sin(7.0 * uv.y + PLAY * 4.0);
      float crease0 = p_front - bend0;
      float back0 = crease0 - uv.x;
      float width0 = p_curl * (0.95 + 0.12 * sin(uv.y * 9.0 + PLAY));
      float spread0 = p_curl * (0.2 + 0.55 * p_lift);
      float past0 = back0 - width0;
      float cast0 = p_lift * (1.0 - smoothstep(0.0, spread0, max(past0, 0.0))) * step(0.0, past0);
      stock *= 1.0 - 0.42 * cast0;
      float dropW = 0.032 + 0.013 * p_grain;
      float band = max(-edge, edge - dropW);
      float softTheme = smoothstep(0.2, 0.21, EDGE);
      float fall = 1.0 - smoothstep(0.0, dropW, max(edge, 0.0));
      float bandA = mix(fillw(band, 0.16) * step(0.0, edge), 0.42 * fall, softTheme);
      vec3 bandCol = mix(mix(c1, c2, 0.35) * 0.42, mix(c0, c1, 0.35) * 0.44, softTheme);
      float pageA = fillw(edge, 0.12);
      return vec4(mix(bandCol, inked(stock, edge), pageA), max(pageA, bandA));
    }
    float bend = uv.y * p_tilt + 0.032 * sin(7.0 * uv.y + PLAY * 4.0);
    float crease = p_front - bend;
    float back = crease - uv.x;
    float width = p_curl * (0.95 + 0.12 * sin(uv.y * 9.0 + PLAY));
    if (p_face < 1.5) {
      float stain = blotEdge(uv);
      float edge = max(stain, -back);
      float pool = vnoise(uv * 5.5 + PLAY * 11.0);
      vec3 dye = mix(c0, c2, smoothstep(0.39, 0.68, pool) * 0.76);
      dye = mix(dye, c0, smoothstep(-0.14, -0.077, stain));
      dye = mix(dye, c1, smoothstep(-0.07, -0.047, stain));
      float lift = 1.0 - smoothstep(-0.02, 0.065, blotEdge(vec2(crease, uv.y)));
      float shade = lift * (1.0 - smoothstep(width * 0.84, width + 0.075, back));
      dye *= (1.0 - p_grain * 0.12 * fiber) * (1.0 - 0.45 * shade);
      // The shadow of the raised roll falls across the drying stain it still covers.
      float spread1 = p_curl * (0.2 + 0.55 * p_lift);
      float past1 = back - width;
      float cast1 = p_lift * (1.0 - smoothstep(0.0, spread1, max(past1, 0.0))) * step(0.0, past1);
      dye *= 1.0 - 0.45 * cast1;
      return vec4(inked(dye, edge * 2.4), fillw(edge, 0.085));
    }
    float t = back / width;
    vec2 reversePt = vec2(crease + back * (0.7 + 0.3 * t), uv.y);
    float rim = max(max(-back, back - width), max(blotEdge(reversePt), blotEdge(uv)));
    vec3 underside = mix(c1, c0, smoothstep(0.0, 0.4, t));
    underside = mix(underside, c2, smoothstep(0.46, 0.84, t));
    underside = mix(underside, c0, 0.78 * smoothstep(0.87, 0.97, t));
    // The base of the roll sits in its own contact shade while the film is raised.
    underside = mix(underside, mix(c1, c2, 0.4) * 0.55, 0.32 * p_lift * (1.0 - smoothstep(0.0, 0.16, back)));
    return vec4(inked(underside, rim * 3.5), fillw(rim, 0.07));
  }`,
});
