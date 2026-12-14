import { mkdirSync, readFileSync, writeFileSync, copyFileSync } from 'node:fs'
import { library } from '../lib/library.mjs'
import { check } from '../lib/record.mjs'
const text=p=>readFileSync(p,'utf8').replace(/\r\n/g,'\n')
const manifest=JSON.parse(text('.openai/hosting.json'))
check(manifest.project_id && !manifest.static,'Expected a Sites Worker project.')
library()
const protocol=text('research.txt'), template=text('template.json')
check(protocol.includes(template.trim()),'Submission template and protocol differ.')
const prompt=text('prompt.txt').trim()
const split=prompt.indexOf('\n\n')
const page=text('site/index.html')
const opening=page.match(/<span id="prompt">(.+)<\/span><\/summary>/)?.[1]?.replace(/<[^>]*>/g,'')
check(split>0 && opening===prompt.slice(0,split) && page.includes('{{fallback}}'),'Prompt preview differs from the copied text.')
const fallback=prompt.slice(split+2).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const font=readFileSync('site/inter.woff2').toString('base64')
const assets={
  '/':[page.replace('{{fallback}}',()=>fallback),'text/html'],
  '/prompt.txt':[prompt,'text/plain'],
  '/style.css':[text('site/style.css'),'text/css'],
  '/app.mjs':[text('site/app.mjs'),'text/javascript'],
  '/record.mjs':[text('lib/record.mjs'),'text/javascript'],
  '/template.json':[template,'application/json'],
  '/robots.txt':['User-agent: *\nAllow: /\n','text/plain'],
  '/OFL.txt':[text('site/OFL.txt'),'text/plain']
}
const source=['const assets='+JSON.stringify(assets)+';',
              'const font='+JSON.stringify(font)+';',
              'const protocol='+JSON.stringify(protocol)+';',
              text('lib/record.mjs'),text('site/worker.mjs')].join('\n')
mkdirSync('dist/server',{recursive:true})
mkdirSync('dist/.openai',{recursive:true})
copyFileSync('.openai/hosting.json','dist/.openai/hosting.json')
writeFileSync('dist/server/index.js',source)
const {handle}=await import('../dist/server/index.js')
const offline=async()=>{throw new Error('offline')}
for(const [path,start] of [['/','<!doctype html>'],['/research.txt',protocol],['/app.mjs','import']]) {
  const res=await handle(new Request('https://localhost'+path),offline)
  check(res.ok && (await res.text()).startsWith(start),'Build check failed.')
}
console.log('Sites Worker built and checked ('+Buffer.byteLength(source)+' bytes).')
