import { createHash } from 'node:crypto'
import { check, checkNew, parse, validate, maxBytes, validId } from './record.mjs'

// For fork PRs both workflow_run.pull_requests and /commits/{sha}/pulls
// can be empty. Ask GitHub for the base + head, then require the exact
// repository IDs, refs and SHA again on the individual PR response.
export async function resolveSubmission({read, trigger, repo, base}) {
  const source=trigger.head_repository
  const owner=source?.full_name?.split('/')[0]
  const branch=trigger.head_branch
  check(trigger.conclusion==='success' && Number.isSafeInteger(source?.id) &&
    typeof owner==='string' && /^[a-z0-9-]{1,39}$/i.test(owner) &&
    typeof branch==='string' && branch.length>0 && branch.length<=1024 &&
    /^[a-f0-9]{40}$/.test(trigger.head_sha), 'Missing or invalid intake branch information.')
  const query=new URLSearchParams({state:'open',base:'main',head:owner+':'+branch,per_page:'100'})
  const matches=p=>p?.state==='open' && p.base?.ref==='main' && p.base.repo?.full_name===repo &&
    p.head?.sha===trigger.head_sha && p.head.ref===branch && p.head.repo?.id===source.id &&
    p.head.repo.full_name===source.full_name
  const candidates=(await read('pulls?'+query)).filter(matches)
  check(candidates.length===1 && Number.isSafeInteger(candidates[0].number) && candidates[0].number>0,
    'Could not uniquely identify the open pull request. Confirm the branch and retry.')
  const number=candidates[0].number
  const current=await read('pulls/'+number)
  check(matches(current) && current.number===number && current.base.sha===base &&
    typeof current.user?.login==='string' && current.user.login.length>0,
    'The PR changed. Update from main and rerun the check.')
  check(current.changed_files===1, 'Submit only one new record.')
  return current
}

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
