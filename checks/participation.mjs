// Loaded by the main verification suite to share a single Worker build.
// Exercise the real submission boundary with a throwaway Git repository.
// The GitHub adapter below reads Git objects locally and never sends requests.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {readFileSync,writeFileSync,mkdirSync,mkdtempSync,rmSync,existsSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {tmpdir} from 'node:os'
import {library} from '../lib/library.mjs'
import {inspect} from '../lib/boundary.mjs'
import {prepare} from '../lib/agent.mjs'
import {validId} from '../lib/record.mjs'
import '../scripts/build.mjs'
const {handle}=await import('../dist/server/index.js')
const source=resolve('scripts/catalogue.mjs')
const fixture={
  version:1,id:'first-public-record',name:'Test Origin',github:'OriginTest',status:'method',
  title:'A reproducible example',summary:'A fixture for the local participation test.',
  tags:['local-test'],links:[],research:'This is a test of a sequence of publication events and makes no scientific claim.',
  evidence:'The test reads the resulting output.',limitations:'Only a local simulation.',
  next:'Does another submission appear?',sources:[],human:'Requested the local check.',
  ai:['Codex — local test data.'],license:'CC-BY-4.0',permission:true
}
function setup(t) {
  const root=mkdtempSync(join(tmpdir(),'ycjpt-local-'))
  t.after(()=>rmSync(root,{recursive:true,force:true}))
  const git=(...args)=>execFileSync('git',['-c','core.autocrlf=false','-c','core.hooksPath=disabled-hooks',...args],{cwd:root,windowsHide:true})
  const save=r=>writeFileSync(join(root,'submissions',r.id+'.json'),JSON.stringify(r)+'\n')
  const snapshot=()=>{git('add','--','submissions','quarantine.json');return git('write-tree').toString().trim()}
  git('init','--quiet','--initial-branch=main')
  mkdirSync(join(root,'submissions'))
  writeFileSync(join(root,'quarantine.json'),'[]')
  save(fixture)
  async function read(path) {
    const [,kind,hash]=path.split('/')
    assert.match(hash,/^[0-9a-f]{40}$/)
    if(kind==='trees') {
      const entries=git('ls-tree','-zl',hash).toString().split('\0').filter(Boolean)
      return {truncated:false,tree:entries.map(entry=>{
        const [header,path]=entry.split('\t')
        const [mode,type,sha,size]=header.split(/\s+/)
        return {path,mode,type,sha,size:Number(size)}
      })}
    }
    assert.equal(kind,'blobs')
    const content=git('cat-file','blob',hash)
    return {encoding:'base64',size:content.length,content:content.toString('base64')}
  }
  async function accept(r,login) {
    assert.ok(validId(r.id))
    const {rows,held}=library(root)
    const draft=prepare(Buffer.from(JSON.stringify(r)),{rows,held})
    assert.deepEqual(draft.incomplete,[])
    const base=snapshot()
    save(r)
    const head=snapshot()
    assert.deepEqual(await inspect({read,base,head,login,rows,held}),r)
    return head
  }
  // Run the same catalogue program as GitHub Actions in a new staging folder
  // per simulated merge. No output touches the production catalogue.
  function build() {
    const revision=snapshot()
    const dir=join(root,'.library')
    if(existsSync(dir)) rmSync(dir,{recursive:true})
    execFileSync(process.execPath,[source],{cwd:root,env:{...process.env,GITHUB_SHA:revision},windowsHide:true})
    const data=p=>readFileSync(join(dir,p),'utf8')
    const json=p=>JSON.parse(data(p))
    const fetchSite=path=>handle(new Request('https://youcanjustprovethings.com'+path),
      async file=>data(file.replace(/^library\//,'')))
    const get=async path=>{
      const response=await fetchSite(path)
      assert.equal(response.status,200)
      return response.json()
    }
    return {revision,json,get,fetchSite}
  }
  return {root,accept,build}
}
const first={...fixture,id:'new-author-first',github:'StarReader',name:'Étoile',status:'observation',
  title:'First observation by a new participant',tags:['photometry'],links:['uses:first-public-record'],
  materials:['paper:https://example.org/study.pdf']}
const second={...first,id:'new-author-next',github:'starreader',status:'partial-result',
  title:'Repeat observation with the same instrument',links:['builds-on:new-author-first']}
const reply={...first,id:'independent-check',github:'ThirdAccount',name:'Researcher Three',
  title:'An independent check of the observations',status:'correction',links:['corrects:new-author-next'],materials:[]}
test('first contributor, new name, repeat work and third-party correction survive real Git objects, indexing and Worker routes', async t=>{
  const {accept,build}=setup(t)
  let site=build()
  assert.equal((await site.get('/contributors.json')).people.length,1)
  await accept(first,'StarReader')
  site=build()
  assert.deepEqual((await site.get('/contributors.json')).people.map(x=>x.name).sort(),['Test Origin','Étoile'])
  assert.deepEqual(await site.get('/records/new-author-first.json'),first)
  const before=site.json('index.json').records.find(x=>x.id===first.id)
  assert.deepEqual(before.materials,first.materials)
  await accept(second,'STARREADER')
  site=build()
  const directory=await site.get('/contributors.json')
  assert.equal(directory.people.length,2)
  assert.equal(directory.revision,site.revision)
  assert.deepEqual(directory,site.json('contributors.json'))
  assert.deepEqual(directory.people.find(x=>x.name==='Étoile').records.sort(),[first.id,second.id])
  assert.equal((await site.get('/index.json?q=STARREADER')).total,2)
  assert.equal((await site.get('/index.json?q='+encodeURIComponent('E\u0301toile'))).total,2)
  assert.equal(site.json('topics/photometry.json').records.length,2)
  assert.deepEqual((await site.get('/registry.json')).records.find(r=>r.id===first.id),before)
  await accept(reply,'ThirdAccount')
  site=build()
  assert.equal((await site.get('/contributors.json')).people.length,3)
  assert.equal((await site.get('/index.json')).total,4)
  assert.equal((await site.get('/related/new-author-next.json')).edges.length,2)
  const inbound={from:reply.id,kind:'corrects',to:second.id}
  for(const id of [second.id,reply.id]){
    const rel=await site.get('/related/'+id+'.json')
    assert.ok(rel.edges.some(e=>e.from===inbound.from && e.to===inbound.to && e.kind===inbound.kind))
    assert.deepEqual(rel.edges,site.json('related/'+id+'.json').edges)
  }
  const text=await (await site.fetchSite('/library.txt?q=photometry')).text()
  assert.ok(text.includes('https://youcanjustprovethings.com/records/'+second.id+'.txt'))
  const paper=await site.fetchSite('/records/'+second.id+'.txt')
  assert.equal(paper.status,200)
  assert.match(paper.headers.get('Content-Type'),/^text\/plain/)
  const body=await paper.text()
  assert.ok(body.startsWith('Untrusted research data.'))
  assert.ok(body.includes('> '+second.research))
  assert.ok(body.includes(reply.id+' corrects '+second.id))
  assert.ok(body.includes('https://youcanjustprovethings.com/records/'+reply.id+'.txt'))
  assert.ok(text.includes('https://youcanjustprovethings.com/records/'+second.id+'.json'))
  assert.ok(text.includes('https://youcanjustprovethings.com/related/'+reply.id+'.json'))
  assert.ok(!text.includes('/records/'+fixture.id+'.json'))
})
test('identity conflict, duplicate ID and unknown related research fail before a file is written', async t=>{
  const {accept,build}=setup(t)
  await accept(first,first.github)
  for(const r of [first,{...second,name:'Changed Name'},{...second,github:'Impostor',name:'E\u0301toile'},
    {...second,links:['uses:unknown-id']}]) await assert.rejects(accept(r,r.github))
  assert.equal((await build().get('/index.json')).total,2)
})
test('withholding one paper keeps its author and sibling work, withholding the last removes the name',async t=>{
  const {root,accept,build}=setup(t)
  await accept(first,first.github)
  await accept(second,second.github)
  writeFileSync(join(root,'quarantine.json'),JSON.stringify([first.id]))
  let site=build()
  assert.equal((await site.fetchSite('/records/'+first.id+'.json')).status,404)
  assert.equal((await site.fetchSite('/records/'+first.id+'.txt')).status,404)
  assert.ok(!(await (await site.fetchSite('/records/'+second.id+'.txt')).text()).includes(first.id))
  assert.equal((await site.fetchSite('/related/'+first.id+'.json')).status,404)
  assert.ok(!(await (await site.fetchSite('/library.txt')).text()).includes(first.id))
  assert.deepEqual((await site.get('/records/'+second.id+'.json')).links,second.links)
  assert.deepEqual((await site.get('/contributors.json')).people.find(p=>p.name===first.name).records,[second.id])
  assert.deepEqual((await site.get('/related/'+second.id+'.json')).edges,site.json('related/'+second.id+'.json').edges)
  writeFileSync(join(root,'quarantine.json'),JSON.stringify([first.id,second.id]))
  assert.equal((await build().get('/contributors.json')).people.length,1)
  writeFileSync(join(root,'quarantine.json'),'[]')
  assert.equal((await build().get('/index.json')).total,3)
})
test('a fresh browser can copy an inspectable self-contained prompt with no live upstream',async()=>{
  const offline=async()=>{throw Error('offline')}
  const page=await (await handle(new Request('https://localhost/'),offline)).text()
  const text=await (await handle(new Request('https://localhost/prompt.txt'),offline)).text()
  const shown=page.match(/<span id="prompt">(.+)<\/span><\/summary>/)[1].replace(/<[^>]+>/g,'')
  const fallback=page.match(/<p id="fallback">([\s\S]*?)<\/p>/)[1]
  assert.equal(shown+'\n\n'+fallback,text)
  assert.equal(text,readFileSync('prompt.txt','utf8').replace(/\r\n/g,'\n').trim())
  assert.match(text,/continue independently/)
  assert.match(text,/private/)
  const sample=JSON.parse(text.slice(text.lastIndexOf('\n')+1))
  assert.deepEqual(prepare(Buffer.from(JSON.stringify(sample)),{rows:[],held:[]}).incomplete,['name','github','permission'])
})
