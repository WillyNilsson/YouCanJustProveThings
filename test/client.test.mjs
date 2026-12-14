import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {prepare, publish, track, upstream} from '../lib/agent.mjs'
import {parse,validate} from '../lib/record.mjs'
import {readFileSync} from 'node:fs'

const record={...JSON.parse(readFileSync('template.json','utf8')),id:'fixture-title',title:'A local fixture',
  summary:'A dry test of the client without external effects.',tags:['testing'],
  research:'This research-shaped fixture only tests the code. It never leaves this process.',
  evidence:'Assertions over a mock transport.',limitations:'Only in memory.',next:'What if the fork already exists?',
  github:'ExampleHuman',name:'Example Human',human:'A hypothetical role',permission:true,
  materials:['repository:https://github.com/example/project']}
const draft=(r=record)=>prepare(Buffer.from(JSON.stringify(r)),{rows:[],held:[]})
function fake() {
  const calls=[]
  let open=false,tip,blob
  const sha='a'.repeat(40),next='b'.repeat(40)
  const pr={number:77,head:{sha:next,repo:{full_name:'ExampleHuman/YouCanJustProveThings'}},state:'open'}
  async function api(path,method='GET',body) {
    calls.push({path,method,body})
    if(path==='user') return {login:record.github}
    if(path.includes('/pulls?')) return open?[pr]:[]
    if(path.endsWith('/pulls/77')) return pr
    if(path.endsWith('/status')) return {statuses:[{context:'Research / structure',state:'success'}]}
    if(path.endsWith('git/ref/heads/main')) return {object:{sha}}
    if(path.endsWith('/YouCanJustProveThings')) return {fork:true,parent:{full_name:upstream},owner:{login:record.github},private:false}
    if(path.endsWith('/git/refs')) {tip=sha;return {object:{sha}}}
    if(path.includes('/git/ref/heads/') && tip) return {object:{sha:tip}}
    if(path.includes('/contents/') && method==='PUT') {
      const buf=Buffer.from(body.content,'base64')
      blob=createHash('sha1').update('blob '+buf.length+'\0').update(buf).digest('hex')
      tip=next
      return {commit:{sha:next}}
    }
    if(path.includes('/contents/') && open) return {sha:blob}
    if(path.includes('/compare/')) return {merge_base_commit:{sha},ahead_by:1,behind_by:0,
      files:[{filename:'submissions/'+record.id+'.json',sha:blob,status:'added'}]}
    if(path.endsWith('/pulls') && method==='POST') {open=true;return pr}
    throw Object.assign(new Error('Absent'),{status:404})
  }
  return {api,calls}
}
test('draft has no identity or permission and cannot post',async()=>{
  const {api,calls}=fake()
  const d=draft({...record,permission:false,name:'',github:''})
  assert.deepEqual(d.incomplete,['name','github','permission'])
  await assert.rejects(publish(api,d,d.sha256))
  assert.equal(calls.length,0)
})
test('unapproved and changed bytes never reach the network',async()=>{
  const {api,calls}=fake(),d=draft()
  await assert.rejects(publish(api,d,'a'.repeat(64)))
  d.bytes[1]=0
  await assert.rejects(publish(api,d,d.sha256))
  assert.equal(calls.length,0)
})
test('signed-in user must match, no owner override',async()=>{
  const {api,calls}=fake(),d=draft({...record,github:'AnotherUser'})
  await assert.rejects(publish(api,d,d.sha256))
  assert.deepEqual(calls.map(x=>x.path),['user'])
})
test('single-file proposal, receipt recovery and tracking with a mock API',async()=>{
  const {api,calls}=fake(),d=draft()
  const receipt=await publish(api,d,d.sha256)
  assert.equal(receipt.number,77)
  assert.deepEqual(await publish(api,d,d.sha256),receipt)
  assert.equal((await track(api,'77')).structure,'success')
  const writes=calls.filter(c=>c.method!=='GET')
  assert.deepEqual(writes.map(x=>x.method),['POST','PUT','POST'])
  assert.match(writes[1].path,/ExampleHuman\/YouCanJustProveThings\/contents\/submissions\/fixture-title.json$/)
  assert.equal(writes[2].body.base,'main')
  assert.ok(calls.every(c=>!c.path.includes('merge')))
})
test('a different diff blocks the PR, without overwriting a branch',async()=>{
  const {api,calls}=fake(),d=draft()
  await assert.rejects(publish((path,...args)=>path.includes('/compare/')?{}:api(path,...args),d,d.sha256))
  assert.ok(calls.every(c=>!c.path.endsWith('/pulls')))
})
test('only explicit HTTPS materials and a read-only site',()=>{
  for(const entry of ['data:file://local/x','paper:javascript:example','proof:https://name@example.org/file'])
    assert.throws(()=>validate(parse(JSON.stringify({...record,materials:[entry]}))))
  const html=readFileSync('site/index.html','utf8')
  assert.doesNotMatch(html,/<form|<nav|<footer|<h1|id="draft"/)
  assert.equal((html.match(/<input/g)||[]).length,1)
  assert.equal(html.match(/<span id="prompt">(.+)<\/span><\/summary>/)[1].replace(/<[^>]+>/g,''),'Read https://youcanjustprovethings.com/research.txt and begin.')
})
