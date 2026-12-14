import { statuses, validId } from './record.mjs'

const $=selector=>document.querySelector(selector)
const repo='https://github.com/WillyNilsson/YouCanJustProveThings'
const prompt=$('#prompt'), view=$('#view'), search=$('#searchbar input')
const start=['golden-channel','oscillators-outside-the-square','one-cell-error','capacity-two-spreads']
let records=[],people=[],ready=false,error=false
let clock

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
function person(x) { return anchor(x.name,'#person/'+x.github.toLowerCase(),'author') }
function status(s) { return Object.hasOwn(statuses,s) ? statuses[s] : 'Unclassified' }
async function get(path) {
  const r=await fetch(path,{credentials:'omit',redirect:'error',signal:AbortSignal.timeout(15000)})
  if(!r.ok) throw new Error()
  return r.json()
}
async function copy(text) {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    const field=elem('textarea',undefined,'clip')
    field.value=text
    field.readOnly=true
    document.body.append(field)
    field.select()
    try { return document.execCommand('copy') } catch { return false }
    finally {field.remove();$('.copy').focus({preventScroll:true})}
  }
}
// The full canonical URL stays in the copied text even on narrow screens.
$('#prompt a').title=$('#prompt a').textContent
const full=$('#full-prompt')
const copyText=prompt.textContent+'\n\n'+$('#fallback').textContent
full.ontoggle=()=>{
  $('#wall').hidden=full.open
  if(!full.open) { fitPrompt(); wall() }
}
full.addEventListener('keydown',e=>{
  if(e.key==='Escape') { full.open=false;full.querySelector('summary').focus() }
})
function fitPrompt() {
  // A short label on phones, with exactly the same full URL on the clipboard.
  const box=$('.composer')
  box.classList.remove('short')
  const line=full.querySelector('summary')
  if(line.scrollWidth>line.clientWidth+1) box.classList.add('short')
}
new ResizeObserver(fitPrompt).observe($('#begin'))
document.fonts.ready.then(fitPrompt)
fitPrompt()
$('.copy').onclick=async()=>{
  const ok=await copy(copyText)
  $('.copy').classList.toggle('done',ok)
  $('#feedback').textContent=ok?'Copied':'Copy the text manually'
  $('#feedback').classList.toggle('failed',!ok)
  if(!ok) {
    full.open=true
    const box=document.createElement('textarea')
    box.value=copyText
    box.readOnly=true
    box.setAttribute('aria-label','Select and copy the full prompt')
    $('#fallback').replaceChildren(box)
    box.select()
    $('#feedback').textContent='Select and copy the text.'
  }
  clearTimeout(clock)
  clock=setTimeout(()=>{$('.copy').classList.remove('done');$('#feedback').textContent='';$('#feedback').classList.remove('failed')},2200)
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

// The site is a reading surface. Detailed relationships, methodology and
// evidence stay available through the protocol, JSON endpoints and GitHub.
const edge=$('#edge')
let matches=[],shown=0,selected=''
const normalize=s=>s.normalize('NFKC').toLowerCase()
function primary(r) {
  const sources=r.project?.materials.map(([,href])=>href) || []
  const art=r.materials||[]
  for(const key of ['paper','repository','proof','data','code','notebook']) {
    for(const entry of art) if(entry.startsWith(key+':')) sources.push(entry.slice(key.length+1))
  }
  for(const href of sources) {
    try {
      const url=new URL(href)
      if(url.protocol==='https:' && !url.username && !url.password) return url.href
    } catch {}
  }
  return repo+'/blob/main/submissions/'+r.id+'.json'
}
function renderNext() {
  const page=matches.slice(shown,shown+30)
  for(const r of page) {
    const row=elem('article',undefined,'row')
    const heading=elem('h2'), link=anchor(r.project?.title||r.title,primary(r))
    link.title=link.href
    heading.append(link)
    const description=elem('p',r.project?.summary||r.summary)
    const byline=elem('div',undefined,'meta')
    byline.append(person(r),elem('span',r.project?.type||status(r.status)))
    row.append(heading,description,byline)
    view.append(row)
  }
  shown+=page.length
  edge.hidden=shown>=matches.length
}
new IntersectionObserver(entries=>{
  if(entries[0].isIntersecting && shown<matches.length) renderNext()
},{rootMargin:'500px'}).observe(edge)
function displayList() {
  view.replaceChildren()
  if(!ready) {
    view.append(elem('p',error?'Research is temporarily unavailable. Please try again.':'Loading research…','notice'))
    return
  }
  const who=people.find(p=>p.github.toLowerCase()===selected)
  if(who) search.value=who.name
  const q=normalize(search.value).trim()
  matches=records.filter(r=>{
    if(selected) return selected===r.github.toLowerCase()
    const terms=[r.title,r.summary,r.id,r.github,r.name,r.status,status(r.status),
      r.project?.title,r.project?.summary,r.project?.type,...r.tags]
    return normalize(terms.join(' ')).includes(q)
  })
  // Related notes from one paper share one row. An exact note search can
  // still reach the individual public record.
  const covered=new Set(matches.flatMap(r=>(r.project?.notes||[]).filter(([,id])=>id!==r.id).map(([,id])=>id)))
  matches=matches.filter(r=>!covered.has(r.id))
  shown=0
  if(!matches.length) view.append(elem('p','No matching research.','notice'))
  renderNext()
}
function route() {
  const [to,arg]=location.hash.slice(1).split('/')
  selected=to==='person' && arg ? arg.toLowerCase() : ''
  search.value=to==='record' && validId(arg) ? arg : ''
  displayList()
  if(['person','research','record'].includes(to)) {
    $('#research').scrollIntoView({block:'start'})
    if(to==='person') search.focus({preventScroll:true})
  } else if(!to || to==='begin') window.scrollTo(0,0)
}
search.oninput=()=>{
  selected=''
  if(location.hash!=='#research') history.replaceState(null,'','#research')
  displayList()
}
window.addEventListener('hashchange',route)
document.addEventListener('click',event=>{
  const a=event.target.closest('a')
  if(a && a.hash && a.hash===location.hash && a.origin===location.origin) {
    event.preventDefault()
    route()
  }
})
if(location.hash) route()
get('/registry.json').then(doc=>{
  const peopleByLogin=new Map()
  records=doc.records
  const rank=r=>start.includes(r.id)?start.indexOf(r.id):start.length
  records.sort((a,b)=>rank(a)-rank(b)||a.title.localeCompare(b.title))
  for(const r of records) peopleByLogin.set(r.github.toLowerCase(),{name:r.name,github:r.github})
  people=[...peopleByLogin.values()].sort((a,b)=>a.name.localeCompare(b.name))
  ready=true
  wall()
}).catch(()=>{error=true}).finally(displayList)
