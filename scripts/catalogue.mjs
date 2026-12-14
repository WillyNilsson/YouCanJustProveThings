import { library, catalogue } from '../lib/library.mjs'
import { mkdirSync, writeFileSync, existsSync } from 'node:fs'
import { check } from '../lib/record.mjs'
import { execFileSync } from 'node:child_process'
const {rows}=library()
const revision=process.env.GITHUB_SHA || execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim()
check(/^[0-9a-f]{40}$/.test(revision),'Bad source revision.')
const doc=catalogue(rows,revision)
const dir='.library'
check(!existsSync(dir),'Build in a clean checkout, with no existing .library directory.')
for(const path of ['records','topics','related']) mkdirSync(dir+'/'+path,{recursive:true})
const save=(path,data)=>writeFileSync(dir+'/'+path+'.json', JSON.stringify(data)+'\n')
const byTag=new Map(),edges=new Map(rows.map(r=>[r.id,[]]))
const people=new Map()
for(const x of doc.records) {
  for(const tag of x.tags) {
    if(!byTag.has(tag)) byTag.set(tag,[])
    byTag.get(tag).push(x)
  }
  const key=x.github.toLowerCase()
  if(!people.has(key)) people.set(key,{name:x.name,github:x.github,records:[]})
  people.get(key).records.push(x.id)
  for(const link of x.links) {
    const [kind,to]=link.split(':')
    if(!edges.has(to)) continue
    const edge={from:x.id,kind,to}
    edges.get(x.id).push(edge)
    edges.get(to).push(edge)
  }
}
for(const r of rows) {
  save('records/'+r.id,r)
  save('related/'+r.id,{trust:doc.trust,edges:edges.get(r.id)})
}
for(const [tag,records] of byTag) save('topics/'+tag,{...doc,records})
save('contributors',{trust:doc.trust,revision,people:[...people.values()]})
save('index',doc)
save('start',{...doc,topics:[...byTag.keys()].sort(),records:doc.records.slice(0,12)})
console.log('Indexed '+rows.length+' public records at '+revision)
