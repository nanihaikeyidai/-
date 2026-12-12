'use strict'
const fs = require('node:fs')
const path = require('node:path')
const os = require('node:os')
const {parseArgs} = require('node:util')
const {execFileSync} = require('node:child_process')
const {normalize, recover, encode} = require('./video')
const bin = process.platform === 'win32' ? path.join(__dirname, '..', 'ffmpeg.exe') : 'ffmpeg'
const progress = () => {}
const help = {
  usage: 'framelens.cmd analyze VIDEO [options]',
  web: 'web [VIDEO] [--result result.json] [--compare 61,79] [--no-open]',
  frameBase: 1, timeUnit: 'ms', range: 'inclusive',
  options: {
    summary: 'compact stdout with --out', fps: 'animation FPS, default 30', start: 'first frame', end: 'last frame',
    threshold: '0.08 | 0.45 (default) | 1.5', mark: '61,79', 'manual-only': 'skip automatic markers',
    flow: 'OpenCV motion', roi: 'x,y,width,height in pixels (enables flow)',
    trace: 'Perfetto or Chrome Trace path, requires --offset-ms', 'offset-ms': 'trace relative ms minus video ms',
    frames: '61,78,79', compare: '61,79', mode: 'blend | diff | side | wipe', alpha: '0..1, default 0.5',
    export: 'comma-separated zip,video,evidence', out: 'new output directory (includes result.json)'
  },
  exits: {0:'success', 1:'processing error', 2:'invalid arguments'}
}
function check(ok, message) {
  if (!ok) throw Object.assign(new Error(message), {usage:true})
}
function numeric(value, name) {
  check(String(value).trim() && Number.isFinite(Number(value)), 'Invalid '+name)
  return Number(value)
}
function parse() {
  const options = {}
  for (const name of Object.keys(help.options))
    options[name] = {type:['manual-only','flow','summary'].includes(name) ? 'boolean' : 'string'}
  options.help = {type:'boolean',short:'h'}
  try {
    return parseArgs({options,allowPositionals:true})
  } catch (err) { check(false,err.message) }
}
function compare(a,b,target,mode,alpha) {
  const filters = {
    blend:'blend=all_expr=A*(1-'+alpha+')+B*'+alpha,
    diff:'blend=all_mode=difference',
    side:'hstack',
    wipe:'blend=all_expr=if(lt(X\\,W*'+alpha+')\\,A\\,B)'
  }
  execFileSync(bin,['-nostdin','-v','error','-i',a,'-i',b,'-filter_complex',
    '[0:v]format=gbrp[a];[1:v]format=gbrp[b];[a][b]'+filters[mode]+',format=rgb24',
    '-frames:v','1','-threads','1','-n',target],{windowsHide:true,stdio:['ignore','ignore','pipe']})
}
async function run(dir) {
  const {values:v,positionals:args} = parse()
  if (v.help || args[0]==='help' || !process.argv.slice(2).length) return help
  check(args.length===2 && args[0]==='analyze' && args[1],help.usage)
  const file = path.resolve(args[1])
  const out = v.out && path.resolve(v.out)
  const exports = v.export===undefined ? [] : v.export.split(',')
  check(exports.every(x=>['zip','video','evidence'].includes(x)), 'Invalid --export')
  check(out || !(v.summary || exports.length || v.frames!==undefined || v.compare!==undefined), 'Provide --out for file exports')
  check(v.out===undefined || (out && !fs.existsSync(out)), 'Choose a new --out directory')
  check((v.trace===undefined && v['offset-ms']===undefined) || (v.trace && v['offset-ms']!==undefined), 'Use --trace with --offset-ms')
  const offset = numeric(v['offset-ms']??0,'offset-ms')
  const fps = numeric(v.fps??30,'fps'), threshold = numeric(v.threshold??.45,'threshold')
  check(fps>=1 && fps<=1000 && [.08,.45,1.5].includes(threshold),'Invalid fps or threshold')
  const mode = v.mode??'blend', alpha = numeric(v.alpha??.5,'alpha')
  check(['blend','diff','side','wipe'].includes(mode) && alpha>=0 && alpha<=1,'Invalid comparison options')
  check(v.compare!==undefined || (v.mode===undefined && v.alpha===undefined),'Provide --compare')
  const {size,mtimeMs:mtime} = fs.statSync(file)
  const {t,d,info} = await require('./scan').scan(bin,file,dir,progress).done
  const restored = recover(file,t.length)
  const s = {file,dir,t,d,info,restored,size,mtime,name:path.basename(file)}
  function index(n) {
    const k = Number(n)
    check(Number.isInteger(k) && k>=1 && k<=t.length,'Frame outside 1..'+t.length)
    return k-1
  }
  const list = str => str===undefined ? [] : str.split(',').map(index)
  const frames = [...new Set(list(v.frames))], pair = list(v.compare)
  check(!pair.length || pair.length===2,'Provide two frames for --compare')
  const lo = index(v.start??1), hi = index(v.end??t.length)
  check(lo<=hi,'Reversed range')
  const options = {lo,hi,fps,threshold}
  const {events,settings} = require('./segment').analyze(t,d,options)
  const items = restored ? [...restored] : v['manual-only'] ? [] : events
  for (const b of new Set(list(v.mark))) {
    const a = Math.max(b-1,0)
    if (!items.some(e=>e.type==='手动标记' && e.b===b))
      items.push({type:'手动标记',a,b,ms:t[b]-t[a]})
  }
  const result = {
    frameBase:1,video:{name:s.name,...info,frames:t.length,annotated:!!restored},
    analysis:{start:lo+1,end:hi+1,fps,threshold,medianFrameMs:settings.step,allowedSameFrames:settings.maxFrames,
      source:restored?'embedded':v['manual-only']?'manual':'automatic'},
    markers:normalize(items,t.length).map(({type,first,end,a,b,ms})=>({
      type,startFrame:first+1,endFrame:end+1,startMs:t[first],endMs:t[end],compareA:a+1,compareB:b+1,intervalOrHoldMs:ms
    })),files:{}
  }
  if (v.flow || v.roi!==undefined) {
    const rect = v.roi?.split(',').map(Number)??[0,0,info.width,info.height]
    const [x,y,w,h] = rect
    check(hi>lo && rect.length===4 && rect.every(Number.isInteger) && x>=0 && y>=0 &&
      w>=32 && h>=32 && x+w<=info.width && y+h<=info.height,'Invalid ROI or flow range')
    const data = await require('./motion').startFlow(bin,s,{...options,rect},progress).done
    result.flow = {rect,samples:data.map((motion,i)=>({frame:lo+i+2,timeMs:t[lo+i+1],motion}))}
  }
  if (v.trace) {
    const {rows,...meta} = await require('./trace').loadTrace(path.resolve(v.trace)).done
    const start = t[lo]+offset, end = (t[hi+1]??t[hi]+(settings.step||1000/fps))+offset
    result.trace = {...meta,offsetMs:offset,events:rows.filter(r=>r.start<end && r.start+r.ms>start)
      .map(r=>({...r,videoStartMs:r.start-offset,videoEndMs:r.start+r.ms-offset}))}
  }
  result.requestedFrames = frames.map(i=>({frame:i+1,timeMs:t[i],intervalMs:i?t[i]-t[i-1]:null,
    fps:i && t[i]>t[i-1]?1000/(t[i]-t[i-1]):null}))
  if (!out) return result
  fs.mkdirSync(path.dirname(out),{recursive:true})
  fs.mkdirSync(out)
  const target = name => result.files[name] = path.join(out,name)
  const jpg = i=>path.join(dir,String(i).padStart(8,'0')+'.jpg')
  for (const i of frames) fs.copyFileSync(jpg(i),target('F'+(i+1)+'.jpg'))
  if (pair.length) {
    compare(jpg(pair[0]),jpg(pair[1]),target('compare.png'),mode,alpha)
    result.comparison = {a:pair[0]+1,b:pair[1]+1,deltaMs:t[pair[1]]-t[pair[0]],mode,alpha}
  }
  if (result.flow) {
    const keys = ['dx','dy','points','distance','direction','speed','instant','acceleration','flags']
    const rows = result.flow.samples.map(({frame,timeMs,motion})=>
      [frame,timeMs,...keys.map(k=>k==='flags'?motion?.flags.join('|'):motion?.[k])].join(','))
    fs.writeFileSync(target('flow.csv'),['frame,timeMs,'+keys.join(','),...rows].join('\n'))
  }
  if (exports.includes('evidence')) {
    await require('./evidence')(s,items,out)
    target('markers.csv')
    target('frames.csv')
  }
  if (exports.includes('video')) await encode(bin,s,target('marked.mp4'),items,progress).done
  if (exports.includes('zip')) await require('./pack').pack(bin,s,target('review.zip'),items,options,progress).done
  fs.writeFileSync(target('result.json'),JSON.stringify(result))
  if (v.summary) {
    if (result.flow) {
      const {samples,rect} = result.flow
      result.flow = {rect,count:samples.length,missing:samples.filter(x=>!x.motion).length,
        flagged:samples.filter(x=>x.motion?.flags.length).length}
    }
    if (result.trace) result.trace = {offsetMs:offset,count:result.trace.events.length,truncated:result.trace.truncated}
  }
  return result
}
async function main() {
  let dir
  try {
    dir = fs.mkdtempSync(path.join(os.tmpdir(),'FrameLens-cli-'))
    const result = process.argv[2]==='web' ? await require('./web').serve(dir,bin,process.argv.slice(3)) : await run(dir)
    if (!result) return
    process.stdout.write(JSON.stringify({ok:true,...result})+'\n')
  } catch (err) {
    process.exitCode = err.usage ? 2 : 1
    process.stderr.write(JSON.stringify({ok:false,error:err.message})+'\n')
  } finally {
    if (dir) fs.rmSync(dir,{recursive:true,force:true,maxRetries:5})
  }
}
main()
