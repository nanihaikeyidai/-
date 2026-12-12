const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const {spawnSync} = require('node:child_process')
const root = fs.mkdtempSync(path.join(os.tmpdir(),'FrameLens CLI-'))
const video = path.join(__dirname,'demo.mp4')
function call(code,...args) {
  const c = spawnSync(process.execPath,[path.join(__dirname,'app','cli.js'),...args],{
    encoding:'utf8',timeout:90000,env:{...process.env,ELECTRON_RUN_AS_NODE:'1'}
  })
  assert.equal(c.status,code,c.stderr)
  const result = JSON.parse(code?c.stderr:c.stdout)
  assert.equal(result.ok,!code)
  return result
}
try {
  call(0,'--help')
  call(2,'analyze',video,'--fps','0')
  call(2,'analyze',video,'--out',root)
  call(1,'analyze',path.join(root,'missing.mp4'))
  const out = path.join(root,'测试 A')
  const r = call(0,'analyze',video,'--manual-only','--mark','2,2','--frames','1,2',
    '--compare','1,2','--mode','diff','--export','evidence,video,zip','--out',out)
  assert.deepEqual(r.markers.map(x=>x.startFrame),[2])
  assert.equal(r.requestedFrames[0].timeMs,0)
  for(const f of Object.values(r.files)) assert.ok(fs.statSync(f).size)
  const restored = call(0,'analyze',r.files['marked.mp4'])
  assert.equal(restored.analysis.source,'embedded')
  assert.deepEqual(restored.markers.map(x=>x.endFrame),[2])
  console.log('CLI OK')
} finally { fs.rmSync(root,{recursive:true,force:true}) }
