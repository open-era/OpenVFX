import { defineShape } from '../core/define.ts';

// A votive bust cut from a single block. The impressions keep the chisel lines,
// but lose the plinth and the stone between the ridges.
export const votiveBust = defineShape({
  name: 'votive-bust',
  about: 'Faceted guardian with a stepped socle, tapering headdress and a split lozenge on the brow.',
  params: { echo: 0, fracture: 0, vanish: 0, salt: 0 },
  glsl: `vec4 shape(vec2 uv) {
    float x = abs(uv.x);
    float y = uv.y;
    float cap = max(max(y - .88 + .38*x, .49 - y), x - .31 - .24*(y - .49));
    float veil = max(max(y - .56, -.21 - y + .29*x), x - .32 + .26*(y - .50));
    float jaw = max(max(x - .278 + .13*(.48-y), -.128 - y + .71*x), y - .53);
    float neck = max(x - .176, abs(y + .14) - .22);
    float mantle = max(max(x - .625 - .28*(y + .50), y + .084 + .48*x), -.60 - y + .15*x);
    float bust = min(min(cap, veil), min(neck, mantle));
    float foot = min(max(x - .39, abs(y + .66) - .092), max(x - .51, abs(y + .816) - .085));
    float d = min(bust, foot + p_echo*1.2);

    // Chiselled planes, eyes sunk beneath the brow and a triangular nose ridge.
    float jewel = x + .7*abs(y - .61) - .084;
    float band = abs(y - .532 - .07*x) - .031;
    float brow = max(abs(y - .348 - .19*x) - .038, abs(x - .135) - .105);
    float eyes = max(abs(y - .292 - .13*x) - .019, abs(x - .134) - .079);
    float nose = max(x - .075 + .23*(y - .14), abs(y - .226) - .103);
    float lips = max(abs(y - .042 + .12*x) - .014, x - .087);
    float collar = abs(y + .39 - .66*x) - .036;
    float seam = min(min(abs(jaw) - .019, band), min(collar, abs(y + .743) - .018));
    float veilCut = max(abs(x - .288 + .2*(y - .38)) - .026, y - .48);
    float detail = min(min(jewel, eyes), min(nose, lips));
    float grooves = min(min(seam, detail), min(brow, max(veilCut, -.12-y)));
    float lit = .26 + .36*step(uv.x, 0.) + .25*step(.75, y + .38*x);
    lit = mix(lit, .92 - .34*step(0., uv.x) - .18*step(.22, x + .47*(.28-y)), fillw(jaw,.12));
    lit *= 1. - .6*fillw(min(brow, seam), .08);
    vec3 stone = mix(c1, c0, lit);
    stone = mix(stone, c2, fillw(detail, .045));
    stone = mix(stone, c0, fillw(max(veilCut, -.12-y), .06));
    float incised = min(min(abs(jaw), abs(brow)), min(abs(collar), abs(y + .743)));
    stone = inked(stone, -incised * 2.45);

    // Split each offset course on a diagonal. The split and removal order
    // both use the same cell, so an entire flake comes loose at once.
    vec2 grid = vec2(uv.x*4.1 + y*.83, y*4.75 - uv.x*.63) + p_salt;
    grid.x += .41*sin(3.1*grid.y);
    vec2 cell = floor(grid);
    vec2 f = fract(grid);
    float diag = f.x + f.y - 1.;
    float edge = min(min(min(f.x,1.-f.x),min(f.y,1.-f.y)), abs(diag)*.71);
    float chip = hash21(cell + step(0.,diag)*.39);
    float order = .5 - .36*((cell.y + .5 - p_salt)/4.75) + .24*(chip-.5);
    float split = smoothstep(order*.49+.11, order*.49+.33, p_fracture);
    float cut = mix(-.15,.086,split) - edge;
    float lost = p_vanish - order;
    if (p_echo < .5) {
      stone = mix(stone, c2, split*fillw(-cut-.042,.04));
      d = max(d, max(cut-.002, lost*3.));
      return vec4(inked(stone, d*1.95), fillw(d,.12));
    }
    // Light catches only the outside edge and the engraved features.
    float ridge = min(abs(d) - max(.075, PIXEL), grooves - .008);
    float line = max(d, ridge);
    vec3 light = mix(c0,c2,fillw(min(detail, abs(d)-.026),.035));
    float mask = max(fillw(line,.10), fillw(d,.16)*EDGE*.33);
    return vec4(inked(light, line*2.6), mask*(1.-smoothstep(-.015,.018,p_vanish - (1.-order))));
  }`,
});
