import { defineShape } from '../core/define.ts';

export const medalSash = defineShape({
  name: 'medal-sash',
  about: 'A pair of striped suspension bands folded into a clasp.',
  params: { flare: 0.48 },
  glsl: `vec4 shape(vec2 uv) {
    float h = uv.y * 0.5 + 0.5;
    float x = abs(uv.x) - (0.10 + h * p_flare);
    float band = max(abs(x) - 0.235, abs(uv.y) - 0.9);
    vec3 cloth = mix(c0, c1, fillw(abs(x) - 0.115, 0.13));
    cloth = mix(cloth, c2, fillw(abs(x + 0.135) - 0.036, 0.06));
    cloth *= 0.62 + 0.38 * h;
    float bar = max(abs(uv.x) - 0.32, abs(uv.y + 0.66) - 0.135);
    float d = min(band, bar);
    return vec4(inked(mix(cloth, c2, fillw(bar, 0.2)), d), fillw(d, 0.32));
  }`,
});

export const rimSpark = defineShape({
  name: 'medal-rim-spark',
  about: 'A four-point reflection with pinched sides.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
    vec2 p = abs(uv);
    float d = (p.x + 0.16) * (p.y + 0.16) - 0.16;
    return vec4(mix(c0, c1, fillw(length(p) - 0.22, 0.2)), fillw(d, 0.12));
  }`,
});

export const struckMedal = defineShape({
  name: 'struck-medal',
  about: 'A yawing medallion with a milled edge, a recessed field and a raised five-point star.',
  params: { yaw: 0, shine: 0, stamp: 0.49 },
  glsl: `vec4 shape(vec2 uv) {
    // Project the two ends of a short cylinder and fill the edge between them.
    float tilt = sin(p_yaw) * 0.112;
    float squash = cos(p_yaw);
    vec2 face = vec2((uv.x - tilt) / squash, uv.y);
    vec2 edge = vec2(max(0.0, abs(uv.x) - abs(tilt)) / squash, uv.y);
    float d = length(edge) - 0.86;
    float r = length(face);
    vec2 n = face / max(0.001, r);
    float key = dot(n, vec2(-0.6, 0.8));
    vec3 side = c1 * (0.42 + 0.20 * cos(uv.y * 64.0));
    vec3 rim = mix(c0 * 0.54, c2, 0.5 + 0.5 * key);
    rim = mix(rim, c0, fillw(r - 0.795, 0.08));
    rim = mix(rim, c1 * 0.48, fillw(r - 0.70, 0.08));
    vec3 enamel = mix(c1 * 0.46, c0 * 0.43, clamp(0.5 - face.y, 0.0, 1.0));
    vec3 metal = mix(rim, enamel, fillw(r - 0.64, 0.1));
    // Fold the face into ten wedges. Each contains one edge from tip to valley.
    float a = abs(mod(atan(face.x, face.y + 0.00001) + 0.628319, 1.256637) - 0.628319);
    vec2 q = r * vec2(sin(a), cos(a));
    float star = dot(q - vec2(0.0, p_stamp), vec2(0.914, 0.406));
    metal = mix(metal, c1 * 0.32, fillw(star - 0.038, 0.08));
    vec3 crest = mix(c0, c2, 0.28 + 0.25 * key);
    metal = mix(metal, crest, fillw(star, 0.14));
    float reflection = abs(face.x + 0.42 * face.y - p_shine);
    metal = mix(metal, c2, 0.65 * fillw(reflection - 0.072, 0.15));
    return vec4(inked(mix(side, metal, fillw(r - 0.86, 0.15)), d), fillw(d, 0.36));
  }`,
});
