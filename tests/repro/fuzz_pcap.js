// Fuzz do analisador: trunca e muta (aleatorio determinístico) todas as capturas de tests/fixtures. Falha se houver excecao ou analise > 2 s.
// Uso: node tests/repro/fuzz_pcap.js
global.window={};const P=require(require('path').join(__dirname,'..','..','js','pcap.js'));const fs=require('fs'),path=require('path');
let seed=987;const rnd=()=>{seed=(seed*1103515245+12345)&0x7fffffff;return seed/0x7fffffff};
const ROOT=require('path').join(__dirname,'..','..');const roots=[require('path').join(ROOT,'tests','fixtures','pcap-basic'),require('path').join(ROOT,'tests','fixtures','pcap-scenarios'),require('path').join(ROOT,'tests','fixtures','pcap-seq')];
const files=[];roots.forEach(r=>{if(fs.existsSync(r))fs.readdirSync(r).filter(f=>/\.pcap(ng)?$/.test(f)).forEach(f=>files.push(path.join(r,f)))});
const out={files:files.length,ok:0,throw:0,slow:0,errs:{}};
function run(buf,tag){const t=Date.now();try{const R=P.analyze(new Uint8Array(buf));P.diagnose(R,{});if(!R.error){P.toText(R,"f.pcap",{})}else out.parseErr=(out.parseErr||0)+1;out.ok++}catch(e){out.throw++;const k=String(e.stack).split('\n').slice(0,2).join(' | ').slice(0,200);(out.errs[k]=out.errs[k]||[]).push(tag)}
 const dt=Date.now()-t;if(dt>2000){out.slow++;console.log('LENTO',tag,dt,'ms')}}
for(const f of files){const o=fs.readFileSync(f);
 for(let n=25;n<o.length;n+=Math.max(37,Math.floor(o.length/40)))run(o.slice(0,n),f+':trunc'+n);
 for(let i=0;i<120;i++){const m=Buffer.from(o);const n=1+Math.floor(rnd()*10);for(let j=0;j<n;j++)m[Math.floor(rnd()*m.length)]=Math.floor(rnd()*256);run(m,f+':mut'+i)}}
console.log(JSON.stringify({files:out.files,ok:out.ok,throw:out.throw,slow:out.slow,errs:Object.fromEntries(Object.entries(out.errs).map(([k,v])=>[k,v.length]))},null,1));process.exit(out.throw||out.slow?1:0);
