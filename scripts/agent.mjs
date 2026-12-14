import {execFileSync} from 'node:child_process'
import {readFileSync,lstatSync} from 'node:fs'
import {prepare, publish, track} from '../lib/agent.mjs'
import {library} from '../lib/library.mjs'
import {Invalid, check, maxBytes} from '../lib/record.mjs'

// The logged-in GitHub CLI handles authentication. Never accept tokens here.
async function api(path,method='GET',body) {
  const args=['api','--hostname','github.com','--method',method,path]
  if(body) args.push('--input','-')
  try {
    return JSON.parse(execFileSync('gh',args,{input:body?JSON.stringify(body):undefined,encoding:'utf8',
      windowsHide:true,stdio:['pipe','pipe','pipe'],timeout:45000,maxBuffer:4*1024*1024}))
  } catch(e) {
    const err=new Invalid('GitHub request failed. Check gh authentication and fork access. Inspect existing PRs before retrying.')
    if(/HTTP 404\b/.test(String(e.stderr))) err.status=404
    throw err
  }
}
try {
  const [action,file,flag,digest,...extra]=process.argv.slice(2)
  if(action==='status' && file && !flag) {
    console.log(JSON.stringify(await track(api,file)))
  } else {
    check(file && ((action==='check' && !flag) || (action==='submit' && flag==='--approved-sha256' &&
      /^[a-f0-9]{64}$/.test(digest) && !extra.length)),
      'Use check FILE, submit FILE --approved-sha256 DIGEST, or status PR_NUMBER.')
    const s=lstatSync(file)
    check(s.isFile() && s.size<=maxBytes && !(s.mode&0o111),'Supply a non-executable regular JSON file up to 32 KiB.')
    const draft=prepare(readFileSync(file),library())
    if(action==='check') {
      console.log(JSON.stringify({path:draft.path,sha256:draft.sha256,missing:draft.incomplete,
        ready:draft.incomplete.length===0,sent:false}))
    } else console.log(JSON.stringify(await publish(api,draft,digest)))
  }
} catch(e) {
  console.error(e instanceof Invalid ? e.message : 'Cannot process the file. Check its location, UTF-8 bytes and project revision.')
  process.exitCode=1
}
