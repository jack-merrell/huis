// Use the same directional shadow map and lamp positions as Shaded.
// Distances to lamps are in metres. Marks are sized in CSS pixels.
export function diagramShader(uniforms){
 return shader=>{
  Object.assign(shader.uniforms,uniforms)
  shader.fragmentShader=shader.fragmentShader
   .replace('#include <shadowmap_pars_fragment>',`
    #include <shadowmap_pars_fragment>
    uniform vec3 diagramInk;
    uniform float pixelRatioDiagram;
    uniform bool diagramMode;
   `)
   .replace('#include <map_fragment>',`
    #ifdef PRINT
     // Preserve the whole print, leaving paper around mismatched aspect ratios.
     vec3 printColor=texture2D(map,vMapUv).rgb;
     if(any(greaterThan(abs(vMapUv-.5),vec2(.5)))) printColor=vec3(1.);
     diffuseColor.rgb*=printColor;
    #else
     #include <map_fragment>
    #endif
   `)
   .replace('#include <color_fragment>',`
    #if !defined(USE_MAP) || defined(STREET) || defined(CORDUROY)
     #include <color_fragment>
    #endif
   `)
   .replace('#include <lights_lambert_fragment>',`
    #include <lights_lambert_fragment>
    // Measure illumination on a neutral surface, independent of Blender tints.
    if(diagramMode) material.diffuseColor=vec3(1.);
   `)
   .replace('#include <opaque_fragment>',`
    if(diagramMode){
     // Reuse Three's filtered sun shadows, lamp attenuation and sky fill.
     vec3 luma=vec3(.2126,.7152,.0722);
     float direct=dot(reflectedLight.directDiffuse+totalEmissiveRadiance,luma);
     float sky=dot(reflectedLight.indirectDiffuse,luma);
     float density=clamp(.48-.51*sky,.12,.47)*exp2(-4.5*direct);

     #ifdef SURFACE_DETAIL
      density=clamp(density-grainTone*.33,0.,.49);
     #endif

     // Two staggered dots per repeat. Integer device-pixel spacing keeps
     // the screen stationary and avoids bands at fractional display scales.
     float pitch=2.*max(2.,round(2.*pixelRatioDiagram));
     vec2 p=mod(gl_FragCoord.xy,pitch);
     float dist=min(length(p-.5*pitch),length(min(p,pitch-p)));
     float radius=pitch*sqrt(density/(2.*PI));
     float coverage=(1.-smoothstep(radius-.55,radius+.55,dist))
                    *smoothstep(0.,.55,radius);
     #ifdef PRINT
      // A finer screen retains the line drawings and small type on the prints.
      float darkness=1.-sqrt(dot(printColor,luma));
      vec2 cell=floor(gl_FragCoord.xy/max(1.,floor(pixelRatioDiagram*.5)));
      float threshold=fract(52.982*fract(dot(cell,vec2(.06711056,.00583715))));
      coverage=max(coverage,step(threshold+.001,darkness));
     #elif defined(USE_MAP) && defined(USE_COLOR) && !defined(STREET)
      coverage=max(coverage,1.0-vColor.r);
     #endif
     // Blend edge pixels in display space so fine ink survives downsampling.
     vec3 tone=mix(sqrt(diffuse),sqrt(diagramInk),coverage);
     outgoingLight=tone*tone;
    }
    #include <opaque_fragment>
   `)
 }
}
