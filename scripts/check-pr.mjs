// Trusted base revision only. No PR-controlled strings go to the shell.
import { readFileSync } from 'node:fs'
import { library } from '../lib/library.mjs'
import { inspect } from '../lib/boundary.mjs'
import { Invalid, check } from '../lib/record.mjs'
const {GITHUB_REPOSITORY:repo,GITHUB_SHA:base,GITHUB_TOKEN:token,GITHUB_RUN_ID:run,GITHUB_EVENT_PATH:file}=process.env
const {workflow_run:trigger}=JSON.parse(readFileSync(file,'utf8'))
const head=trigger.head_sha
check(/^[0-9a-f]{40}$/.test(head) && trigger.event==='pull_request' &&
  trigger.path==='.github/workflows/intake.yml','Invalid intake event.')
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
  // Do not trust any artifact, output, text or PR number from the intake run.
  const candidates=(await api('commits/'+head+'/pulls?per_page=100')).filter(p=>
    p.head.sha===head && p.state==='open' && p.base.ref==='main' && p.base.repo.full_name===repo)
  check(candidates.length===1 && Number.isSafeInteger(candidates[0].number),'Could not uniquely identify the open pull request.')
  const current=await api('pulls/'+candidates[0].number)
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
