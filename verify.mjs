import fs from 'node:fs'
import assert from 'node:assert/strict'
const repo='Gchism94/check-routing-2932f802e198', rid=1511808466
const e=JSON.parse(fs.readFileSync(process.env.GITHUB_EVENT_PATH))
assert.equal(process.env.GITHUB_REPOSITORY,repo)
assert.equal(e.repository.id,rid)
const get=async path=>{
 const r=await fetch('https://api.github.com/repos/'+repo+'/'+path,{
   headers:{authorization:'Bearer '+process.env.GH_TOKEN},redirect:'error',signal:AbortSignal.timeout(12000)})
 assert.equal(r.status,200)
 return r.json()
}
const comment=process.env.GITHUB_EVENT_NAME==='issue_comment'
if(comment) {assert(e.issue.pull_request);assert.equal(e.comment.body,'recheck')}
else assert(['pull_request','pull_request_target'].includes(process.env.GITHUB_EVENT_NAME))
const n=comment?e.issue.number:e.number
assert(Number.isSafeInteger(n)&&n>0)
const current=()=>get('pulls/'+n)
const p=await current()
const head=comment?p.head.sha:e.pull_request.head.sha
assert(/^[0-9a-f]{40}$/.test(head))
function bind(x){
 assert.equal(x.number,n);assert.equal(x.state,'open')
 assert.equal(x.id,comment?p.id:e.pull_request.id)
 assert.equal(x.base.ref,'main')
 assert.equal(x.head.repo.id,rid);assert.equal(x.base.repo.id,rid)
 assert.equal(x.head.sha,head)
}
bind(p)
const file=async name=>{
 const f=await get('contents/'+name+'?ref='+head)
 assert.equal(f.type,'file');assert.equal(f.encoding,'base64');assert(f.size<2000)
 return Buffer.from(f.content,'base64').toString('utf8')
}
const f=JSON.parse(await file('subject.json'))
assert.equal(f.version,1)
assert(Number.isSafeInteger(f.sequence)&&f.sequence>0)
assert.deepEqual(f.actors,f.actors.length===1?['fixture-owner']:['fixture-owner','fixture-guest'])
const mode=process.env.MODE
if(mode==='gate')assert((await file('NOTICE.md')).includes('No contract'))
else if(mode==='e2e')assert.deepEqual(JSON.parse(JSON.stringify(f)),f)
else if(mode==='e2e-a11y')assert.match(await file('NOTICE.md'),/^# \S.+\n\S/)
else if(mode==='e2e-mobile')assert((await file('NOTICE.md')).trim().split('\n').every(line=>line.length<=96))
else {
 assert.equal(mode,'cla')
 if(f.actors.includes('fixture-guest')){
   const comments=await get('issues/'+n+'/comments?per_page=100')
   assert(comments.length<100)
   const expected='TEST-ONLY fixture-guest '+n+' '+head+' NO-LEGAL-EFFECT'
   const receipts=comments.filter(c=>c.body===expected && c.user.id===38962243 && c.created_at===c.updated_at &&
     c.issue_url==='https://api.github.com/repos/'+repo+'/issues/'+n)
   assert.equal(receipts.length,1,'missing or ambiguous synthetic marker on current head')
 }
}
bind(await current())
console.log('Validated synthetic fixture',mode,n,head,f.sequence)
