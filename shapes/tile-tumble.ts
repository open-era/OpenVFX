import { defineShape } from '../core/define.ts';

// Orthographic view of a solid turning about its depth axis. Intersect the
// view ray with the three slab pairs to keep the edge visible through a flip.
export const tileSolid = defineShape({
  name: 'tile-tumble-solid',
  about: 'A stair slab or a two-sided glazed tile with a diamond inlay and an unmarked back.',
  params: { halfRun: 0.4, halfDepth: 0.35, halfRise: 0.08, turn: 0, tread: 0, mark: 1 },
  glsl: `vec4 shape(vec2 uv) {
    float cs = cos(p_turn), sn = sin(p_turn);
    mat2 invTurn = mat2(cs, sn, -sn, cs);
    vec3 eye = vec3(invTurn * vec2(0.58, 0.56), -1.0);
    vec3 base = vec3(invTurn * uv, 0.0);
    vec3 halfBox = vec3(p_halfRun, p_halfRise, p_halfDepth);
    vec3 ray = mix(vec3(-1.0), vec3(1.0), step(vec3(0.0), eye)) * max(abs(eye), vec3(0.0001));
    vec3 exits = (sign(ray) * halfBox - base) / ray;
    float t = min(exits.x, min(exits.y, exits.z));
    vec3 hit = (base + ray * t) / halfBox;
    vec3 span = halfBox + abs(eye) * halfBox.z;
    vec2 side = abs(base.xy) - span.xy;
    float end = abs(base.x * eye.y - base.y * eye.x) - dot(abs(eye.yx), halfBox.xy);
    float d = max(max(side.x, side.y), end / length(eye.xy));
    vec3 rgb = c1;
    if (exits.y <= min(exits.x, exits.z)) {
      float edge = max(abs(hit.x), abs(hit.z));
      if (p_tread > 0.5) {
        rgb = mix(c1, c0, 0.24 + 0.15 * hit.x);
        rgb = mix(rgb, c2, 0.9 * fillw(0.76 - hit.x, 0.09));
      } else {
        rgb = mix(c0, c2, 0.18 + 0.11 * hit.z);
        if (hit.y > 0.0) {
          float lozenge = abs(hit.x) + abs(hit.z);
          float stamp = abs(lozenge - 0.49 * p_mark) - 0.115;
          rgb = mix(c2, c1, fillw(min(stamp, lozenge - 0.18 * p_mark), 0.14));
        }
        rgb = mix(rgb, c1, fillw(abs(edge - 0.83) - 0.045, 0.08));
      }
    } else {
      float facing = exits.x < exits.z ? 0.72 : 0.36;
      rgb = mix(c1, c0, facing);
      if (p_tread > 0.5) {
        rgb *= 0.58 + 0.16 * hit.y;
        float lip = max(0.6 - hit.y, 0.76 - hit.x);
        rgb = mix(rgb, c2 * 0.74, fillw(lip, 0.09));
      }
      else rgb = mix(rgb * 0.62, c2, 0.76 * fillw(abs(hit.y - 0.46) - 0.2, 0.16));
    }
    return vec4(inked(rgb, d), fillw(d, 0.14));
  }`,
});
