// Trusted base revision only. No PR-controlled strings go to the shell.
import { readFileSync } from 'node:fs'
import { library } from '../lib/library.mjs'
import { inspect } from '../lib/boundary.mjs'
import { Invalid, check } from '../lib/record.mjs'
const {GITHUB_REPOSITORY:repo,GITHUB_SHA:base,GITHUB_TOKEN:token,GITHUB_RUN_ID:run,GITHUB_EVENT_PATH:file}=process.env
const {number,pull_request:pr}=JSON.parse(readFileSync(file,'utf8'))
const head=pr.head.sha
check(/^[0-9a-f]{40}$/.test(head) && Number.isSafeInteger(number) && pr.base.ref==='main','Invalid PR event.')
async function api(path, body) {
  const resp=await fetch('https://api.github.com/repos/'+repo+'/'+path,{
    headers:{Authorization:'Bearer '+token,Accept:'application/vnd.github+json','Content-Type':'application/json'},
    method:body?'POST':'GET',body:body && JSON.stringify(body),redirect:'error',signal:AbortSignal.timeout(20000)
  })
  if(!resp.ok) throw new Error('GitHub API status '+resp.status)
  return resp.json()
}
const status=(state,description)=>api('statuses/'+head,{context:'Research / structure',state,description,
  target_url:'https://github.com/'+repo+'/actions/runs/'+run})
await status('pending','Checking the file boundary, attribution and structure.')
try {
  const current=await api('pulls/'+number)
  check(current.state==='open' && current.base.ref==='main' && current.head.sha===head && current.base.sha===base,
    'The PR changed. Update from main and rerun the check.')
  check(current.changed_files===1, 'Submit only one new record.')
  await inspect({read:api,base,head,login:current.user.login,...library()})
  await status('success','One valid record. Scientific claims still require scrutiny.')
  console.log('Structure passed. This does not certify the science.')
} catch(error) {
  const why=error instanceof Invalid ? error.message : 'Unable to verify this submission. Check UTF-8 or retry.'
  // Avoid echoing raw exceptions, API responses, fields or workflow commands.
  console.error('Validation failed. '+why)
  await status('failure',why.slice(0,135))
  process.exitCode=1
}
