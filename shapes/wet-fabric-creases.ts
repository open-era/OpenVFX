import { defineShape } from '../core/index.ts';

// All three passes use the same material coordinates. The hem buckles with the
// travelling ridge, while stitches and beads keep their places on the cloth.
export const wetFabric = defineShape({
  name: 'wet-fabric-creases',
  about: 'A hemmed swatch under tension, its wet folds and clinging beads of water.',
  params: { pass: 0, phase: 0, folds: 3, bow: 0.16, lift: 0.09, sheen: 0.5, seed: -1 },
  glsl: `vec4 shape(vec2 uv) {
  float salt = p_seed < 0.0 ? 6.28*PLAY : p_seed;
  float x = uv.x + 0.055 * uv.y;
  float y = uv.y + 0.105 * (1.0 - x*x) - 0.045*x;
  float bend = p_bow * (y + 0.42*sin(4.4*y + 2.9*x + salt));
  float along = (x + bend) * p_folds * 3.5 - p_phase + salt;
  float wave = sin(along + 0.26 * sin(2.0*along + 2.8*y));
  float rise = p_lift * (0.77*wave + 0.23*sin(1.9*along + 3.1*y));
  y -= rise * (0.68 - 0.55*y);
  x += 0.038 * sin(y*4.0 + salt) - 0.22 * rise;
  float edge = max(abs(y) - 0.55, abs(x) - 0.84);
  float d = edge;
  float face = 0.5 + 0.5*cos(along - 0.5*wave);
  float taper = 0.55 + 0.45*sin(4.4*y + 2.2*x + 0.4*along);
  float ridge = sin(along + 0.31*sin(5.0*y + x)) - 0.38;
  float flash = exp(-ridge*ridge*(26.0 - p_sheen*18.0))*smoothstep(0.4,0.85,face);
  if (p_pass < 0.5) {
    float thread = sin(114.0*y + 2.0*wave)*sin(105.0*x);
    float lightness = 0.17 + 0.57*face + 0.10*taper;
    float reflection = smoothstep(0.35,0.94,face) * (0.22 + 0.39*p_sheen);
    vec3 cloth = mix(mix(c0,c1,lightness),c2,reflection) * (0.71 + 0.14*wave + 0.045*thread);
    float seam = abs(edge + 0.065);
    cloth *= 0.7 + 0.3*smoothstep(0.042,0.059,-edge);
    float stitches = step(0.0,sin(80.0*(abs(y)-0.55 > abs(x)-0.84 ? x : y)));
    cloth = mix(cloth,c2,0.69*stitches*fillw(seam-0.009,0.02));
    return vec4(inked(cloth,d),fillw(d,0.16));
  }
  if (p_pass < 1.5) {
    float groove = 0.5 - 0.5*cos(along + 0.42*sin(4.0*y + x));
    float shade = smoothstep(0.71,0.99,groove) * (0.6 + 0.4*taper);
    float shine = flash * (0.42 + 0.58*taper);
    float weight = max(shade,shine);
    vec3 fold = mix(c0*0.38,mix(c1,c2,smoothstep(0.25,0.89,shine)*p_sheen),step(shade,shine));
    float mask = EDGE < 0.2 ? step(0.43,weight) : smoothstep(0.01,0.98,weight);
    return vec4(fold,mask*fillw(d+0.08,0.08));
  }
  vec2 grid = uv * vec2(3.0,2.6) + vec2(0.4,0.52);
  vec2 cell = floor(grid);
  float h = hash21(cell + vec2(3.7,salt));
  vec2 centre = 0.5 + 0.30*(vec2(h,hash21(cell+6.1))-0.5);
  vec2 anchor = (cell + centre - vec2(0.4,0.52))/vec2(3.0,2.6);
  float drift = p_lift*sin((anchor.x+p_bow*anchor.y)*p_folds*3.5-p_phase+salt);
  vec2 q = fract(grid)-centre-vec2(0.36,0.92)*drift;
  q.y *= 1.04;
  vec2 at = anchor + vec2(0.12,0.354)*drift;
  float room = min(0.75-abs(at.x+0.055*at.y),0.46-abs(at.y+0.105*(1.0-at.x*at.x)-0.045*at.x-drift));
  float r = (0.079 + 0.12*h) * (0.7 + 0.58*p_sheen) * smoothstep(0.0,0.105,room);
  float bead = (length(q)-r)*0.35;
  float glint = 1.0-smoothstep(0.23,0.65,length(q/max(r,0.001)-vec2(-0.28,0.37)));
  vec3 drop = mix(c0*0.38,c1,smoothstep(-0.15,0.83,-q.y/max(r,0.001)));
  drop = mix(drop,c2,glint);
  return vec4(drop,fillw(max(bead,d+0.09),0.04));
}`,
});
