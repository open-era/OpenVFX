import { defineShape } from '../core/define.ts';

export const spindleChair = defineShape({
  name: 'spindle-chair',
  about: 'A wooden chair at a slight angle, with a bowed crest, turned spindles and a rounded seat lip.',
  params: { rail: 0.78 },
  glsl: `float railDist(vec2 q, vec2 base, vec2 tip, float a, float b) {
  vec2 run = tip - base;
  float k = clamp(dot(q - base, run) / dot(run, run), 0.0, 1.0);
  return length(q - base - run*k) - mix(a,b,k);
}
vec4 shape(vec2 uv) {
  vec2 q = uv;
  float rear = min(railDist(q, vec2(-.72,-.645), vec2(-.62,.105), .032,.048),
                   railDist(q, vec2(.205,-.645), vec2(.155,.105), .032,.048));
  float leg = min(railDist(q, vec2(-.443,-.782), vec2(-.37,-.115), .032,.056),
                  railDist(q, vec2(.52,-.782), vec2(.445,-.115), .032,.056));
  float brace = min(railDist(q, vec2(-.41,-.49), vec2(.49,-.49),.021,.021),
                    railDist(q, vec2(-.41,-.49), vec2(-.68,-.355),.022,.022));
  float frame = min(leg,min(brace,rear));
  vec3 rgb = c0 * (rear < min(leg,brace) ? .41 : .68);
  float x = q.x + .235 + .113*(q.y - .1);
  float y = q.y - p_rail + .29*x*x;
  float posts = length(vec2(abs(x)-.394, q.y-clamp(q.y,.08,p_rail))) - .042;
  float cap = length(vec2(max(0.0,abs(x)-.362),y)) - .083;
  float bars = length(vec2(abs(x)-.194, q.y-clamp(q.y,.11,p_rail-.06))) - .026;
  bars = min(bars,length(vec2(x, q.y-clamp(q.y,.11,p_rail-.06))) - .032);
  float back = min(min(posts,bars),cap);
  if (back < frame) {
    rgb = mix(c0*.71, c1, .23 + .37*smoothstep(-.03,.04,y));
    rgb = mix(rgb,c2,.66 * fillw(abs(y-.027)-.009,.06)*fillw(abs(x)-.34,.08));
    rgb = mix(rgb,c1,.54*fillw(length(vec2(abs(x)-.394,y+.043))-.024,.06));
  }
  float d = min(back,frame);
  float depth = clamp((.08-q.y)/.165,0.0,1.0);
  float side = abs(q.x + .235 - .27*depth) - .43;
  float plane = max(side*.58,abs(q.y+.0025)-.0825)-.036;
  float apron = max(side*.58,abs(q.y+.049)-.112)-.032;
  float seat = min(plane,apron);
  if (seat < d) {
    rgb = mix(c0*.52,c1,.13+.2*depth);
    rgb = mix(rgb,c1,fillw(plane,.17)*.78);
    rgb = mix(rgb,c2,fillw(abs(plane+.014)-.009,.045)*.52);
  }
  d = min(d,seat);
  return vec4(inked(rgb, d*2.8), fillw(d,.125));
}`,
});

// Invert the projection of the throw, from the seat through the hanging panel to the gathered hem.
// Both passes use the same cloth coordinates so the knotted ends stay on the scallops as they land.
export const knitThrow = defineShape({
  name: 'knit-throw',
  about: 'A moving knit with ribbed edges, raised stitches, a contrast border and a trailing row of knots.',
  params: { travel: 0, width: .39, folds: 4, gauge: 13, fringe: .095, phase: 0, drift: 0, skew: .08, trim: 0, swell: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float t = p_travel;
  float lower = smoothstep(.26,.83,t);
  float floorHit = smoothstep(.36,.68,t);
  float heap = smoothstep(.64,1.0,t);
  float across = clamp((.116-uv.y)/.222,0.0,1.0);
  float down = clamp((-.09-uv.y)/.64,0.0,1.0);
  float mid = -.22 + .274*across + lower*.167 + down*(.065+.062*floorHit);
  mid += p_drift*(.2+.8*down) + .02*sin(p_phase+down*5.0)*down;
  float halfW = p_width*(.90+.1*across+.13*down+.20*heap);
  float x = (uv.x-mid)/halfW;
  float unit = clamp(x,-1.0,1.0);
  float tSide = t + p_skew*unit*sin(3.14159*clamp(t,.0,1.0));
  float fall = max(0.0,(tSide-.45)/.55);
  float rip = p_phase + 3.14159*p_folds*unit + down*.95 + .46*sin(5.0*unit+4.0*t);
  float pleat = sin(rip);
  float edge = .025*pleat + .014*sin(2.2*rip) + .025*unit;
  float top = .154 - .246*min(1.0,tSide/.45) - .54*fall*fall;
  top += edge*(.58-.25*heap) + heap*(.124-.10*unit*unit) + .024*cos(unit*7.0+p_phase);
  float hem = max(-.755,-.72*tSide-.403) + edge*(1.0-.6*floorHit);
  hem += .027*heap*unit*unit;
  float hang = max(.085,top-hem);
  float v = (top-uv.y)/hang;
  float lateral = (abs(x)-1.0)*halfW + .015*sin(6.0*v+p_phase)*down;
  float cut = max(lateral, max(uv.y-top,hem-uv.y));
  float threads = PIXEL > .0 ? min(12.0,p_gauge) : p_gauge;
  float yarn = (x+1.0)*.5*threads;
  float knot = (hem-uv.y)/p_fringe;
  float cord = abs(fract(yarn+.12*knot*sin(p_phase+6.0*x+t*6.0))-.5);
  if (p_trim > .5) {
    float tips = (1.0-.48*floorHit)*(.86+.12*sin(24.0*x+p_phase));
    float tassel = max((cord-.22-.105*smoothstep(.29,.8,knot))*(2.0*halfW/threads),
                       max(-knot-.16,knot-tips)*p_fringe);
    float knots = length(vec2(cord*2.0*halfW/threads,(knot-.09)*p_fringe))-.018;
    float ends = max(lateral,min(knots,tassel));
    return vec4(inked(mix(c0,c1,.48+.4*pleat),ends*5.0),fillw(ends,.045));
  }
  float row = (uv.y-hem) / hang;
  float ridge = cos(row*13.0+1.2*sin(4.7*x+p_phase)+.65*pleat);
  float relief = mix(pleat, ridge, heap*.88);
  float lit = smoothstep(-.9,.85,relief*p_swell + .28*cos(rip*2.0));
  float band = max(fillw(abs(row-.147)-.048,.04),fillw(abs(row-.052)-.012,.025));
  band = max(band,fillw(abs(row-.91)-.023,.04));
  vec3 body = mix(c1,c0,.22+.77*lit);
  body = mix(body,c2,band*.96);
  float rib = smoothstep(.91,.965,abs(x));
  body = mix(body,c1,.76*rib);
  float stitchX = abs(fract(yarn)-.5);
  float stitchY = fract(row*mix(8.0,4.0,heap)-stitchX*.74);
  float thread = (1.0-smoothstep(.10,.21,abs(stitchY-.5)))*(1.0-smoothstep(.32,.49,stitchX));
  body = mix(body,c2,.52*thread*(1.0-band));
  float facing = smoothstep(-.122,-.036,uv.y);
  body *= (.69+.31*lit+.12*facing)*(.84+.16*smoothstep(.0,.07,row));
  body = mix(body,c2,.21*fillw(abs(uv.y+.086)-.014,.06));
  return vec4(inked(body,cut*2.65),fillw(cut,.11));
}`,
});
