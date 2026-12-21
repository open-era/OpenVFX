import { defineShape } from '../core/define.ts';

// A pinched, low-relief tablet. All the masks share the same local coordinates:
// hiding the clay leaves the exact wet footprint for a game's own surface.
export const clayBed = defineShape({
  name: 'seep-clay-bed',
  about: 'A thumb-smoothed slab with a broken bevel and flecks of coarse grit.',
  params: { grain: 0.5, salt: 1 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 q = uv + vec2(0.034*uv.y, -0.033*uv.x);
    float rough = vnoise(q*8.0+p_salt);
    float grit = vnoise(q*46.0-p_salt);
    vec2 b = abs(q) - vec2(0.67,0.45);
    float d = length(max(b,vec2(0.0))) + min(max(b.x,b.y),0.0) - 0.205;
    d += p_grain*(0.085*(rough-0.5)+0.037*(grit-0.5)) + 0.016*sin(17.0*q.x+q.y);
    float light = 0.52 + 0.25*q.y - 0.1*q.x;
    float tooth = (rough-0.5)*0.4 + (grit-0.5)*0.65 - 0.54*smoothstep(0.73,0.89,grit);
    vec3 clay = mix(c1,c0,clamp(light + tooth*p_grain,0.0,1.0));
    float side = smoothstep(-0.12,-0.058,d) * (1.0-smoothstep(-0.6,0.4,q.y-0.38*q.x));
    clay = mix(clay,0.45*c1,side);
    float bevel = (1.0-smoothstep(0.003,0.036,abs(d+0.067))) * smoothstep(-0.3,0.62,q.y-0.4*q.x);
    clay = mix(clay,c2,0.63*bevel + 0.3*p_grain*smoothstep(0.82,0.93,grit));
    return vec4(inked(clay,d),fillw(d,0.25));
  }`,
});

export const clayChannels = defineShape({
  name: 'seep-clay-channels',
  about: 'Gouges with lifted lips and an oil film advancing outward from a common feed cut.',
  params: { rows: 3, gauge: 0.065, bend: 0.065, salt: 1, progress: 0, wet: 0, gloss: 1 },
  glsl: `vec4 shape(vec2 uv) {
    float x = uv.x;
    float phase = p_salt*0.9;
    float stepY = 1.01/p_rows;
    float wave = p_bend*(0.7*sin(6.7*x+phase) + 0.3*sin(13.0*x+0.3*phase))*smoothstep(0.0,0.24,abs(x));
    float line = (uv.y-wave)/stepY + (p_rows-1.0)*0.5;
    float row = clamp(floor(line+0.5),0.0,p_rows-1.0);
    float n = row - (p_rows-1.0)*0.5;
    float y = (line-row)*stepY;
    float feed = 0.066*(sin(6.5*uv.y+phase)-sin(phase));
    float offset = x-feed;
    float endX = 0.68 + 0.081*sin(31.7*row+phase+sign(x)*2.3);
    float travel = abs(n)*stepY;
    float halfFeed = (p_rows-1.0)*0.5*stepY;
    float noise = vnoise(uv*29.0+p_salt)-0.5;
    float r = p_gauge*min(1.0,stepY*4.02)*(1.0 + 0.2*noise + 0.08*sin(16.0*x+row));
    float stopX = max(abs(x)-endX,0.0);
    float stopY = max(abs(uv.y-wave)-halfFeed,0.0);
    float furrow = length(vec2(stopX,y))-r;
    float trunk = length(vec2(offset,stopY))-p_gauge*1.12;
    float cut = min(furrow,trunk);
    if (p_wet < 0.5) {
      float lower = furrow<trunk ? -y/r : offset/(1.12*p_gauge);
      float rim = smoothstep(-0.2,0.18,cut/r);
      vec3 base = mix(0.39*c1,c0,0.26+0.24*lower+noise*0.18);
      vec3 lip = mix(0.6*c1,c2,smoothstep(-0.6,0.7,lower));
      return vec4(mix(base,lip,rim),fillw(cut-0.26*r,0.07));
    }
    // A slower path up the feed cut delays the outer grooves. Their two
    // menisci then run at different speeds and flatten as the oil soaks in.
    float front = p_progress - travel;
    float reach = max(0.0,front) * (1.0+0.14*sin(11.0*row+phase+sign(offset)*1.6));
    float head = max(abs(offset)-reach,0.0);
    float film = length(vec2(max(head,stopX),y)) - r*0.87*smoothstep(-0.018,0.043,front);
    float spine = length(vec2(offset,max(abs(uv.y-wave)-min(p_progress,halfFeed),0.0))) - p_gauge*0.94;
    float wet = min(max(film,-front),spine);
    float edge = wet/r;
    float across = film<spine ? y/r : -offset/r;
    float band = 0.5+0.5*sin(11.0*x+phase+3.0*row+across*2.0-3.0*p_progress);
    vec3 oil = mix(c0*0.13,c1*0.74,band*band*0.54 + 0.22*smoothstep(-0.55,0.0,edge));
    float seam = abs(across-0.43+0.11*sin(22.0*x+phase));
    float glint = (1.0-smoothstep(0.04,0.24,seam))*smoothstep(0.32,0.83,band);
    float bead = (1.0-smoothstep(0.0,0.06,abs(abs(offset)-reach)))*smoothstep(-0.4,-0.05,edge);
    vec3 reflection = max(c2,0.87*c1);
    oil = mix(oil,reflection,clamp((glint+0.64*bead)*p_gloss,0.0,1.0));
    return vec4(oil,fillw(wet,0.048)*smoothstep(0.0,0.04,p_progress));
  }`,
});

export const oilWell = defineShape({
  name: 'seep-oil-well',
  about: 'A rounded oil bead with a bent window reflection and a thin interference fringe.',
  params: { salt: 1, gloss: 1 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 q = uv * vec2(1.0,1.16);
    float d = length(q)-0.81 + 0.12*(vnoise(q*2.8+p_salt)-0.5);
    vec3 oil = mix(c0*0.105,c1*0.75,0.53*smoothstep(-0.6,0.0,d) + 0.26*(0.7-q.y));
    float arc = abs(length(q-vec2(0.09,-0.1))-0.66)-0.055;
    float shine = fillw(arc,0.11)*smoothstep(0.12,0.56,q.y-q.x);
    shine = max(shine,fillw(length(q-vec2(0.26,0.37))-0.078,0.08));
    float fringe = (1.0-smoothstep(0.01,0.09,abs(d+0.13)))*smoothstep(0.1,0.7,q.x-q.y);
    oil = mix(oil,c1,fringe*0.76);
    return vec4(mix(oil,max(c2,0.87*c1),min(1.0,shine*p_gloss)),fillw(d,0.15));
  }`,
});
