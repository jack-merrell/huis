import {readFile} from 'node:fs/promises'
import {sharePage,snapshot} from '../src/social.js'

export default async function share(req,res){
 let view
 try{view=snapshot(req.query.view)}catch{return res.status(400).send('Invalid view link')}
 const html=await readFile('dist/index.html','utf8')
 res.setHeader('Content-Type','text/html; charset=utf-8')
 res.send(sharePage(html,view))
}
