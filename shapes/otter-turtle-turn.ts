import { defineShape } from '../core/define.ts';

export const riverOtter = defineShape({
  name: 'river-otter-turn',
  about: 'A long swimming otter with a flexing rudder tail, small ears and a whiskered muzzle.',
  params: { rudder: 0, stroke: 0 },
  glsl: `float oval(vec2 v, vec2 r) {
    return (length(v / r) - 1.0) * min(r.x, r.y);
  }
  vec4 shape(vec2 uv) {
    float tail = smoothstep(0.02, 0.95, -uv.x);
    vec2 q = vec2(uv.x, uv.y - p_rudder * tail * (0.45 - 0.16 * tail));
    vec2 a = vec2(q.x, abs(q.y));
    float spine = oval(q + vec2(0.04, 0.0), vec2(0.55, 0.245));
    float tip = clamp((-q.x - 0.24) / 0.65, 0.0, 1.0);
    float rudder = length(q + vec2(0.24 + 0.65 * tip, 0.0)) - mix(0.177, 0.036, tip);
    float fore = oval(a - vec2(0.15 + p_stroke * 0.075, 0.232), vec2(0.148, 0.074));
    float hind = oval(a - vec2(-0.415 - p_stroke * 0.05, 0.183), vec2(0.157, 0.072));
    float ear = length(a - vec2(0.315, 0.267)) - 0.109;
    float skull = oval(q - vec2(0.506, 0.0), vec2(0.338, 0.331));
    float cheek = oval(a - vec2(0.721, 0.085), vec2(0.156, 0.132));
    float d = min(min(min(spine, rudder), min(fore, hind)), min(ear, min(skull, cheek)));
    float stripe = oval(q - vec2(0.01, 0.064), vec2(0.395, 0.127));
    vec3 coat = mix(c1, c0, 0.74 * fillw(spine + 0.043, 0.22));
    coat = mix(coat, c0, fillw(stripe, 0.18));
    coat = mix(coat, c2, fillw(ear + 0.047, 0.05));
    coat = mix(coat, c0, fillw(skull + 0.028, 0.2));
    coat = mix(coat, c2, fillw(cheek + 0.009, 0.12));
    float eye = length(a - vec2(0.553, 0.173)) - max(0.065, PIXEL * 0.54);
    float nose = oval(q - vec2(0.806, 0.0), vec2(0.07, 0.092));
    coat = mix(coat, c1 * 0.2, fillw(min(eye, nose), 0.055));
    float whisker = abs(a.x - 0.74 - 0.36 * (a.y - 0.15)) - 0.011;
    whisker = min(whisker, abs(a.x - 0.698 + 0.22 * (a.y - 0.15)) - 0.011);
    whisker = max(whisker, max(0.149 - a.y, a.y - 0.37));
    return vec4(mix(inked(coat, d), c2, fillw(whisker, 0.025)), max(fillw(d, 0.3), fillw(whisker, 0.025)));
  }`,
});

export const pondTurtle = defineShape({
  name: 'pond-turtle-paddle',
  about: 'A patterned oval shell with a peeking head and four sculling feet.',
  params: { paddle: 0 },
  glsl: `float egg(vec2 v, vec2 r) {
    return (length(v / r) - 1.0) * min(r.x, r.y);
  }
  vec4 shape(vec2 uv) {
    vec2 a = vec2(uv.x, abs(uv.y));
    vec2 fin = a - vec2(0.23 + 0.11 * p_paddle, 0.454);
    fin.x -= fin.y * (0.46 + 0.45 * p_paddle);
    float feet = min(egg(fin, vec2(0.146, 0.336)), egg(a - vec2(-0.456, 0.421), vec2(0.168, 0.172)));
    float head = egg(uv - vec2(0.655, 0.0), vec2(0.231, 0.195));
    float shell = egg(uv + vec2(0.06, 0.0), vec2(0.625, 0.511));
    float d = min(shell, min(head, feet));
    vec3 skin = mix(c1, c2, 0.58);
    skin = mix(skin, c1 * 0.2, fillw(length(a - vec2(0.724, 0.114)) - 0.043, 0.045));
    vec2 b = abs((uv + vec2(0.06, 0.0)) * vec2(0.82, 1.0));
    float plate = max(b.y, dot(b, vec2(0.866, 0.5))) - 0.203;
    float seams = min(abs(plate), max(-plate, min(b.y, abs(dot(b, vec2(-0.866, 0.5))))));
    vec3 tiles = mix(c0, c2, 0.55 * fillw(plate, 0.2));
    tiles = mix(tiles, c1, fillw(seams - 0.024, 0.045));
    vec3 carapace = mix(c2, mix(c1, tiles, fillw(shell + 0.105, 0.12)), fillw(shell + 0.055, 0.1));
    return vec4(inked(mix(skin, carapace, fillw(shell, 0.33)), d), fillw(d, 0.32));
  }`,
});
