import {skyGradient} from '../src/sky.js'
import assert from 'node:assert/strict'
import {DateTime} from 'luxon'
import {solarPosition} from '../src/lighting.js'

const at = iso => solarPosition(DateTime.fromISO(iso,{zone:'Europe/Amsterdam'}),164)
const june = at('2026-06-20T13:00')
assert.ok(june.heading>158 && june.heading<162)
assert.ok(june.altitude>59 && june.altitude<62)
assert.ok(june.direction.z<0 && june.direction.x<0)
assert.ok(at('2026-06-20T00:30').altitude<0)
const winter = at('2026-12-21T12:40')
assert.ok(winter.heading>178 && winter.heading<182)
assert.ok(winter.altitude>13 && winter.altitude<16)
console.log('Amsterdam sun directions passed')

const sunrise=skyGradient({altitude:0,heading:80},true)
const sunset=skyGradient({altitude:0,heading:280},true)
assert.notDeepEqual(sunrise.stops,sunset.stops)
assert.equal(skyGradient(june,true).compass,'#152035')
assert.equal(skyGradient(june,false).compass,'#f5f4ed')
assert.equal(skyGradient(at('2026-12-21T00:00'),true).scale,'#f5f4ed')
for(const altitude of [-18,-12,-6,0,6,18,60,65]){
 const {stops,glow}=skyGradient({altitude,heading:160},true)
 assert(stops.every(c=>/^#[0-9a-f]{6}$/.test(c)))
 assert(Number.isFinite(glow))
}
console.log('Sky transitions and overlay contrast passed')

// Exercise the shader shipped in Three's distribution, where comments are stripped.
import * as T from 'three'
import {createFlatColour} from '../src/flatColour.js'
const flat=createFlatColour()
const mesh=new T.Mesh(new T.BoxGeometry())
mesh.geometry.setAttribute('color',new T.Float32BufferAttribute([.6,.5,.4],3))
mesh.userData.upholstery='sofa'
const source=new T.MeshLambertMaterial({map:new T.Texture()})
const fabric=flat.material(mesh,source)
assert.ok(fabric.vertexColors)
assert.equal(fabric.map,null)
const shader={...T.ShaderLib.lambert,uniforms:{}}
fabric.onBeforeCompile(shader)
assert.match(shader.fragmentShader,/getShadowMask\(\)/)
assert.doesNotMatch(shader.fragmentShader,/lights_fragment_begin/)
flat.update(new T.Color(0xffeecc),new T.Color(0x222222),{saturation:0,paperMix:.4,contrast:1,artwork:false})
assert.equal(shader.uniforms.saturation.value,0)
assert.equal(shader.uniforms.sheet.value.getHex(),0xffeecc)
source.defines={PRINT:1}
const print=flat.material(mesh,source)
assert.equal(print.map,source.map)
assert.equal(print.vertexColors,false)

import {createTonal} from '../src/tonal.js'
const tones=createTonal()
const tonalShader={...T.ShaderLib.lambert,uniforms:{}}
const tonalPrint=tones.material(source)
assert.equal(tonalPrint.map,source.map)
tonalPrint.onBeforeCompile(tonalShader)
assert.match(tonalShader.fragmentShader,/getShadowMask\(\)/)
assert.match(tonalShader.fragmentShader,/getPointLightInfo/)
assert.doesNotMatch(tonalShader.fragmentShader,/lights_fragment_begin/)
delete source.defines.PRINT
const sculpture=tones.material(source)
assert.equal(sculpture.map,null)
assert.equal(sculpture.vertexColors,false)
const paper=new T.Color(0xf1f0ea),blue=new T.Color(0x2346a0)
tones.update(paper,blue,{stepsInk:5,depthInk:.7})
assert.equal(tonalShader.uniforms.stepsInk.value,5)
assert.equal(tonalShader.uniforms.depthInk.value,.7)
assert.ok(tonalShader.uniforms.pigment.value.equals(blue))
assert.ok(tonalShader.uniforms.sheet.value.equals(paper))

import {area,side,interval,statistics} from '../src/sunGrid.js'
assert.equal(interval(545,570,540),10)
assert.equal(interval(545,570,570),0)
assert.deepEqual(statistics([0,179,180,240],[1,2,3]),[4,200/3])

// A floating square shades the centre of the floor. Reverse the sun to
// move the shadow, then narrow the window without sending geometry again.
globalThis.self={}
let result
globalThis.postMessage=msg=>{if(msg.pixels)result=msg}
await import('../src/sunWorker.js')
const direction=[.6,.8,0],other=[-.6,.8,0]
const centre=area/2+side/2
const run=data=>self.onmessage({data:{start:0,end:30,auto:true,...data}})
run({geometry:new Float32Array([0,0,-1, 2,0,-1, 2,0,1, 0,0,-1, 2,0,1, 0,0,1]),
 floor:new Uint8Array(area),directions:[[0,direction],[15,other]]})
assert.equal(result.minutes,30)
assert.equal(result.pixels[centre],128)
assert.equal(result.pixels[centre-60],255)
run({auto:false})
assert.equal(result.pixels[centre],8)
run({auto:false,end:15})
assert.equal(result.pixels[centre-60],8)
run({start:5,end:15})
assert.equal(result.minutes,10)
assert.equal(result.pixels[centre],0)
run({instant:other})
assert.equal(result.pixels[centre],255)
run({instant:[]})
assert.equal(result.pixels[centre],0)
console.log('Sun Study occlusion, intervals, cached windows and instant sun passed')

import {condition,forecast,endpoint} from '../src/weather.js'
const query=new URL(endpoint).searchParams
assert.equal(query.get('latitude'),'52.36')
assert.equal(query.get('longitude'),'4.93')
assert.equal(condition(61),'Rain')
assert.equal(condition(86),'Snow')
assert.equal(condition(95),'Thunderstorm')
// Amsterdam has two 02:00 hours on the last Sunday in October.
const first=Date.parse('2027-10-31T02:00:00+02:00')
const hours={time:[first/1000,first/1000+3600],temperature_2m:[0,1],weather_code:[45,3]}
assert.equal(forecast(hours,first+3599999).temperature_2m,0)
assert.equal(forecast(hours,first+3600000).temperature_2m,1)
assert.equal(forecast(hours,first+7200000),null)
console.log('Rounded weather coordinates, codes and forecast clock passed')
