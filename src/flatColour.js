import {roomMap} from './abstraction.js'
import * as T from 'three'

// Keep the geometry, clipping planes and shadow coordinates from the lit pass.
// No light response, normal maps, or surface grain enter the colour calculation.
export function createFlatColour(){
 const palette={
  simplify:{value:0},rooms:{value:null},
  card:{value:false},facets:{value:0},pencil:{value:false},water:{value:false},sheet:{value:new T.Color()},lineInk:{value:new T.Color()},
  saturation:{value:.75},paperMix:{value:.15},contrast:{value:.9},artwork:{value:true}
 }
 function update(paper,ink,settings){
  palette.simplify.value=settings.simplify??0
  if(palette.simplify.value)palette.rooms.value??=roomMap()
  palette.card.value=!!settings.card
  palette.facets.value=settings.facets??0
  palette.pencil.value=!!settings.pencil
  palette.water.value=!!settings.water
  palette.sheet.value.copy(paper)
  palette.lineInk.value.copy(ink)
  for(const name of ['saturation','paperMix','contrast','artwork'])palette[name].value=settings[name]
 }
 function compile(shader){
  Object.assign(shader.uniforms,palette)
  if(shader.defines?.FLAT_PLY){
   shader.vertexShader='attribute vec4 ply; varying float veneer;\n'+shader.vertexShader
    .replace('#include <begin_vertex>','#include <begin_vertex>\nveneer=ply.z*ply.w;')
   shader.fragmentShader='varying float veneer;\n'+shader.fragmentShader
  }
  shader.fragmentShader=shader.fragmentShader
   .replace('#include <shadowmap_pars_fragment>',`
    #include <shadowmap_pars_fragment>
    #include <shadowmask_pars_fragment>
    uniform vec3 sheet,lineInk;
    uniform float saturation,paperMix,contrast;
    uniform bool artwork,water,pencil,card;
    uniform float facets,simplify;
    uniform sampler2D rooms;
   `)
   .replace('#include <map_fragment>',`
    #ifdef PRINT
     vec3 pigment=texture2D(map,vMapUv).rgb;
     diffuseColor.rgb=artwork && all(lessThanEqual(abs(vMapUv-.5),vec2(.5)))
      ? pow(floor(sqrt(pigment)*5.+.5)/5.,vec3(2.)) : sheet;
    #elif defined(USE_MAP)
     #include <map_fragment>
    #endif
   `)
   .replace(/#include <lights_lambert_fragment>[\s\S]*?#include <opaque_fragment>/,`
    // Adjust in approximate display space so the paper wash preserves dark inks.
    vec3 rgb=sqrt(max(diffuseColor.rgb,vec3(0.)));
    float grey=dot(rgb,vec3(.2126,.7152,.0722));
    rgb=(mix(vec3(grey),rgb,saturation)-.5)*contrast+.5;
    rgb=mix(clamp(rgb,0.,1.),sqrt(sheet),paperMix);
    #ifdef FLAT_PLY
     // Fade laminated edges out when individual layers fall below a pixel.
     float band=sin(PI*veneer)*(1.-smoothstep(.25,1.,fwidth(veneer)));
     rgb=mix(rgb,sqrt(lineInk),.16*max(0.,band));
    #endif
    float shadow=1.-step(.5,getShadowMask());
    if(pencil){
     // Reserve black for linework. Oblique planes and cast shadows take more lead.
     vec3 n=inverseTransformDirection(normal,viewMatrix);
     float shade=1.-max(0.,dot(n,normalize(vec3(-.72,1.,.43))));
     rgb=vec3(max(.29,.52+.48*grey-.19*shade-.26*shadow));
    }else if(card){
     // Use the triangle plane, even on meshes with smoothed vertex normals.
     vec3 face=inverseTransformDirection(normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition))),viewMatrix);
     float light=dot(face,normalize(vec3(-.72,1.,.43)))*.5+.5;
     float bands=12.-9.*facets;
     float plane=floor(light*bands+.5)/bands;
     rgb=mix(rgb,vec3(.99,.975,.94),.24)*(.96+(.12+.32*facets)*(plane-.72));
    }else rgb=mix(rgb,sqrt(lineInk),.13*shadow);
    if(simplify>0.){
     // Consolidate finishes before applying the selected drawing medium.
     float steps=ceil(3.+18.*pow(1.-simplify,3.));
     rgb=mix(rgb,floor(rgb*steps+.5)/steps,simplify);
     #ifdef FLOOR_FIELD
      vec3 world=cameraPosition-(vViewPosition*mat3(viewMatrix));
      float zone=texture2D(rooms,(world.xz*vec2(1.,-1.)+1.)/12.).r;
      vec3 stock=zone<.1?vec3(.69,.73,.68):zone<.3?vec3(.93,.73,.57):
                 zone<.5?vec3(.88,.81,.65):zone<.7?vec3(.52,.67,.76):vec3(.75,.53,.42);
      rgb=mix(rgb,stock,smoothstep(.15,.83,simplify));
     #endif
    }
    vec3 outgoingLight=rgb*rgb;
    #include <opaque_fragment>
    // Print-buffer alpha distinguishes painted geometry from bare paper (1).
    // Card alpha records cast shadows separately from the matte stock.
    if(card)gl_FragColor.a=.75-.5*shadow;
    if(water){
     #ifdef WALL_WASH
     vec3 axis=abs(inverseTransformDirection(normal,viewMatrix));
     gl_FragColor.a=axis.y>.7?.6:axis.x>.7?.2:.4;
     #elif defined(FURNITURE_WASH)
     gl_FragColor.a=.72;
     #else
     gl_FragColor.a=.8;
     #endif
    }
   `)
 }
 function material(mesh,lit){
  const {wool,textile}=mesh.userData
  const print=!!lit.defines?.PRINT
  const mat=new T.MeshLambertMaterial({
   side:T.DoubleSide,clippingPlanes:lit.clippingPlanes,
   polygonOffset:true,polygonOffsetFactor:lit.polygonOffsetFactor,polygonOffsetUnits:lit.polygonOffsetUnits,
   vertexColors:!print&&mesh.geometry.hasAttribute('color'),
   map:print||textile?lit.map:null,alphaMap:lit.alphaMap,alphaTest:lit.alphaTest
  })
  if(mesh.userData.facade)mat.defines={WALL_WASH:1}
  if(mesh.userData.layer==='furniture')mat.defines={FURNITURE_WASH:1}
  if(print)mat.defines={PRINT:1}
  if(mesh.userData.floorPart)mat.defines={...mat.defines,FLOOR_FIELD:1}
  if(mesh.geometry.hasAttribute('ply'))mat.defines={...mat.defines,FLAT_PLY:1}
  if(wool)mat.color.fromArray(wool)
  mat.onBeforeCompile=compile
  return mat
 }
 return {material,update}
}
