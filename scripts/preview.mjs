import {createServer} from 'node:http'
import {readFileSync} from 'node:fs'
import {library, catalogue} from '../lib/library.mjs'
import './build.mjs'
import {statSync} from 'node:fs'
let {rows}=library()
let built,handle
async function read(path) {
  if(path==='main/research.txt') return readFileSync('research.txt','utf8')
  if(path==='library/index.json') return JSON.stringify(catalogue(rows,'0'.repeat(40)))
  const id=path.split('/').pop().split('.')[0]
  return JSON.stringify(rows.find(r=>r.id===id))
}
const origin='http://127.0.0.1:4179'
const server=createServer(async(req,res)=>{
  try {
    const time=statSync('dist/server/index.js').mtimeMs
    if(built!==time) {
      handle=(await import('../dist/server/index.js?rev='+time)).handle
      rows=library().rows
      built=time
    }
    const result=await handle(new Request(origin+req.url,{method:req.method}),read)
    res.writeHead(result.status,Object.fromEntries(result.headers))
    res.end(Buffer.from(await result.arrayBuffer()))
  } catch {res.writeHead(400);res.end()}
})
server.listen(4179,'127.0.0.1',()=>console.log(origin))
