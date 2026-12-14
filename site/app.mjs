import { parse, validate, checkNew, statuses, validId } from './record.mjs'

const $=selector=>document.querySelector(selector)
const repo='https://github.com/WillyNilsson/YouCanJustProveThings'
const hosted='https://youcanjustprovethings.willynilsson.chatgpt.site'
const prompt=$('#prompt'), view=$('#view'), search=$('#searchbar input')
const start=['capacity-two-spreads','one-condition-missing','golden-channel','prescribing-the-field','oscillators-outside-the-square','one-cell-error']
let records=[],people=[],byId=new Map(),mode='research',ready=false,error=false,serial=0
let downloadURL,formState,shown=30,clock

function elem(type,text,css) {
  const x=document.createElement(type)
  if(text!==undefined) x.textContent=text
  if(css) x.className=css
  return x
}
function anchor(label,url,css) {
  const a=elem('a',label,css)
  a.href=url
  if(!url.startsWith('#')) a.rel='noopener noreferrer nofollow'
  return a
}
function person(x) { return anchor(x.name,'#person/'+x.github.toLowerCase()) }
function status(s) { return Object.hasOwn(statuses,s) ? statuses[s] : 'Unclassified' }
async function get(path) {
  const r=await fetch(path,{credentials:'omit',redirect:'error',signal:AbortSignal.timeout(15000)})
  if(!r.ok) throw new Error()
  return r.json()
}
async function copy(text,node) {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    if(node.select) node.select()
    else {
      const selection=getSelection(), range=document.createRange()
      range.selectNodeContents(node)
      selection.removeAllRanges()
      selection.addRange(range)
    }
    try { return document.execCommand('copy') } catch { return false }
  }
}
// Copy only a project-controlled URL. The hosted origin works before DNS is ready.
const url=$('#prompt a')
const protocolHost=['youcanjustprovethings.com','127.0.0.1','localhost'].includes(location.hostname)
  ?'youcanjustprovethings.com':new URL(hosted).hostname
url.replaceChildren('https://',document.createElement('wbr'))
for(const part of protocolHost.split('.')) {
  if(url.textContent!=='https://') url.append('.',document.createElement('wbr'))
  url.append(part)
}
url.append('/',document.createElement('wbr'),'research.txt')
$('.copy').onclick=async()=>{
  const ok=await copy(prompt.textContent,prompt)
  $('.copy').classList.toggle('done',ok)
  $('#feedback').textContent=ok?'Copied':'Select the prompt and copy it manually.'
  clearTimeout(clock)
  clock=setTimeout(()=>{$('.copy').classList.remove('done');$('#feedback').textContent=''},2600)
}

function wall() {
  const wrap=$('#wall')
  wrap.replaceChildren()
  if(people.length<2) return
  const area=wrap.getBoundingClientRect()
  const reserved=[$('#origin'),$('.composer')].map(e=>e.getBoundingClientRect())
  const pad=reserved[0].left-area.left
  const w=area.width-pad*2, h=area.height-pad*2
  const cols=Math.max(1,Math.floor(w/194)), rows=Math.floor(h/61)
  const slots=[]
  for(let i=0;i<rows;i++) for(let j=0;j<cols;j++){
    const x=pad+j*w/cols,y=pad+i*h/rows,width=w/cols-16
    if(reserved.some(box=>x+width>box.left-area.left-24 && x<box.right-area.left+24 &&
      y+46>box.top-area.top-24 && y<box.bottom-area.top+24)) continue
    slots.push({x,y,width})
  }
  const names=people.filter(p=>p.github.toLowerCase()!=='willynilsson')
  const count=Math.min(names.length,slots.length)
  for(let i=0;i<count;i++){
    const s=slots[Math.floor((i+.5)*slots.length/count)]
    const p=names[(i+offset)%names.length],a=person(p)
    a.title=p.name
    Object.assign(a.style,{left:s.x+'px',top:s.y+'px',maxWidth:s.width+'px'})
    wrap.append(a)
  }
}
const offset=crypto.getRandomValues(new Uint32Array(1))[0]
new ResizeObserver(wall).observe($('#begin'))
document.fonts.ready.then(wall)

function displayList() {
  view.replaceChildren()
  if(!ready) {
    if(error) {
      const notice=elem('p','The index is temporarily unavailable. ','notice')
      notice.append(anchor('Browse the public records on GitHub.',repo+'/tree/main/submissions'))
      view.append(notice)
    } else view.append(elem('p','Loading research…','notice'))
    return
  }
  const q=search.value.normalize('NFKC').toLowerCase().trim()
  const has=x=>x.normalize('NFKC').toLowerCase().includes(q)
  if(mode==='contributors') {
    const matches=people.filter(p=>has(p.name+' '+p.github))
    const list=elem('div',undefined,'people')
    for(const p of matches.slice(0,shown)) list.append(person(p))
    view.append(list)
    if(!matches.length) view.append(elem('p','No contributors found. Try a name or GitHub login.','notice'))
    more(matches.length)
    return
  }
  let matches=records
  if(mode==='person') {
    const p=people.find(p=>p.github.toLowerCase()===location.hash.split('/')[1])
    if(!p) {view.append(elem('p','Contributor unavailable.','notice'));return}
    const title=elem('h2',p.name,'person')
    const line=elem('p',undefined,'notice')
    line.append(anchor('@'+p.github,'https://github.com/'+p.github),' · ',anchor('All contributors','#contributors'))
    view.append(title,line)
    matches=matches.filter(r=>r.github.toLowerCase()===p.github.toLowerCase())
  } else matches=records.filter(r=>has([r.id,r.title,r.summary,r.name,r.github,r.status,status(r.status),...r.tags].join(' ')))
  if(!matches.length) view.append(elem('p','No matching research. Try a different topic, name or ID.','notice'))
  for(const r of matches.slice(0,shown)) {
    const a=anchor('','#record/'+r.id,'row')
    a.append(elem(mode==='person'?'h3':'h2',r.title),elem('p',r.summary),elem('span',status(r.status),'metadata'))
    view.append(a)
  }
  more(matches.length)
}
function more(count) {
  if(count<=shown) return
  const b=elem('button','Show more','action')
  b.onclick=()=>{shown+=30;displayList()}
  view.append(b)
}
const backward={'builds-on':'Built on by','inspired-by':'Inspired','uses':'Used by','corrects':'Correction','refutes':'Refutation','verifies':'Verification','replicates':'Replication','improves':'Improvement','questions':'Questioned by'}
async function detail(id,token) {
  view.replaceChildren(elem('p','Opening record…','notice'))
  try {
    if(!validId(id)) throw new Error()
    const r=validate(await get('/records/'+id+'.json'))
    if(token!==serial || r.id!==id) return
    const a=elem('article'),who=elem('p',undefined,'metadata')
    who.append(person(r),' · '+status(r.status)+' · '+r.id)
    a.append(elem('h2',r.title),who,elem('p',r.summary,'intro'))
    const rel=elem('ul')
    const add=(verb,target)=>{
      const x=byId.get(target), item=elem('li',verb+' · ')
      item.append(x?anchor(x.title,'#record/'+target):'Record unavailable')
      rel.append(item)
    }
    for(const row of records) for(const l of row.links) {
      const [k,t]=l.split(':')
      if(t===r.id) add(backward[k],row.id)
    }
    for(const l of r.links) {
      const [kind,t]=l.split(':')
      add(kind[0].toUpperCase()+kind.slice(1).replaceAll('-',' '),t)
    }
    if(rel.children.length) a.append(elem('h3','Connected research'),rel)
    if(error) a.append(elem('p','The index is unavailable. Check GitHub for responses and corrections.'))
    for(const [label,key] of [['The work','research'],['Evidence','evidence'],['Limits','limitations'],['Where to go next','next']]) {
      a.append(elem('h3',label),elem('p',r[key]))
    }
    const credits=elem('p')
    credits.append(person(r),' · '+r.human)
    a.append(elem('h3','Who did what'),credits)
    for(const ai of r.ai) a.append(elem('p',ai))
    if(r.sources.length) {
      a.append(elem('h3','Sources'))
      const ul=elem('ul')
      for(const src of r.sources) {
        const url=new URL(src), li=elem('li')
        const link=anchor(url.hostname+' · '+url.pathname.split('/').filter(Boolean).slice(-1).join('')+url.hash,url.href)
        link.title=url.href
        li.append(link)
        ul.append(li)
      }
      a.append(ul)
    }
    const meta=elem('p',undefined,'metadata')
    meta.append(anchor('CC BY 4.0','https://creativecommons.org/licenses/by/4.0/'),' · ',anchor('JSON','/records/'+r.id+'.json'),' · ',anchor('Submit a follow-up','#submit'),' · ',anchor('All research','#research'))
    a.append(meta)
    view.replaceChildren(a)
  } catch {
    if(token===serial) view.replaceChildren(elem('p','This record is unavailable. It may have been withdrawn.','notice'),anchor('All research','#research'))
  }
}

function draftText() {
  return $('#draft').value.trim().replace(/^\x60\x60\x60(?:json)?\s*\n([\s\S]*)\n\x60\x60\x60$/i,'$1').trim()
}
function submitView() {
  const form=$('form'),draft=$('#draft'),name=$('#display'),login=$('#login'),permission=$('#rights')
  const result=$('#result'),handoff=$('#handoff')
  if(formState) {draft.value=formState.draft; name.value=formState.name;login.value=formState.github}
  function changed(event) {
    handoff.hidden=true
    result.textContent=''
    $('#copyfile').textContent='Copy file'
    if(event.target!==permission) permission.checked=false
    if(event.target===draft) {
      try {
        const r=parse(draftText())
        name.value=typeof r.name==='string'?r.name:''
        login.value=typeof r.github==='string'?r.github:''
      } catch {}
    }
    formState={draft:draft.value,name:name.value,github:login.value}
  }
  form.oninput=changed
  form.onsubmit=event=>{
    event.preventDefault()
    handoff.hidden=true
    try {
      const r=parse(draftText())
      r.github=login.value.trim().replace(/^@/,'')
      r.name=name.value.trim()
      r.permission=permission.checked
      const text=JSON.stringify(r,null,2)+'\n'
      validate(parse(text))
      if(!ready) throw new Error('The index is unavailable. Please try again before sending.')
      checkNew(r,records)
      const filename='submissions/'+r.id+'.json'
      $('#ready').value=text
      $('#openfile').href=repo+'/new/main?filename='+encodeURIComponent(filename)
      if(downloadURL) URL.revokeObjectURL(downloadURL)
      downloadURL=URL.createObjectURL(new Blob([text],{type:'application/json'}))
      $('#download').href=downloadURL
      $('#download').download=r.id+'.json'
      handoff.hidden=false
      result.textContent='Structure checked. Review the final text for '+filename+'. Nothing has been sent.'
      $('#copyfile').onclick=async()=>{
        const ok=await copy(text,$('#ready'))
        $('#copyfile').textContent=ok?'Copied':'Select and copy the file above'
      }
    } catch (e) { result.textContent=e.message }
    result.scrollIntoView({block:'nearest'})
  }
}
function route(scroll=true) {
  const token=++serial
  const [to,arg]=location.hash.slice(1).split('/')
  mode=['research','contributors','person','record','method','submit','about'].includes(to)?to:'research'
  const section=mode==='person'?'contributors':mode==='record'?'research':mode
  for(const a of document.querySelectorAll('nav a')) {
    if(a.hash==='#'+section) a.setAttribute('aria-current','page')
    else a.removeAttribute('aria-current')
  }
  if(downloadURL) {URL.revokeObjectURL(downloadURL);downloadURL=undefined}
  search.value=''
  shown=30
  $('#searchbar').hidden=!['research','contributors'].includes(mode)
  search.setAttribute('aria-label','Search '+mode)
  if(['submit','method','about'].includes(mode)) {
    view.replaceChildren($('#'+mode).content.cloneNode(true))
    if(mode==='submit') submitView()
  } else if(mode==='record') detail(arg,token)
  else displayList()
  if(scroll) {
    const target=(!to||to==='begin')?$('#begin'):$('#explore')
    target.scrollIntoView({block:'start'})
    if(target.id==='explore') $('#title').focus({preventScroll:true})
  }
}
search.oninput=()=>{shown=30;displayList()}
window.addEventListener('hashchange',()=>route())
document.addEventListener('click',e=>{
  const a=e.target.closest('a')
  if(a && a.hash && a.hash===location.hash && a.origin===location.origin) {e.preventDefault();route()}
})
route(Boolean(location.hash))
get('/registry.json').then(doc=>{
  const peopleByLogin=new Map()
  records=doc.records
  const rank=r=>start.includes(r.id)?start.indexOf(r.id):start.length
  records.sort((a,b)=>rank(a)-rank(b)||a.title.localeCompare(b.title))
  for(const r of records) {
    byId.set(r.id,r)
    peopleByLogin.set(r.github.toLowerCase(),{name:r.name,github:r.github})
  }
  people=[...peopleByLogin.values()].sort((a,b)=>a.name.localeCompare(b.name))
  ready=true
  wall()
}).catch(()=>{error=true}).finally(()=>{
  if(['research','contributors','person'].includes(mode)) displayList()
  if(mode==='record') detail(location.hash.split('/')[1],++serial)
})
