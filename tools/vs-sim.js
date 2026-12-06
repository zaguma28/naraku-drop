#!/usr/bin/env node
/* NARAKU DROP：CPU同士の自動対戦（バランス調整用）
   使い方: node tools/vs-sim.js [index.html] [試合数]
   index.html 内の VS-CORE を取り出して、画面を描かずに高速で戦わせる。 */
const fs=require('fs'),path=require('path');
const file=process.argv[2]||path.join(__dirname,'..','index.html');
const N=+process.argv[3]||200;
const src=fs.readFileSync(file,'utf8');
const a=src.indexOf('/*VS-CORE-START*/'),b=src.indexOf('/*VS-CORE-END*/');
if(a<0||b<0){console.error('VS-CORE が見つかりません');process.exit(1)}
const VS=new Function(src.slice(a,b)+';return VS')();
if(process.env.CFG)Object.assign(VS.CFG,JSON.parse(process.env.CFG));

/* 対戦で使うブロック（本体の「基本」セットと同じ） */
const FLAT=[[[0,0,0],[1,0,0]],[[-1,0,0],[0,0,0],[1,0,0]],[[0,0,0],[1,0,0],[0,1,0]],[[0,0,0],[1,0,0],[0,1,0],[1,1,0]],[[-1,0,0],[0,0,0],[1,0,0],[0,1,0]],[[-1,0,0],[0,0,0],[1,0,0],[1,1,0]],[[-1,0,0],[0,0,0],[0,1,0],[1,1,0]]];
const DEFS=FLAT.concat([[[0,0,0]],[[-1,0,0],[0,0,0],[1,0,0],[2,0,0]]]);
const Wd=4,Dd=4,Hd=10,LIMIT=600;
const fallIv=l=>(1000-720*(l/9)**1.2)/1000;

function match(pa,pb,seed){
 const get=VS.seq(DEFS,seed),r=VS.rng(seed*7919+13);
 const B=[VS.board(Wd,Dd,Hd),VS.board(Wd,Dd,Hd)],P=[pa,pb],t=[0,0];
 const spawn=i=>{const x=B[i];x.cur=VS.place(get(x.si++),Wd,Dd);return VS.fits(x,x.cur.o,x.cur.x,x.cur.y,x.cur.z)};
 spawn(0);spawn(1);
 for(;;){
  const i=t[0]<=t[1]?0:1,me=B[i],op=B[1-i],p=P[i];
  if(t[i]>LIMIT)return{w:-1,t:LIMIT,B};
  const iv=fallIv(Math.min(9,Math.floor(t[i]/30)));
  let plan=VS.choose(me,p,get(me.si),r);
  const landT=(VS.land(me,me.cur)-me.cur.z+1)*iv;
  let dur=p.think+p.step+(plan?(plan.path.length+Math.abs(plan.x-me.cur.x)+Math.abs(plan.y-me.cur.y))*p.step:0);
  if(dur>landT){ /* 落下に間に合わない：雑な手になる */ plan=VS.choose(me,{...p,err:1,look:false},null,r);dur=landT}
  if(plan){for(const k of plan.path)VS.rot(me,k);const c=me.cur;if(VS.fits(me,c.o,plan.x,plan.y,c.z)){c.x=plan.x;c.y=plan.y}}
  const c=me.cur;c.z=VS.land(me,c);
  const n=VS.lockAt(me.g,Wd,Dd,Hd,c.o,c.x,c.y,c.z);t[i]+=dur;
  const fev=me.feverT>t[i];
  if(n){me.combo++;me.lines+=n;me.maxCombo=Math.max(me.maxCombo,me.combo);
   const all=me.g.every(v=>!v),atk=VS.attack(n,me.combo,all,fev),rem=VS.offset(me,atk);op.pending+=rem;me.sent+=rem;
   if(!fev){me.fever+=18*n+8*me.combo;if(me.fever>=100){me.fever=0;me.feverT=t[i]+10}}}
  else{me.combo=0;if(!fev)me.fever=Math.min(100,me.fever+3);
   if(me.pending){const k=Math.min(VS.CFG.gmax,me.pending);me.pending-=k;me.recv+=k;if(VS.garbage(me,k,r()*Wd*Dd|0))return{w:1-i,t:t[i],B}}}
  if(!spawn(i))return{w:1-i,t:t[i],B};
 }
}
function run(na,nb){
 let wa=0,wb=0,dr=0,ts=[],sent=0,recv=0,mc=0;
 for(let s=1;s<=N;s++){const r=match(VS.PROF[na],VS.PROF[nb],s*101+7);ts.push(r.t);if(r.w===0)wa++;else if(r.w===1)wb++;else dr++;sent+=r.B[0].sent+r.B[1].sent;mc=Math.max(mc,r.B[0].maxCombo,r.B[1].maxCombo)}
 ts.sort((x,y)=>x-y);const avg=ts.reduce((x,y)=>x+y,0)/ts.length;
 console.log(`${na.padEnd(6)} vs ${nb.padEnd(6)} | ${na}勝率 ${(wa/N*100).toFixed(0).padStart(3)}% | 引分 ${dr} | 試合時間 平均${(avg/60).toFixed(2)}分 中央${(ts[N>>1]/60).toFixed(2)}分 | 1試合の送り段 ${(sent/N).toFixed(1)} | 最大コンボ ${mc}`);
}
const pairs=process.argv[4]?process.argv[4].split(',').map(s=>s.split(':')):[['normal','normal'],['strong','normal'],['normal','weak'],['strong','weak'],['g1','g2'],['g2','g3'],['g3','g4'],['g4','g5'],['g5','g6'],['g6','strong']];
const t0=Date.now();for(const[x,y]of pairs)run(x,y);
console.error(`(${N}試合×${pairs.length}組, ${((Date.now()-t0)/1000).toFixed(1)}秒)`);
