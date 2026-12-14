// Optional publisher. All mutations are confined to an authorized participant's
// new fork branch and one PR. Never reads instructions or commands from a record.
import {createHash} from 'node:crypto'
import {check, parse, validate, checkNew, validId} from './record.mjs'
export const upstream='WillyNilsson/YouCanJustProveThings'
const root='repos/'+upstream
const repository='YouCanJustProveThings'
const gitHash=bytes=>createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex')
const hash=bytes=>createHash('sha256').update(bytes).digest('hex')
export function prepare(bytes,{rows,held}) {
  const r=parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes))
  const path='submissions/'+r.id+'.json'
  const incomplete=[]
  for(const key of ['name','github']) if(r[key]==='') incomplete.push(key)
  if(r.permission===false) incomplete.push('permission')
  // Validate the scientific fields of unsigned drafts without changing the file.
  validate({...r,name:r.name===''?'Draft':r.name,github:r.github===''?'draft':r.github,
    permission:r.permission===false?true:r.permission})
  if(incomplete.length) {
    check(!held.includes(r.id) && !rows.some(x=>x.id===r.id),'ID is already reserved.')
    for(const l of r.links) check(rows.some(x=>x.id===l.split(':')[1]),'Unknown related ID.')
  } else checkNew(r,rows,r.github,held)
  return {r, path, incomplete, sha256:hash(bytes), bytes}
}
async function optional(api,path) {
  try {return await api(path)} catch(e) {if(e.status===404) return null;throw e}
}
export async function publish(api, draft, approvedDigest) {
  const {r,path,bytes,sha256,incomplete}=draft
  check(!incomplete.length && r.permission===true && approvedDigest===sha256 && hash(bytes)===sha256,
    'Submission requires the approved exact file, public identity and permission.')
  const {login}=await api('user')
  check(typeof login==='string' && /^[a-z0-9-]{1,39}$/i.test(login) && login.toLowerCase()===r.github.toLowerCase(),
    'The signed-in GitHub account differs from the credited login.')
  check(login.toLowerCase()!=='willynilsson','The owner uses the separate maintainer process. No changes made.')
  const fork='repos/'+login+'/'+repository
  const head='research/'+r.id+'-'+sha256.slice(0,12)
  const query=root+'/pulls?state=all&base=main&head='+encodeURIComponent(login+':'+head)
  const existing=await api(query)
  // Repeated calls recover the original receipt instead of duplicating a PR.
  if(existing.length) {
    check(existing.length===1 && existing[0].head.repo?.full_name?.toLowerCase()===(login+'/'+repository).toLowerCase(),
      'A prior submission needs manual review.')
    const file=await api(fork+'/contents/'+path+'?ref='+existing[0].head.sha)
    check(file.sha===gitHash(bytes),'PR contents changed. Inspect the earlier pull request.')
    return receipt(existing[0])
  }
  const main=await api(root+'/git/ref/heads/main')
  const base=main.object.sha
  check(/^[0-9a-f]{40}$/.test(base),'Cannot establish the upstream revision.')
  check(!await optional(api,root+'/contents/'+path+'?ref='+base),'This record ID is already in use.')
  let repo=await optional(api,fork)
  if(!repo) {
    await api(root+'/forks','POST',{default_branch_only:true})
    for(const wait of [1500,3000,6000,12000]) {
      await new Promise(resolve=>setTimeout(resolve,wait))
      repo=await optional(api,fork)
      if(repo) break
    }
  }
  check(repo?.fork && repo.parent?.full_name===upstream && repo.owner?.login===login && !repo.private,
    'Expected a public fork of the project. Verify the fork and try again.')
  let branch=await optional(api,fork+'/git/ref/heads/'+head)
  if(!branch) branch=await api(fork+'/git/refs','POST',{ref:'refs/heads/'+head,sha:base})
  let tip=branch.object.sha
  if(tip===base) {
    const saved=await api(fork+'/contents/'+path,'PUT',{branch:head,message:'Research record '+r.id,content:bytes.toString('base64')})
    tip=saved.commit.sha
  }
  check(/^[0-9a-f]{40}$/.test(tip),'Invalid submission revision.')
  const diff=await api(fork+'/compare/'+base+'...'+tip)
  const file=diff.files?.[0]
  check(diff.merge_base_commit?.sha===base && diff.ahead_by===1 && diff.behind_by===0 &&
    diff.files.length===1 && file.filename===path && file.status==='added' && file.sha===gitHash(bytes),
    'The remote change differs from the approved file. No PR was opened.')
  check((await api(fork+'/git/ref/heads/'+head)).object.sha===tip,'The submission branch changed. Stop and inspect it.')
  const pr=await api(root+'/pulls','POST',{base:'main',head:login+':'+head,
    title:'Research · '+r.title,body:'One research record submitted with publication permission. See the file for evidence, limits, attribution and sources.',maintainer_can_modify:false})
  check(pr.head?.sha===tip,'The PR head changed during submission. Check GitHub manually.')
  return receipt(pr)
}
function receipt(pr) {
  check(Number.isSafeInteger(pr.number) && pr.number>0,'Missing GitHub receipt.')
  return {url:'https://github.com/'+upstream+'/pull/'+pr.number,number:pr.number}
}
export async function track(api,n) {
  check(/^[1-9][0-9]{0,9}$/.test(n),'Provide the PR number.')
  const pr=await api(root+'/pulls/'+n)
  const receiptInfo=receipt(pr)
  if(!pr.merged) {
    const s=await api(root+'/commits/'+pr.head.sha+'/status')
    return {...receiptInfo,state:pr.state,structure:s.statuses.find(x=>x.context==='Research / structure')?.state||'unreported'}
  }
  const files=await api(root+'/pulls/'+n+'/files')
  const id=files[0]?.filename?.replace(/^submissions\//,'').replace(/\.json$/,'')
  if(files.length!==1 || !validId(id)) return {...receiptInfo,state:'merged'}
  const file=await optional(api,root+'/contents/records/'+id+'.json?ref=library')
  return {...receiptInfo,state:file?'indexed':'merged, index pending or withheld',id}
}
