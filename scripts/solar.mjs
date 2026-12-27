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
