// Ground wind rings for a crop stand under a hovering drone: broken concentric gusts of dust and air
// rushing outward across the soil from a clear eye under the rotor.
import { defineShape } from '../core/define.ts';

/**
 * Broken concentric wind and dust rings sweeping outward over the floor from a clear central eye.
 * c0 is the rolling dust body, c1 the bright leading crest and c2 the trailing air wake.
 */
export const gustRings = defineShape({
  name: 'gust-rings',
  about:
    'Broken concentric wind and dust rings rushing outward over the ground from a clear central eye. ' +
    'c0 is the rolling dust body, c1 the bright leading crest and c2 the trailing air wake.',
  params: {
    /** Radius of the calm clear centre as a share of the quad. */
    eye: 0.14,
    /** Number of wind rings across the ground; rounded to a whole number. */
    waves: 2,
    /** Ring waves travelling outward per loop; rounded to a whole number so the loop closes. */
    beats: 2,
    /** Band thickness as a share of the ring spacing; flat themes thin this to end the layer. */
    width: 0.34,
    /** Rotor torque curl that trails the arcs behind the spin; 0 keeps them round. */
    swirl: 0.55,
    /** How far rings break into ragged gust arcs; 0 is unbroken circles. */
    gust: 0.8,
    /** Per-play random phase 0..1 so the gust arcs sit differently each play while looping cleanly. */
    phase: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float pa = p_phase * 6.2831853;
  float outer = 0.94;
  float inner = max(p_eye, 0.02);
  float span = max(outer - inner, 0.1);
  float t = clamp((r - inner) / span, 0.0, 1.0);
  float env = smoothstep(0.0, 0.17, t) * (1.0 - smoothstep(0.7, 1.0, t));
  float rings = max(1.0, floor(p_waves + 0.5));
  float cycles = max(1.0, floor(p_beats + 0.5));
  float cell = span / rings;
  float curl = p_swirl * 0.55;
  float curlPhase = pa + curl * (0.35 * t + 0.65 * t * t) * 2.0;
  float wobble = 0.11 * sin(ang * 2.0 + pa + curl * 2.4 * t)
               + 0.06 * sin(ang * 5.0 - pa * 1.7 - curl * 1.6);
  float pos = t * rings - U * cycles + wobble + curl * 0.5;
  float g = fract(pos) - 0.5;
  float sweep = sin(ang * 4.0 + curlPhase * 1.5 + t * 3.2);
  float lumps = sin(ang * 3.0 - curlPhase * 1.3 - t * 4.5);
  float arcs = mix(1.0, 0.16 + 0.84 * smoothstep(-0.35, 0.55, 0.6 * sweep + 0.4 * lumps), clamp(p_gust, 0.0, 1.0));
  float bandW = cell * p_width * arcs * env;
  float d = abs(g) * cell - bandW * 0.5;
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float minHalf = mix(0.85 * px, 0.0015, smoothstep(0.15, 0.3, EDGE));
  float alive = step(minHalf, bandW * 0.5) * step(inner * 0.9, r) * step(r, outer + 0.015);
  float isSoft = smoothstep(0.2, 0.35, EDGE);
  float body = fill(d) * alive;
  float soft = isSoft * 0.45 * halo(max(d, 0.0), bandW * 0.72 + 0.028) * alive;
  float veil = isSoft * 0.14 * env * (0.45 + 0.55 * sin(ang * 6.0 + curlPhase)) * alive;
  float cov = clamp(max(max(body, soft), veil), 0.0, 1.0);
  // Leading outer crest catches c1, the rolling dust body is c0 and the trailing air wake is c2.
  float across = g / max(p_width * 0.5, 0.05);
  float lead = smoothstep(0.06, 0.44, across);
  float wake = (1.0 - smoothstep(-0.42, -0.06, across));
  vec3 col = mix(c0, c1, lead * 0.72);
  col = mix(col, c2, wake * 0.65 * (1.0 - lead));
  float inkD = d * max(1.0, 0.085 / max(bandW * 0.5, 0.0005));
  return vec4(inked(col, inkD), cov);
}`,
});
