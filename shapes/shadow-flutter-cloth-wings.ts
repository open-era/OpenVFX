import { defineShape } from '../core/define.ts';

/** Both panels share a shoulder beat, but each loose selvage has its own wave phase. */
export const clothWings = defineShape({
  name: 'flutter-cloth-wings',
  about: 'Shoulder-pinned fabric with travelling fan folds and a bound, scalloped hem.',
  params: {
    phase: 0, beat: 0, wave: 0, strokeSize: 0.25, ripple: 0.1, depth: 0.8, folds: 4,
    sweep: 0.5, trim: 0.025, part: 0, dyed: 0, motion: 1, side: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
    float side = sign(uv.x);
    if (abs(p_side) > 0.5 && side * p_side < 0.0) return vec4(0.0);
    float a = p_beat + p_phase + 0.08 * side;
    float gust = p_wave + side * (0.45 + p_phase * 0.22);
    float reach = 0.86 + p_motion * (0.06 * cos(a - 1.2) + 0.018 * sin(gust));
    float along = (abs(uv.x) - 0.022) / reach;
    float s = clamp(along, 0.0, 1.0);
    float bow = max(0.0, sin(3.141593 * s));
    float flex = sin(a - 1.7 * s);
    float curl = sin(9.0 * s - gust);
    float lift = s * (p_sweep + p_strokeSize * flex + 0.52 * p_ripple * curl);
    float top = 0.046 + lift + bow * (0.17 + 0.04 * flex * p_motion);
    float gather = 0.5 + 0.5 * cos(6.283185 * p_folds * s + 0.8 * p_motion * curl);
    float drape = p_depth * (0.15 * (1.0 - s) + pow(bow, 0.7) * (1.05 - 0.2 * s));
    float hem = top - drape * (1.0 + 0.105 * gather + p_ripple * sin(12.0 * s - gust - 1.0));
    float edge = max(-along, along - 1.0) * reach;
    float d = max(edge, max(uv.y - top, hem - uv.y));

    // A crease starts at the fastening, widens across the cloth and turns under at the edge.
    float v = clamp((top - uv.y) / max(0.015, top - hem), 0.0, 1.0);
    float fan = v * (0.6 + 0.26 * s) + 0.36 * s + 0.085 * bow * sin(4.5 * v + 2.0 * s);
    float pleat = fan * p_folds * 6.283185;
    pleat += (0.25 + s) * 9.0 * p_ripple * sin(8.0 * s - gust - v * 3.0) + side * 0.3;
    float ridge = 0.5 + 0.5 * sin(pleat + 0.42 * sin(pleat) + 0.38 * sin(0.55 * pleat));
    float light = smoothstep(0.12, 0.95, ridge);
    vec3 velvet = mix(c1, c0, 0.12 + 0.63 * light);
    velvet = mix(velvet, c2, (0.16 + 0.38 * light) * (1.0 - 0.7 * v));
    velvet *= mix(0.105 + 0.31 * light, 0.55 + 0.45 * light, p_dyed);
    if (p_part < 0.5) {
      return vec4(inked(velvet, 2.8 * d), fillw(d, 0.28));
    }
    if (p_part < 1.5) {
      float shine = max((0.88 - ridge) * 0.16, d + 0.018);
      vec3 satin = mix(c0, c1, v) * mix(0.56, 0.96, p_dyed);
      return vec4(satin, fillw(shine, 0.055));
    }
    float seam = max(p_trim * 1.35, PIXEL * 1.3);
    float piping = max(d, min(top - uv.y - seam, uv.y - hem - seam * 0.85));
    float stitch = max(abs(uv.y - hem - 2.35 * p_trim) - p_trim * 0.25,
      (abs(fract(s * 23.0) - 0.5) - 0.29) * 0.04);
    float line = max(d, min(piping, stitch));
    vec3 thread = mix(c0, c1, smoothstep(0.3, 0.8, v)) * (0.62 + 0.38 * ridge);
    return vec4(thread, fillw(line, 0.045));
  }`,
});
