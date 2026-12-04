import {
  BufferAttribute,
  CatmullRomCurve3,
  Color,
  DoubleSide,
  Mesh,
  MeshPhysicalMaterial,
  PlaneGeometry,
  Vector3,
  type Material,
} from 'three'
import { simplex } from './shaders'
import type { Atelier, Advance } from './types'
// The same curve deformation is installed on the Bokeh depth pass. The blur therefore follows the cloth.
const clothGLSL = `
attribute float stripIndex;uniform vec3 knots[21];uniform float spectrum[64];uniform float clock,bend,gust,gustStrength,stripCount;
varying float clothU,clothShade;varying vec2 weaveUv;
vec3 centre(float u,int strand){
 float f=min(5.9999,u*6.);int j=int(f),base=strand*7;
 vec3 a=knots[base+max(0,j-1)],b=knots[base+j],c=knots[base+j+1],d=knots[base+min(6,j+2)];
 float v=fract(f);return .5*((2.*b)+(-a+c)*v+(2.*a-5.*b+4.*c-d)*v*v+(-a+3.*b-3.*c+d)*v*v*v);}
vec3 cloth(vec2 coord){float u=clamp(coord.x,0.,1.);vec3 p=centre(u,int(stripIndex)-1);
 float theta=u*7.4+stripIndex*1.86+clock*.22+.46*simplex3(vec3(u*2.7,stripIndex,clock*.16));
 vec3 across=vec3(.055*sin(theta),cos(theta),sin(theta));
 float index=u*63.;float level=mix(spectrum[int(index)],spectrum[min(63,int(index)+1)],fract(index));
 float wind=exp(-pow((u-gust*.5)*6.,2.))*gustStrength;
 p.y+=(.055*level+.055*wind)*sin(u*3.14159)+bend*.045*sin(u*5.+clock);
 float edge=coord.y-.5;vec3 normalAcross=vec3(0.,-across.z,across.y);return p+across*(edge*(.68+.15*sin(u*3.14159)))+normalAcross*edge*edge*.34*sin(u*9.+stripIndex+clock*.14);}
`
export function silk(a: Atelier): Advance {
  const knots = Array.from({ length: 21 }, () => new Vector3()),
    curves = Array.from(
      { length: 3 },
      (_, i) =>
        new CatmullRomCurve3(
          knots.slice(i * 7, i * 7 + 7),
          false,
          'catmullrom',
          0.5,
        ),
    )
  const u = {
    knots: { value: knots },
    spectrum: { value: new Float32Array(64) },
    clock: { value: 0 },
    bend: { value: 0 },
    gust: { value: 5 },
    gustStrength: { value: 0 },
    stripCount: { value: 3 },
  }
  function weave(mat: Material, depth = false) {
    mat.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, u)
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          '#include <common>\n' + simplex + clothGLSL,
        )
        .replace(
          '#include <begin_vertex>',
          `vec3 transformed=position;clothU=uv.x;weaveUv=uv;clothShade=1.;
 if(stripIndex>.5){transformed=cloth(uv);
 for(int i=0;i<3;i++){if(i!=int(stripIndex)-1 && float(i)<stripCount){vec3 gap=transformed-centre(uv.x,i);
 clothShade-=.20*exp(-dot(gap,gap)*7.);}}}`,
        )
      if (!depth) {
        shader.vertexShader = shader.vertexShader.replace(
          '#include <beginnormal_vertex>',
          `vec3 forward=cloth(vec2(min(1.,uv.x+.001),uv.y))-cloth(vec2(max(0.,uv.x-.001),uv.y));
 vec3 objectNormal=normalize(cross(forward,cloth(uv+vec2(0.,.002))-cloth(uv-vec2(0.,.002))));`,
        )
        shader.fragmentShader = shader.fragmentShader
          .replace(
            '#include <common>',
            '#include <common>\nvarying float clothU,clothShade;varying vec2 weaveUv;',
          )
          .replace(
            '#include <alphamap_fragment>',
            `#include <alphamap_fragment>
 diffuseColor.a*=smoothstep(0.,.15,min(clothU,1.-clothU));float threadPhase=weaveUv.y*420.+weaveUv.x*32.;float thread=sin(threadPhase)*exp(-fwidth(threadPhase));diffuseColor.rgb*=clothShade*(gl_FrontFacing?1.:.76)*(.985+.015*thread);`,
          )
      }
    }
    mat.customProgramCacheKey = () =>
      depth ? 'silk-depth-v1' : 'silk-physical-v1'
  }
  if (a.bokeh) weave(a.bokeh.materialDepth, true)
  const ribbons = curves.map((_, i) => {
    const geo = a.own(new PlaneGeometry(1, 1, 400, 24)),
      ids = new Float32Array(geo.attributes.position.count)
    ids.fill(i + 1)
    geo.setAttribute('stripIndex', new BufferAttribute(ids, 1))
    const m = a.own(
      new MeshPhysicalMaterial({
        side: DoubleSide,
        transparent: true,
        roughness: 0.55,
        sheen: 1,
        sheenRoughness: 0.4,
        anisotropy: 0.55,
      }),
    )
    weave(m)
    const mesh = new Mesh(geo, m)
    mesh.frustumCulled = false
    a.scene.add(mesh)
    return mesh
  })
  const dark = new Color('#24242a')
  return (dt, _t, f) => {
    const p = a.params
    u.clock.value += dt * p.wind * (1 + 0.12 * f.mid)
    const t = u.clock.value
    u.stripCount.value = p.count
    u.bend.value = p.amplitude * f.bass
    u.spectrum.value.set(f.spectrum)
    u.gust.value += dt
    if (f.beat) {
      u.gust.value = 0
      u.gustStrength.value = f.beatStrength
    }
    for (let i = 0; i < 3; i++) {
      const ribbon = ribbons[i]
      ribbon.visible = i < p.count
      const material = ribbon.material
      material.color.copy(i === 0 ? a.primary : i === 1 ? dark : a.accent)
      material.sheenColor.copy(i === 0 ? a.accent : a.primary)
      material.sheen =
        a.stage >= 3 ? Math.min(1, p.sheen * (1 + 0.08 * f.high)) : 0
      for (let j = 0; j < 7; j++) {
        const x = j / 6,
          w = x * 5.8 + i * 1.55 + t * 0.17
        curves[i].points[j].set(
          (x - 0.5) * 4.9,
          (i - 1) * 0.23 +
            Math.sin(w) * (0.34 + 0.075 * p.amplitude * (1 + 0.13 * f.bass)),
          0.46 * Math.cos(w * 0.94 + i * 0.84) +
            0.14 * Math.sin(x * 7 + t * 0.1),
        )
      }
    }
  }
}
