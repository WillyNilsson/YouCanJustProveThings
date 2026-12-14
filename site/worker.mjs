// Build embeds trusted static files, the protocol fallback and the shared validator.
// No submissions are bundled into executable source. Only public, fixed GitHub
// paths may be fetched. Requests never pass through visitor headers or cookies.
const raw = 'https://raw.githubusercontent.com/WillyNilsson/YouCanJustProveThings/'
async function upstream(file) {
  const r = await fetch(raw + file, {
    redirect:'manual', signal:AbortSignal.timeout(6000),
    headers:{Accept:'text/plain', 'User-Agent':'YouCanJustProveThings/1.0'}
  })
  if(!r.ok) throw new Error('Public source status '+r.status)
  return r.text()
}
function answer(body, type='text/plain', status=200) {
  return new Response(body,{status,headers:{
    'Content-Type':type+(type.startsWith('font') ? '' : '; charset=utf-8'),
    'Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' data:; connect-src 'self'; base-uri 'none'; object-src 'none'; form-action 'none'",
    'X-Content-Type-Options':'nosniff',
    'Referrer-Policy':'no-referrer',
    'Cache-Control':type.startsWith('font')?'public, max-age=86400':'no-store'
  }})
}
const json=value=>answer(JSON.stringify(value)+'\n','application/json')
const normal=s=>s.normalize('NFKC').toLowerCase()
const publicSite='https://youcanjustprovethings.com'
function related(doc,id) {
  const edges=[],visible=new Set(doc.records.map(r=>r.id))
  for(const r of doc.records) for(const l of r.links) {
    const [kind,to]=l.split(':')
    if(visible.has(to) && (r.id===id || to===id)) edges.push({from:r.id,kind,to})
  }
  return edges
}
// Text-only readers can get the work, evidence and downstream corrections
// in one request. Quote all community prose. Keep it out of the protocol.
function reading(doc,r) {
  const quote=s=>s.split('\n').map(line=>'> '+line).join('\n')
  const lines=[doc.trust, 'Research record '+r.id+' · '+r.status,quote(r.title),quote(r.summary),
    '', 'Research',quote(r.research),'','Evidence',quote(r.evidence),
    '', 'Limitations',quote(r.limitations),'','Next question',quote(r.next),
    '', 'Contributors',quote(r.name+' (@'+r.github+') · '+r.human),...r.ai.map(quote)]
  if(r.sources.length) lines.push('','Sources',...r.sources.map(quote))
  if(r.materials?.length) lines.push('','Materials',...r.materials.map(quote))
  const edges=related(doc,r.id)
  lines.push('','Connections in this edition')
  if(!edges.length) lines.push('None listed.')
  for(const {from,kind,to} of edges) {
    const other=from===r.id?to:from
    lines.push(from+' '+kind+' '+to,publicSite+'/records/'+other+'.txt')
  }
  lines.push('',r.license+' · '+doc.revision,publicSite+'/records/'+r.id+'.json')
  return answer(lines.join('\n')+'\n')
}
export async function handle(request, read=upstream) {
  const {pathname:p,searchParams:params}=new URL(request.url)
  if(request.method!=='GET' && request.method!=='HEAD') return answer('Read only','text/plain',405)
  if(p==='/research.txt') {
    // Only the protected main file can refresh this protocol. A transient
    // outage retains the exact reviewed version bundled at deployment.
    let text=protocol
    try {
      const current=await read('main/research.txt')
      if(current.startsWith('YOU CAN JUST PROVE THINGS\nProtocol ') && current.length<64000) text=current
    } catch { if(read===upstream) console.error('Using the bundled research protocol.') }
    return answer(text)
  }
  if(p==='/inter.woff2') return answer(Uint8Array.from(atob(font),c=>c.charCodeAt(0)),'font/woff2')
  if(Object.hasOwn(assets,p)) return answer(...assets[p])
  const match=/^\/(records|related)\/([a-z0-9-]+)\.(json|txt)$/.exec(p)
  const missing=()=>answer('Record or page unavailable.','text/plain',404)
  if(match && match[1]==='related' && match[3]==='txt') return missing()
  if(!['/index.json','/registry.json','/contributors.json','/library.txt'].includes(p) && !(match && validId(match[2]))) return missing()
  try {
    const doc=JSON.parse(await read('library/index.json'))
    if(!Array.isArray(doc.records) || doc.version!==1 || !/^[a-f0-9]{40}$/.test(doc.revision)) throw new Error()
    if(p==='/registry.json') return json(doc)
    if(p==='/contributors.json') {
      const people=new Map()
      for(const row of doc.records) {
        const key=row.github.toLowerCase()
        if(!people.has(key)) people.set(key,{name:row.name,github:row.github,records:[]})
        people.get(key).records.push(row.id)
      }
      return json({trust:doc.trust,revision:doc.revision,people:[...people.values()]})
    }
    if(p==='/index.json' || p==='/library.txt') {
      const q=normal(params.get('q')||'').trim(), page=Number(params.get('page')||1)
      if(!Number.isSafeInteger(page)||page<1||page>100000||q.length>160) return answer('Invalid search or page.','text/plain',400)
      const rows=doc.records.filter(r=>normal([r.id,r.name,r.github,r.summary,r.title,r.status,r.project?.title,...r.tags].join(' ')).includes(q))
      const current=rows.slice((page-1)*30,page*30)
      const pages=Math.ceil(rows.length/30)
      if(p==='/library.txt') {
        const base=publicSite
        const lines=['You Can Just Prove Things · public research catalogue',doc.trust,
          'Revision '+doc.revision,rows.length+' records. Page '+page+' of '+Math.max(pages,1)+'.']
        for(const row of current) {
          if(!validId(row.id)) throw new Error()
          lines.push('',row.id+' · '+row.status,
            JSON.stringify({title:row.title,summary:row.summary,topics:row.tags,links:row.links}),
            base+'/records/'+row.id+'.txt',
            base+'/records/'+row.id+'.json',base+'/related/'+row.id+'.json',
            raw+'library/records/'+row.id+'.json')
        }
        if(page<pages) lines.push('',base+'/library.txt?page='+(page+1)+(q?'&q='+encodeURIComponent(q):''))
        return answer(lines.join('\n')+'\n')
      }
      return json({...doc,page,total:rows.length,pages,records:current})
    }
    const id=match[2],entry=doc.records.find(x=>x.id===id)
    if(!entry) return missing()
    if(match[1]==='related') return json({trust:doc.trust,revision:doc.revision,edges:related(doc,id)})
    const r=validate(parse(await read('library/records/'+id+'.json')))
    const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(r)))
    const hex=Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('')
    if(r.id!==id || hex!==entry.sha256) throw new Error()
    return match[3]==='txt'?reading(doc,r):json(r)
  } catch {
    if(read===upstream) console.error('Public library unavailable or inconsistent.')
    return answer('Research index temporarily unavailable. Please try again or consult the public repository.','text/plain',503)
  }
}
export default { fetch(request) { return handle(request) } }
