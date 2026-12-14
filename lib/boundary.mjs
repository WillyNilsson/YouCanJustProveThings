import { createHash } from 'node:crypto'
import { check, checkNew, parse, validate, maxBytes, validId } from './record.mjs'

// Fetch exactly two Git trees per revision. Compare each entry including its
// mode and type. Never check out the PR, expand links or trust a diff summary.
function unchanged(left, right) {
  check(left.length===right.length,'Only one new record is allowed.')
  const known=new Map(left.map(e=>[e.path,e]))
  for(const entry of right) {
    const old=known.get(entry.path)
    check(old && old.sha===entry.sha && old.mode===entry.mode && old.type===entry.type,
      'Changed a protected file or existing record. Start from the latest main.')
    known.delete(entry.path)
  }
}
async function tree(read, sha) {
  check(/^[0-9a-f]{40}$/.test(sha),'Unexpected revision.')
  const t=await read('git/trees/'+sha)
  check(t.truncated===false && Array.isArray(t.tree),'Cannot confirm the full tree. Ask a maintainer.')
  return t.tree
}
export async function inspect({read, base, head, login, rows, held}) {
  const [a,b]=await Promise.all([tree(read,base),tree(read,head)])
  unchanged(a.filter(e=>e.path!=='submissions'),b.filter(e=>e.path!=='submissions'))
  async function dir(entries) {
    const d=entries.filter(e=>e.path==='submissions')
    check(d.length===1 && d[0].mode==='040000' && d[0].type==='tree','Expected the submissions directory.')
    return tree(read,d[0].sha)
  }
  const [before,after]=await Promise.all([dir(a),dir(b)])
  const existing=new Set(before.map(e=>e.path))
  const extra=after.filter(e=>!existing.has(e.path))
  check(extra.length===1,'Add exactly one new JSON file.')
  unchanged(before,after.filter(e=>existing.has(e.path)))
  const e=extra[0], id=e.path.slice(0,-5)
  check(validId(id) && e.path===id+'.json' && e.mode==='100644' && e.type==='blob' &&
    e.size>0 && e.size<=maxBytes && /^[0-9a-f]{40}$/.test(e.sha),
    'Expected one plain submissions/ID.json file up to 32 KiB.')
  const blob=await read('git/blobs/'+e.sha)
  check(blob.encoding==='base64' && blob.size===e.size && blob.content.length<50000,'Blob size mismatch.')
  const bytes=Buffer.from(blob.content,'base64')
  check(bytes.length===e.size && createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex')===e.sha,'Blob integrity mismatch.')
  const r=validate(parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes)))
  check(r.id===id,'Filename must match record ID.')
  return checkNew(r,rows,login,held)
}
