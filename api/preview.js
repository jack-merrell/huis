import chromium from '@sparticuz/chromium'
import puppeteer from 'puppeteer-core'
import {origin,snapshot} from '../src/social.js'

export async function renderPreview(token,site=origin){
 const browser=await puppeteer.launch({
  args:[...chromium.args,'--enable-unsafe-swiftshader'],
  executablePath:await chromium.executablePath(),
  defaultViewport:{width:1200,height:630}
 })
 try{
  const page=await browser.newPage()
  await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}])
  // Request the static entry point directly. Never navigate to a user-supplied host.
  await page.goto(site+'/#view/'+token,{waitUntil:'domcontentloaded'})
  await page.waitForSelector('body:not(.loading)',{timeout:60000})
  if(!page.url().includes('#view/'))throw Error('View failed to restore')
  await page.addStyleTag({content:'#instrument,aside,footer,#openPanel,#stick,#prompt,#heatHUD,#studyScale{display:none!important}'})
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))))
  return Buffer.from(await page.screenshot({type:'jpeg',quality:88}))
 }finally{await browser.close()}
}
export default async function preview(req,res){
 let view
 try{view=snapshot(req.query.preview)}catch{return res.status(400).send('Invalid view link')}
 const image=await renderPreview(view.token)
 res.setHeader('Content-Type','image/jpeg')
 res.setHeader('Cache-Control','public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400')
 res.send(image)
}
