import './scripts/check-model.mjs'
import {statSync} from 'node:fs'

export default {
 define:{__MODEL_BYTES__:statSync('public/model.json').size}
}
