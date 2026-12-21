import { defineShape } from '../core/define.ts';

export const tafoni = defineShape({
  name: 'tafoni',
  about: 'A bedded outcrop, scalloped mineral lips and shaded pockets on the same distorted hexagonal lattice.',
  params: { coat: 0, salt: 1, count: 7, mouth: 0.86, depth: 0.88, warp: 0.35, bedding: 0.78, front: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 key = vec2(p_salt, 13.2 - p_salt * 0.3);
  vec2 rock = uv + vec2(0.0, 0.04 - 0.12 * uv.x);
  float coarse = vnoise(rock * vec2(4.0, 7.0) + key) - 0.5;
  float detail = 1.0 - 0.8 * smoothstep(0.012, 0.05, PIXEL);
  float grit = (vnoise(rock * 39.0 + key) - 0.5) * detail;
  float seam = rock.y + 0.08 * coarse + 0.023 * sin(7.0 * rock.x + p_salt);
  float beds = vnoise(vec2(rock.x * 2.0, seam * 29.0) + key);
  vec2 face = abs(rock + vec2(rock.y * 0.12, 0.0));
  float edge = max(max(face.x - 0.88, face.y - 0.65),
                   max(face.x * 0.84 + face.y * 0.56 - 0.91, face.x * 0.44 + face.y * 0.9 - 0.78));
  edge += 0.115 * (vnoise(rock * vec2(3.8, 4.1) + key) - 0.5) + 0.009 * grit + 0.014 * (beds - 0.5);
  if (p_coat < 0.5) {
    float ledge = smoothstep(-0.18, -0.11, edge) * smoothstep(0.0, 0.46, -rock.y + 0.12 * rock.x);
    float grain = 0.82 + coarse * 0.26 + grit * 0.23 + 0.13 * rock.y;
    vec3 stone = mix(c0, c1, clamp(0.26 + 0.46 * beds + 0.25 * coarse, 0.0, 1.0));
    stone = mix(stone, c2, 0.55 * smoothstep(0.56, 0.86, beds) + 0.24 * smoothstep(0.31, 0.49, grit));
    stone = mix(stone * grain, c1 * (0.34 + 0.32 * beds), ledge);
    stone = mix(mix(c0, c1, 0.36) * (0.96 - 0.5 * ledge), stone, 0.25 + 0.75 * detail);
    return vec4(inked(stone, edge), fillw(edge, 0.24));
  }

  // The two offset rectangular grids form alternating rows of hexagonal cells.
  vec2 grid = vec2(rock.x, rock.y / p_bedding) * (p_count / 1.65);
  grid += p_warp * vec2(vnoise(grid * 0.87 + key), vnoise(grid * 0.74 - key)) + vec2(0.15, 0.07);
  vec2 period = vec2(1.0, 1.73205);
  vec2 a = mod(grid + period * 0.5, period) - period * 0.5;
  vec2 b = mod(grid, period) - period * 0.5;
  vec2 q = dot(a, a) < dot(b, b) ? a : b;
  vec2 cell = grid - q;
  vec2 cellId = floor(cell * vec2(2.0, 1.154701) + 0.5);
  float hard = hash21(cellId + key);
  float phase = hash21(cellId - key);
  float start = length((cell + vec2(0.8, -0.3)) / p_count) * 0.91 + phase * 0.22;
  float growth = smoothstep(start - 0.1, start + 0.33, p_front);
  float lip = p_mouth * (0.36 + 0.14 * hard) * growth;
  vec2 f = abs(q);
  float hex = max(f.x, dot(f, vec2(0.5, 0.866025)));
  float rad = mix(hex, length(q), 0.53) + 0.05 * grit + 0.032 * (beds - 0.5);
  float d = rad - lip;
  float shade = dot(q, vec2(0.42, -0.9)) / max(0.02, lip);
  float mask = fillw(edge + 0.085, 0.12) * smoothstep(0.01, 0.09, lip);
  if (p_coat < 1.5) {
    float crest = smoothstep(-0.48, 0.68, -shade + grit * 0.5);
    vec3 crust = mix(c1 * 0.44, mix(c2, c0, 0.77), crest);
    float rim = max(d - 0.055 * growth, -d - 0.046 * growth);
    return vec4(crust, mask * fillw(rim, 0.24));
  }
  // Light comes from the upper left: the ceiling is undercut, the opposite wall catches it.
  float shelf = smoothstep(0.12, 0.89, shade + 0.19 * grit + 0.11 * beds);
  float lightWall = smoothstep(-0.2, 0.0, d) * shelf;
  vec3 recess = mix(c0, c1, 0.24 * beds) * (1.0 - p_depth * (0.93 - 0.37 * shelf));
  recess = mix(recess, mix(c1, c2, 0.6), lightWall);
  return vec4(recess, mask * fillw(d, 0.32));
}`,
});
