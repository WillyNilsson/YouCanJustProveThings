import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync, mkdtempSync, writeFileSync, mkdirSync, rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {library, catalogue} from '../lib/library.mjs'
import {checkNew, parse, validate, maxBytes, recordSource} from '../lib/record.mjs'
import {inspect,resolveSubmission} from '../lib/boundary.mjs'
import '../scripts/build.mjs'
import '../checks/participation.mjs'
const {handle}=await import('../dist/server/index.js')

test('record-only links resolve to the indexed commit, including non-production snapshots',()=>{
  const sha='a'.repeat(40)
  assert.equal(recordSource('example-record',sha),'https://github.com/WillyNilsson/YouCanJustProveThings/blob/'+sha+'/submissions/example-record.json')
  assert.throws(()=>recordSource('example-record','unknown/branch'))
  assert.throws(()=>recordSource('../readme',sha))
})

function forkEvent(branch='patch-1') {
  const repo='ExampleOwner/Example', base='a'.repeat(40)
  const source={id:1234,full_name:'Contributor/Example'}
  const trigger={head_branch:branch,head_sha:'b'.repeat(40),head_repository:source,conclusion:'success',pull_requests:[]}
  const pr={number:2,state:'open',user:{login:'Contributor'},changed_files:1,
    base:{ref:'main',repo:{full_name:repo},sha:base},
    head:{ref:branch,sha:trigger.head_sha,repo:source}}
  return {repo,base,trigger,pr}
}
test('a first-time fork resolves with empty workflow associations and a branch containing a slash',async()=>{
  const f=forkEvent('research/topic-one')
  const paths=[]
  const current=await resolveSubmission({...f,read:async path=>{
    paths.push(path)
    if(path==='pulls/2') return f.pr
    return [f.pr]
  }})
  assert.equal(current.user.login,'Contributor')
  assert.deepEqual(paths,['pulls?state=open&base=main&head=Contributor%3Aresearch%2Ftopic-one&per_page=100','pulls/2'])
})
test('the PR lookup rejects missing, ambiguous, changed or cross-repository matches',async()=>{
  const f=forkEvent()
  for(const list of [[],[f.pr,f.pr]]) await assert.rejects(resolveSubmission({...f,read:async()=>list}))
  for(const change of [
    p=>p.head.repo.id++,p=>p.head.repo=null,p=>p.head.repo.full_name='Another/Example',
    p=>p.head.ref='patch-2',p=>p.head.sha='c'.repeat(40),p=>p.base.sha='c'.repeat(40),
    p=>p.base.ref='other',p=>p.base.repo.full_name='Unrelated/Example',p=>p.state='closed',
    p=>p.number++,p=>p.changed_files++,p=>p.user=null
  ]) {
    const changed=structuredClone(f.pr)
    change(changed)
    await assert.rejects(resolveSubmission({...f,read:async path=>path==='pulls/2'?changed:[f.pr]}))
  }
})
const fixture={
  version:1,id:'sample-record',title:'Testing a record',summary:'A self-contained test of the validator.',
  status:'method',tags:['checking'],research:'Write a minimal record and compare the results across all three validation paths.',
  evidence:'One valid fixture and one malformed fixture should give different outcomes.',
  limitations:'Local fixtures only.',next:'Do the same checks apply in CI?',sources:[],links:[],
  name:'Test User',github:'test-user',human:'Designed the test.',ai:['Codex — implemented tests'],
  permission:true,license:'CC-BY-4.0'
}
const data={...fixture,id:'second-record',links:['uses:sample-record']}
const rows=[fixture,data], document=catalogue(rows,'0'.repeat(40))
const read=async p=>p.endsWith('index.json')?JSON.stringify(document):JSON.stringify(rows.find(r=>p.endsWith('/'+r.id+'.json')))
const request=(path,source=read,method='GET')=>handle(new Request('https://localhost'+path,{method}),source)
test('accepted collection and local draft rules',()=>{
  library()
  assert.equal(validate(parse(JSON.stringify(fixture))).id,fixture.id)
  assert.equal(checkNew(data,[fixture],'Test-User').id,data.id)
})
test('rejects unknown, duplicate, nested and confusing fields',()=>{
  for(const s of ['{}','{"x":1,"\\u0078":2}','{"ok":{"no":1}}', 'null', '[]',
    JSON.stringify({...fixture,__extra:'not allowed'}),JSON.stringify({...fixture,title:'a\u202ebcdefg'}),
    JSON.stringify({...fixture,title:'hi\u0000there'}),JSON.stringify({...fixture,research:'∞'.repeat(15000)})])
    assert.throws(()=>validate(parse(s)))
})
test('rejects false consent, fake roles, unknown labels, hidden links and path ambiguity',()=>{
  for(const bad of [{permission:false},{license:'unknown'},{status:'accepted'},{status:'toString'},
      {id:'../elsewhere'},{name:'<a>test</a>'},{github:'a/b'},{links:['uses:sample-record']},
      {ai:['A model']},{sources:['javascript:void(0)']},{sources:['https://example.com@evil.org/x']},
      {sources:['https://example.com\\@evil.org/x']},{status:'formal-proof'},{status:'refutation'}])
    assert.throws(()=>validate({...fixture,...bad}))
})
test('attribution, link integrity and quarantined identities',()=>{
  assert.throws(()=>checkNew(fixture,[],'other'))
  assert.throws(()=>checkNew(fixture,[fixture]))
  assert.throws(()=>checkNew(data,[]))
  assert.throws(()=>checkNew(data,[fixture],data.github,['sample-record']))
  assert.throws(()=>checkNew({...data,name:'Duplicate'},[fixture]))
  assert.throws(()=>checkNew({...data,github:'impostor'},[fixture]))
})
test('quarantine removes bad contents from the public index even before parsing',()=>{
  const dir=mkdtempSync(join(tmpdir(),'ycjpt-'))
  try{
    mkdirSync(join(dir,'submissions'))
    writeFileSync(join(dir,'submissions',data.id+'.json'),JSON.stringify(data))
    writeFileSync(join(dir,'submissions',fixture.id+'.json'),'unreadable')
    writeFileSync(join(dir,'quarantine.json'),JSON.stringify([fixture.id]))
    assert.deepEqual(library(dir).rows,[data])
  } finally {rmSync(dir,{recursive:true})}
})
function scenario() {
  const sha=x=>x.repeat(40), base=sha('a'),head=sha('b')
  const bytes=Buffer.from(JSON.stringify(fixture))
  const id=createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex')
  const item={path:'sample-record.json',mode:'100644',type:'blob',size:bytes.length,sha:id}
  const tree=entries=>({tree:entries,truncated:false})
  const root=key=>tree([{path:'research.txt',mode:'100644',type:'blob',sha:sha('c')},{path:'submissions',mode:'040000',type:'tree',sha:sha(key)}])
  const entries={[base]:root('d'),[head]:root('e'),[sha('d')]:tree([]),[sha('e')]:tree([item]),
    [id]:{encoding:'base64',size:bytes.length,content:bytes.toString('base64')}}
  const api=async path=>entries[path.split('/').pop()]
  const run=()=>inspect({read:api,base,head,login:'test-user',rows:[],held:[]})
  return {run,item,root:entries[head],dir:entries[sha('e')],blob:entries[id]}
}
test('exactly one regular blob at a new path is accepted',async()=>{
  assert.equal((await scenario().run()).id,fixture.id)
})
test('blocks a changed protocol, workflow, hidden extra file, incomplete tree, executable, symlink, oversized and mismatched blob',async()=>{
  for(const change of [s=>s.root.tree[0].sha='f'.repeat(40),s=>s.root.tree.push({path:'.github'}),
    s=>s.dir.tree.push({path:'other.json'}),s=>s.root.truncated=true,s=>s.item.mode='100755',
    s=>s.item.mode='120000',s=>s.item.size=maxBytes+1,s=>s.blob.content='x'+s.blob.content.slice(1)]){
    const s=scenario()
    change(s)
    await assert.rejects(s.run)
  }
})
test('public protocol with a reviewed offline fallback and narrow read paths',async()=>{
  const r=await request('/research.txt',async p=>{assert.equal(p,'main/research.txt');throw Error('offline')})
  assert.match(r.headers.get('Content-Type'),/^text\/plain/)
  assert.equal(await r.text(),readFileSync('research.txt','utf8').replace(/\r\n/g,'\n'))
  assert.equal((await request('/records/sample-record.json',read,'POST')).status,405)
  assert.equal((await request('/.github/workflows/library.yml')).status,404)
  assert.equal((await request('/records/missing-file.json')).status,404)
  assert.equal((await request('/records/sample-record.json',async()=>{throw Error()})).status,503)
  const bad=async p=>p.endsWith('index.json')?read(p):JSON.stringify({...fixture,title:'Changed data'})
  assert.equal((await request('/records/sample-record.json',bad)).status,503)
})
test('search, attribution, digests and bidirectional references',async()=>{
  assert.equal((await (await request('/index.json?q=chECkIng')).json()).total,2)
  assert.equal((await (await request('/contributors.json')).json()).people.length,1)
  assert.equal((await (await request('/records/sample-record.json')).json()).id,fixture.id)
  assert.equal((await request('/index.json?page=-1')).status,400)
  for(const r of rows) assert.equal((await (await request('/related/'+r.id+'.json')).json()).edges[0].from,data.id)
})
test('markup is data only, site scripts are local, search is paged at scale',async()=>{
  assert.doesNotMatch(readFileSync('site/app.mjs','utf8'),/innerHTML|insertAdjacentHTML|eval\(/)
  assert.match((await request('/')).headers.get('Content-Security-Policy'),/script-src 'self'/)
  const large=catalogue(Array.from({length:5000},(_,i)=>({...fixture,id:'record-'+i,github:'github-'+i,name:'Test '+i})),'f'.repeat(40))
  const mock=async()=>JSON.stringify(large)
  const page=await (await request('/index.json?page=167',mock)).json()
  assert.equal(page.total,5000)
  assert.equal(page.records.length,20)
  assert.equal((await (await request('/contributors.json',mock)).json()).people.length,5000)
})
