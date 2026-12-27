import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'

const lock=JSON.parse(readFileSync('blender/model-lock.json','utf8'))
for(const path of ['blender/apartment.blend','blender/export_model.py','public/model.json','public/outside.json']){
 const actual=createHash('sha256').update(readFileSync(path)).digest('hex')
 if(actual!==lock[path])throw new Error(path+' changed. Regenerate the apartment model and its lock with blender/export_model.py.')
}
console.log('Verified Blender source and viewer export')
