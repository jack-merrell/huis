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
