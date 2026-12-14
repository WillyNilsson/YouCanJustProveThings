// Same rules in the browser, local CLI, trusted PR check and catalogue builder.
// Records are a flat JSON object. No HTML, Markdown or executable attachments.
export const statuses = {
  conjecture: 'Conjecture', observation: 'Observation', method: 'Method',
  computation: 'Computation', experiment: 'Experiment', 'failed-attempt': 'Failed attempt',
  'negative-result': 'Negative result', 'partial-result': 'Partial result',
  'proposed-proof': 'Proposed proof', 'formal-proof': 'Formal proof reported',
  correction: 'Correction', refutation: 'Refutation', replication: 'Replication'
}
export const relations = ['builds-on', 'inspired-by', 'uses', 'corrects', 'refutes', 'verifies', 'replicates', 'improves', 'questions']
const fields = ['version','id','title','summary','status','tags','research','evidence','limitations','next','sources','links','github','name','human','ai','license','permission']
export const maxBytes = 32768
export const validId = id => typeof id === 'string' && /^[a-z][a-z0-9-]{4,62}[a-z0-9]$/.test(id) && !id.includes('--')
export class Invalid extends Error {}
export function check(value, problem) {
  if (!value) throw new Invalid(problem)
}
// A record-only entry belongs to the revision that produced its index.
// The all-zero revision is used only by the local preview.
export function recordSource(id,revision) {
  check(validId(id) && typeof revision==='string' && /^[a-f0-9]{40}$/.test(revision),'Invalid record reference.')
  const ref=revision==='0'.repeat(40)?'main':revision
  return 'https://github.com/WillyNilsson/YouCanJustProveThings/blob/'+ref+'/submissions/'+id+'.json'
}
export function parse(text) {
  check(typeof text === 'string' && text.length <= maxBytes &&
    new TextEncoder().encode(text).length <= maxBytes, 'Use one UTF-8 file of at most 32 KiB.')
  let obj
  try { obj = JSON.parse(text) } catch { throw new Invalid('Paste just the JSON object. Check quotes, commas and line breaks.') }
  check(obj && typeof obj === 'object' && !Array.isArray(obj), 'Expected one JSON object.')
  // Count every property in the original syntax, including escaped duplicates.
  const keys = text.match(/"(?:[^"\\]|\\.)*"\s*:/g) || []
  check(keys.length === Object.keys(obj).length, 'Duplicate keys or nested objects are not allowed.')
  return obj
}
const unsafe = /[\p{Cf}\p{Cs}\u0000-\u0009\u000b-\u001f\u007f-\u009f\u2028\u2029]/u
function prose(value, label, min, max, multi=false) {
  check(typeof value === 'string' && value.trim() === value &&
    value.length >= min && value.length <= max && !unsafe.test(value) &&
    (multi || !value.includes('\n')) && /[\p{L}\p{N}]/u.test(value),
    label + ' needs ' + min + '–' + max + ' characters' + (multi ? '' : ' on one line') + ', without padding or hidden controls.')
}
function list(values, label, min, max) {
  check(Array.isArray(values) && values.length >= min && values.length <= max &&
    values.every(v => typeof v === 'string') && new Set(values).size === values.length,
    label + ' must be a list of ' + min + '–' + max + ' distinct strings.')
}
export function validate(r) {
  check(fields.every(k=>Object.hasOwn(r,k)) && Object.keys(r).every(k=>fields.includes(k)||k==='materials'),
    'Use all and only the template fields. Missing fields: ' + fields.filter(k=>!Object.hasOwn(r,k)).join(', '))
  check(r.version === 1 && validId(r.id), 'Use version 1 and a unique 6–64 character lowercase slug, starting with a letter. Use single interior hyphens.')
  check(Object.hasOwn(statuses, r.status) && typeof r.status === 'string','Choose a status from the submission guide.')
  prose(r.title,'Title',5,110)
  prose(r.summary,'Summary',20,280)
  prose(r.research,'Research',60,18000,true)
  prose(r.evidence,'Evidence',20,5500,true)
  prose(r.limitations,'Limitations',12,1800,true)
  prose(r.next,'Next question',10,600)
  prose(r.name,'Public name',1,48)
  check(/^[\p{L}\p{M}\p{N} ._·’'-]+$/u.test(r.name) && !r.name.includes('..'), 'Choose a name or pseudonym without links or markup.')
  check(typeof r.github === 'string' && /^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,37}[a-zA-Z0-9])?$/.test(r.github) && !r.github.includes('--'), 'Give your GitHub login without @.')
  prose(r.human,'Human role',6,600)
  list(r.ai,'AI credits',0,10)
  for(const a of r.ai) {
    prose(a,'AI credit',6,300)
    check(/^.{1,80} — .{3,}$/.test(a),'Write each AI credit as “System — work performed”.')
  }
  list(r.tags,'Tags',1,6)
  check(r.tags.every(t=>/^[a-z0-9][a-z0-9-]{0,30}[a-z0-9]$/.test(t) && !t.includes('--')), 'Use 2–32 lowercase letters, digits or single interior hyphens per tag.')
  list(r.sources,'Sources',0,12)
  const extra=[]
  if(Object.hasOwn(r,'materials')) {
    list(r.materials,'Research materials',0,6)
    for(const entry of r.materials) {
      check(/^(paper|proof|repository|code|data|notebook):https:\/\//.test(entry),'Use a material type, a colon and a full HTTPS URL.')
      extra.push(entry.slice(entry.indexOf(':')+1))
    }
  }
  for(const s of [...r.sources,...extra]) {
    prose(s,'Source',10,500)
    let u
    try { u=new URL(s) } catch {}
    check(u && /^https:\/\/[a-z0-9.-]+\//i.test(s) && !/[\s\\]/u.test(s) &&
      u.hostname.includes('.') && !u.username && !u.password && !u.port, 'Use complete public HTTPS source links with a path.')
  }
  list(r.links,'Related records',0,12)
  for(const link of r.links) {
    const [kind, id, ...extra] = link.split(':')
    check(!extra.length && relations.includes(kind) && validId(id) && id !== r.id, 'Use a listed relationship, a colon and an earlier record ID.')
  }
  const required = {correction:['corrects'],refutation:['refutes'],replication:['replicates','verifies']}[r.status]
  if(required) check(r.links.some(l=>required.includes(l.split(':')[0])) || (r.sources.length && /external/i.test(r.research)),
    'Link the record being checked, or label an external target and supply its source.')
  if(r.status === 'formal-proof') check(r.sources.length && r.evidence.length >= 80,'Include a proof URL and describe the exact statement, toolchain, replay and assumptions.')
  check(r.permission === true && r.license === 'CC-BY-4.0', 'Confirm sharing rights and the CC BY 4.0 terms before submission.')
  return r
}
export function checkNew(r, records, login=r.github, held=[]) {
  check(r.github.toLowerCase()===login.toLowerCase(),'GitHub login must match the pull request author.')
  const ids=new Set(records.map(x=>x.id))
  check(!ids.has(r.id) && !held.includes(r.id),'This ID is already in use. Choose another.')
  for(const l of r.links) check(ids.has(l.split(':')[1]) && !held.includes(l.split(':')[1]),'A target record is missing or unavailable.')
  check(!records.some(x=>x.github.toLowerCase()===r.github.toLowerCase() && x.name!==r.name),'Use your existing public name, or contact the maintainer to change it.')
  check(!records.some(x=>x.name.normalize('NFKC').toLowerCase()===r.name.normalize('NFKC').toLowerCase() &&
    x.github.toLowerCase()!==r.github.toLowerCase()),'That display name is taken. Please add a distinguishing detail.')
  return r
}
