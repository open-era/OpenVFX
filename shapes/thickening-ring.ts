// A single viscous ring and the pool it holds: the ring's band swells from thin to thick, the pool fills behind it,
// and both sweep from c0 (amber) round to c1 (green) as turn rises from 0 to 1. The ring's wet highlight is c2; the
// pool's deep underside shade is c2. Everything is a fraction of the quad; the effect sets every number.
import { defineShape } from '../core/define.ts';

export const thickeningRing = defineShape({
  name: 'thickening-ring',
  about:
    'A viscous circle of liquid: c0 the starting colour sweeps round to c1 as turn rises from 0 to 1, and c2 is the wet ' +
    'highlight along the top. radius is the centre line and width the band, both fractions of the quad; sag thickens ' +
    'the bottom, lumps makes the edges uneven, gloss sets the highlight and bloom the soft light around it.',
  params: { radius: 0.68, width: 0.18, turn: 0, sag: 0.45, lumps: 0.35, gloss: 0.85, bloom: 1, phase: 0 },
  thin: 'width',
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  vec2 dir = uv / max(r, 1e-4);
  float ang = atan(uv.y, uv.x);
  float ph = p_phase;
  // Uneven centre line and a sagging, lumpy band.
  float rr = p_radius * (1.0 + p_lumps * (0.05 * sin(3.0 * ang + ph) + 0.028 * sin(5.0 * ang - 2.0 * ph)));
  float low = clamp(0.5 - 0.5 * dir.y, 0.0, 1.0);
  float wv = 1.0 + p_sag * (0.7 * low * low - 0.18) + p_lumps * (0.16 * sin(2.0 * ang - 1.3 * ph) + 0.09 * sin(7.0 * ang + ph));
  float live = smoothstep(0.0015, 0.012, p_width);
  float w = max(p_width * wv, 0.0015);
  float dr = r - rr;
  float d = abs(dr) - w * 0.5;
  float across = clamp(dr / w + 0.5, 0.0, 1.0);
  // Green creeps from the outer edge round the circle from the start angle; turn 0 keeps it c0, turn 1 makes it c1.
  float wave = 0.5 - 0.5 * cos(ang - ph);
  float front = p_turn * 1.95 - 0.25;
  float g = 1.0 - smoothstep(-0.16, 0.16, wave + 0.4 * (1.0 - across) - front);
  vec3 col = mix(c0, c1, g);
  // A broad wet highlight runs along the top of the band.
  float band = clamp(dr / w + 0.5, 0.0, 1.0);
  float top = smoothstep(-0.3, 0.5, dir.y);
  float q = (band - 0.64) / 0.24;
  float streak = exp(-q * q) * top * (0.8 + 0.2 * sin(ang + ph));
  col = mix(col * (0.86 + 0.14 * smoothstep(0.0, 0.4, band)), c2, clamp(p_gloss * streak, 0.0, 1.0));
  float a = fillw(d, clamp(w * 1.6, 0.12, 0.8)) * live;
  float inkD = d * max(1.0, 0.22 / max(w, 1e-4));
  float glowA = EDGE * 0.55 * p_bloom * halo(max(d, 0.0) * SIZE.x, max(p_width * SIZE.x * 0.3, 0.04)) * live;
  return vec4(inked(col, inkD), max(a, glowA));
}`,
});

export const thickeningPool = defineShape({
  name: 'thickening-pool',
  about:
    'The liquid inside the ring: c0 sweeps round to c1 as turn rises from 0 to 1, and c2 is the deep shade on its ' +
    'underside (shade sets how strong). radius is the pool edge as a fraction of the quad, lumps its uneven edge.',
  params: { radius: 0.62, turn: 0, shade: 0.95, lumps: 0.4, phase: 0 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  vec2 dir = uv / max(r, 1e-4);
  float ang = atan(uv.y, uv.x);
  float ph = p_phase;
  float rr = p_radius * (1.0 + p_lumps * (0.04 * sin(3.0 * ang + ph) + 0.024 * sin(5.0 * ang - 2.0 * ph)));
  float d = r - rr;
  float across = clamp(r / max(rr, 1e-4), 0.0, 1.0);
  float wave = 0.5 - 0.5 * cos(ang - ph);
  float front = p_turn * 1.95 - 0.25;
  float g = 1.0 - smoothstep(-0.16, 0.16, wave * 0.85 + 0.45 * (1.0 - across) - front);
  vec3 col = mix(c0, c1, g);
  // Deep shade gathers along the underside and the outer rim.
  float below = smoothstep(-0.75, 0.25, -dir.y);
  float deep = clamp(p_shade * smoothstep(0.05, 0.9, across) * (0.5 + 0.5 * below), 0.0, 1.0);
  col = mix(col, c2, deep);
  float a = fillw(d, 0.35);
  float inkD = d * max(1.0, 0.3 / max(rr, 1e-4));
  float glowA = EDGE * 0.3 * halo(max(d, 0.0) * SIZE.x, max(rr * SIZE.x * 0.22, 0.04));
  return vec4(inked(col, inkD), max(a, glowA));
}`,
});
