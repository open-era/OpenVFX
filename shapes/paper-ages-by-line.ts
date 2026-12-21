import { defineShape } from '../core/define.ts';

const page = { breadth: 0.66, rows: 7, seed: 1, wear: 0.75, fold: 0.24, progress: 0, sweep: 1 };

// The same fibres decide which side of the front each pixel belongs to, including
// the bites out of the silhouette. The first and last rows take the margins too.
const surface = `vec4 shape(vec2 uv) {
  vec2 q = uv + vec2(p_seed, -p_seed);
  float fleck = vnoise(q * 39.0);
  float pulp = vnoise(q * 8.0);
  float x = 0.5 + 0.5 * uv.x / p_breadth;
  float line = (0.72 - uv.y) * p_rows / 1.44;
  float row = clamp(floor(line + (pulp-0.5)*0.18 + (fleck-0.5)*0.09), 0.0, p_rows-1.0);
  float travel = mix(0.5, 0.1 + x*0.8, p_sweep);
  float front = p_progress - row - travel + (pulp-0.5)*0.13 + (fleck-0.5)*0.06;
  float aged = smoothstep(-0.08, 0.08, front);
  vec2 edge = vec2(p_breadth, 0.9) - abs(uv);
  float nick = pow(max(0.0, 2.0*pulp-1.0), 3.0) * 0.115 + fleck*fleck*0.036;
  float cut = (uv.x + uv.y - p_breadth - 0.9 + p_fold) * 0.7071;
  float d = max(-min(edge.x, edge.y) + nick * p_wear * aged, cut);
  float flap = min(uv.x - p_breadth + p_fold, uv.y - 0.9 + p_fold);
`;

export const leaf = defineShape({
  name: 'fresh-letter-leaf', about: 'A clean sheet of laid paper with a turned corner.', params: page,
  glsl: surface + `
  float grain = 0.08*pulp + 0.05*fleck;
  vec3 paper = mix(c0, c1, grain + 0.10*(0.9-uv.y));
  paper *= 0.96 + 0.04*fleck - 0.28*fillw(abs(flap)-0.012, 0.06);
  paper = mix(paper, mix(c1, c2, 0.4 + cut)*0.8, fillw(-flap, 0.1));
  return vec4(inked(paper, d*1.8), fillw(d, 0.16));
}`,
});

export const patina = defineShape({
  name: 'paper-row-patina', about: 'Bands of aged fibre, water marks and rust spots following a line of writing.',
  params: page,
  glsl: surface + `
  float border = 1.0 - smoothstep(0.0, 0.22*p_wear, -d + 0.08*(pulp-0.5));
  float density = 0.12 + 0.55*border + 0.12*pulp;
  vec3 fibre = mix(c0, c2, 0.08 + 0.12*pulp);
  vec3 ochre = mix(fibre, c1*0.36, density) * (0.76+0.17*fleck+0.13*pulp);
  float crease = fillw(abs(flap)-max(0.013, PIXEL*0.5), 0.04);
  ochre = mix(ochre, mix(c0, c2, 0.27)*0.85, fillw(-flap, 0.05));
  ochre *= 1.0 - 0.57*crease;
  return vec4(inked(ochre, d*1.8), fillw(d, 0.16) * aged);
}`,
});

export const mildew = defineShape({
  name: 'paper-tide-marks', about: 'Irregular water marks and dark foxing spots sinking into the newly aged rows.',
  params: { ...page, foxing: 0.68, tinted: 0 },
  glsl: surface + `
  float tide = vnoise(q * vec2(4.0, 5.5)) + 0.13*fleck;
  float stain = smoothstep(0.85, 0.95, tide + 0.26*p_foxing);
  float rim = 1.0 - smoothstep(0.01, 0.042, abs(tide+0.26*p_foxing-0.87));
  vec2 cell = q * 15.0;
  float spot = hash21(floor(cell));
  float rust = fillw((length(fract(cell)-0.5) - (spot-1.0+0.31*p_foxing))/15.0, 0.015);
  float marks = max(0.75*rim, max(stain, rust));
  vec3 tone = mix(c0, c1, (1.0-p_tinted)*0.72+0.06*pulp);
  return vec4(tone*(0.53 + 0.23*fleck - 0.24*rust),
    fillw(max(d+0.035, flap+0.025), 0.04)*marks*smoothstep(0.0, 0.23, front));
}`,
});

export const penmanship = defineShape({
  name: 'aged-letter-script', about: 'Uneven joined writing with separate words and a short salutation.',
  params: { ...page, nib: 1, tinted: 0 },
  glsl: surface + `
  float key = hash21(vec2(row, p_seed));
  float start = row < 0.5 ? 0.16 : 0.11;
  float end = row < 0.5 ? 0.46 : (row > p_rows - 1.5 ? 0.57 : 0.74 + 0.16*key);
  float s = (x-start)*(4.0+key*2.0);
  float pen = s*(16.0+key*4.0) + key*13.0 + pulp*2.6;
  float dy = (line-row-0.5)*1.44/p_rows;
  float wiggle = 0.014*sin(pen) + 0.006*sin(2.1*pen) + 0.009*sin(6.0*s);
  float weight = p_nib*(0.016+0.005*cos(pen)) + 0.004;
  float phrase = s + 0.17*(sin(3.6*s+key*6.0)-sin(key*6.0));
  float word = min(fract(phrase), 0.86-fract(phrase))*p_breadth*0.35;
  float band = max(abs(dy+wiggle)-max(PIXEL*0.45, weight), -word);
  float letters = max(band, max(start-x, x-end));
  vec3 pigment = mix(c0, c1, 0.18*fleck) * mix(0.23 + 0.21*aged + 0.12*key, 0.65+0.23*key, p_tinted);
  return vec4(pigment, fillw(max(letters, max(d, flap)), 0.035));
}`,
});
