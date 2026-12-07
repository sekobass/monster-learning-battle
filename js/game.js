import {species,gear,stages,studyGear} from './data.js'

export const fresh=()=>({version:1,gold:450,stones:3,rare:0,material:0,pity:0,next:1,monsters:[],team:Array(5).fill(null),items:[0,10,20],cleared:0,replays:{},battleSerial:0,settled:0,tutorial:0,volume:.45,mute:false,study:{level:1,window:[],records:[],draws:0}})
export const monster=(id,kind)=>({id,kind,level:1,xp:0,form:1,skillLevel:1,items:[null,null,null]})
export function starter(s,kind){
 if(s.monsters.length||![0,2,4].includes(kind)) return false
 for(const k of [kind,6,8]) s.monsters.push(monster(s.next++,k))
 s.team=[2,1,3,null,null]
 return true
}
export function stats(m){
 const base=species[m.kind], growth=(1+(m.level-1)*.073)*(1+(m.form-1)*.26)
 const out={hp:base.hp*growth,atk:base.atk*growth,def:base.def*growth,speed:base.speed,crit:.08+(m.form-1)*.035}
 for(const id of m.items||[]) for(const [key,value] of Object.entries(gear[id]?.bonus||{})) out[key]+=value
 if(m.boss){out.hp*=1.65;out.atk*=1.16}
 return out
}
export const xpNeeded=m=>18+m.level*11
export function xp(m,n){
 if(m.level===50)return
 m.xp+=n
 while(m.level<50&&m.xp>=xpNeeded(m)){m.xp-=xpNeeded(m);m.level++}
 if(m.level===50)m.xp=0
}
export function awardStudyGrowth(s){
 let xpTotal=0,levels=0
 for(const m of s.monsters){
  if(!s.team.includes(m.id)||m.level===50)continue
  const before=m.level, amount=Math.ceil(xpNeeded(m)*.38)
  xp(m,amount)
  xpTotal+=amount
  levels+=m.level-before
 }
 return xpTotal?{studyXp:xpTotal,levels}:{}
}
export const trainingCost=m=>65+m.level*12
export function train(s,m){
 const cost=trainingCost(m)
 if(m.level>=50||s.gold<cost)return false
 s.gold-=cost;xp(m,xpNeeded(m));return true
}
export const evolveCost=m=>m.form===1?2:4
export function evolve(s,m){
 if(m.form===3||m.level<(m.form===1?10:25)||s.material<evolveCost(m))return false
 s.material-=evolveCost(m);m.form++;return true
}
export function upgradeSkill(s,m,duplicate){
 if(m.skillLevel>=5)return false
 if(duplicate){
  if(duplicate.id===m.id||duplicate.kind!==m.kind||s.team.includes(duplicate.id))return false
  s.monsters=s.monsters.filter(x=>x.id!==duplicate.id)
 }else{
  const cost=110*m.skillLevel
  if(s.gold<cost)return false
  s.gold-=cost
 }
 m.skillLevel++;return true
}
export function summon(s,rare=false,rng=Math.random){
 const key=rare?'rare':'stones'
 if(s[key]<1)return null
 s[key]--
 const isRare=s.pity>=9||rng()<(rare?.65:.15)
 s.pity=isRare?0:s.pity+1
 const pool=species.filter(x=>x.rare===isRare)
 const m=monster(s.next++,pool[Math.floor(rng()*pool.length)].id)
 s.monsters.push(m);return m
}
export function equip(s,m,slot,id){
 if(![0,1,2].includes(slot)||id!==null&&(!s.items.includes(id)||gear[id]?.slot!==slot))return false
 if(id!==null)for(const other of s.monsters)if(other.items[slot]===id)other.items[slot]=null
 m.items[slot]=id;return true
}
export function teamFor(s){
 return s.team.flatMap((id,pos)=>{const m=s.monsters.find(x=>x.id===id);return m?[{...m,pos}]:[]})
}
export function issueBattle(s,stage){
 if(!stages[stage-1]||stage>s.cleared+1||!teamFor(s).length)return null
 return {serial:++s.battleSerial,stage,team:teamFor(s).map(m=>m.id)}
}
export function settle(s,ticket,outcome){
 if(!ticket||ticket.serial!==s.battleSerial||ticket.serial<=s.settled)return null
 s.settled=ticket.serial
 delete s.victoryQuiz
 if(outcome!=='win')return {gold:0,xp:0}
 const stage=ticket.stage, first=stage>s.cleared, times=s.replays[stage]||0
 const cap=32+stage*2, replayBudget=Math.max(0,(3-times)*cap-(s.replayBonus?.[stage]||0))
 const reward=first?{gold:150+stage*10,xp:38+stage*7,stones:stage%2===0?1:0,rare:stage%5===0?1:0,material:stage%2===0?1:0}:{gold:Math.min(cap,replayBudget),xp:times<3?20+stage*2:0}
 if(first){
  s.cleared=stage
  if(stage<=30){const item=((stage-1)%3)*10+Math.floor((stage-1)/3);if(!s.items.includes(item))s.items.push(item)}
 }else s.replays[stage]=times+1
 for(const k of ['gold','stones','rare','material'])s[k]+=reward[k]||0
 for(const m of s.monsters)if(ticket.team.includes(m.id))xp(m,reward.xp)
 if(reward.gold>0&&(first||replayBudget>=reward.gold*2)){
  s.victoryQuiz={serial:ticket.serial,gold:reward.gold,used:false,...(first?{}:{stage})}
 }
 return {...reward,first}
}
export function settleVictoryQuiz(s,ticket,correct){
 const quiz=s.victoryQuiz
 if(!ticket||!quiz||quiz.used||quiz.serial!==ticket.serial||quiz.serial!==s.settled||quiz.serial!==s.battleSerial)return null
 quiz.used=true
 const gold=correct?quiz.gold:0
 if(gold&&quiz.stage){
  s.replayBonus??={}
  s.replayBonus[quiz.stage]=(s.replayBonus[quiz.stage]||0)+gold
 }
 s.gold+=gold
 return gold
}
const integer=(n,min,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(n)&&n>=min&&n<=max
const recordValid=r=>r&&typeof r.id==='string'&&(r.identity===undefined||typeof r.identity==='string')&&(r.family===undefined||typeof r.family==='string'&&typeof r.variant==='string')&&(r.practice===undefined||r.practice===true&&r.rewarded&&typeof r.family==='string')&&typeof r.category==='string'&&integer(r.level,1,10)&&typeof r.correct==='boolean'&&typeof r.first==='boolean'&&typeof r.rewarded==='boolean'&&/^\d{4}-\d{2}-\d{2}$/.test(r.date)&&integer(r.seconds,0)&&typeof r.hint==='boolean'
export function decode(json){
 const s=JSON.parse(json), defaults=fresh()
 if(!s||s.version!==1||!Object.keys(defaults).every(k=>Object.hasOwn(s,k))
 ||!['gold','stones','rare','material','battleSerial','settled'].every(k=>integer(s[k],0))
 ||s.settled>s.battleSerial||!integer(s.cleared,0,50)||!integer(s.tutorial,-1,8)||!integer(s.pity,0,9)
 ||!integer(s.next,1)||!Number.isFinite(s.volume)||s.volume<0||s.volume>1||typeof s.mute!=='boolean'
 ||!s.replays||Array.isArray(s.replays)||typeof s.replays!=='object'||!Object.entries(s.replays).every(([k,v])=>integer(Number(k),1,s.cleared)&&integer(v,0))
 ||!Array.isArray(s.items)||!s.items.every(i=>integer(i,0,gear.length-1))||new Set(s.items).size!==s.items.length
 ||!Array.isArray(s.monsters)||!s.monsters.every(m=>m&&integer(m.id,1,s.next-1)&&integer(m.kind,0,11)&&integer(m.level,1,50)&&integer(m.xp,0,xpNeeded(m)-1)&&integer(m.form,1,3)&&integer(m.skillLevel,1,5)&&Array.isArray(m.items)&&m.items.length===3&&m.items.every((id,i)=>id===null||s.items.includes(id)&&gear[id]?.slot===i))
 ||new Set(s.monsters.map(m=>m.id)).size!==s.monsters.length
 ||!Array.isArray(s.team)||s.team.length!==5||!s.team.every(id=>id===null||s.monsters.some(m=>m.id===id))
 ||new Set(s.team.filter(Boolean)).size!==s.team.filter(Boolean).length
 ||!s.study||!integer(s.study.level,1,10)||!integer(s.study.draws,0)||!Array.isArray(s.study.window)||s.study.window.length>10||!s.study.window.every(x=>typeof x==='boolean')||!Array.isArray(s.study.records)||!s.study.records.every(recordValid))throw Error('対応していない、または破損したセーブデータです。')
 if(s.victoryQuiz!==undefined&&(!s.victoryQuiz||s.victoryQuiz.serial!==s.settled||!integer(s.victoryQuiz.gold,1,650)||typeof s.victoryQuiz.used!=='boolean'||(s.victoryQuiz.stage!==undefined&&!integer(s.victoryQuiz.stage,1,s.cleared))))throw Error('戦闘報酬のデータが破損しています。')
 if(s.replayBonus!==undefined&&(!s.replayBonus||typeof s.replayBonus!=='object'||Array.isArray(s.replayBonus)||!Object.entries(s.replayBonus).every(([stage,v])=>integer(Number(stage),1,s.cleared)&&integer(v,0,(32+Number(stage)*2)*3))))throw Error('周回報酬のデータが破損しています。')
 if(['reduceEffects','skipCommandHelp'].some(key=>s[key]!==undefined&&typeof s[key]!=='boolean'))throw Error('演出設定が破損しています。')
 const equipped=s.monsters.flatMap(m=>m.items.filter(id=>id!==null))
 if(new Set(equipped).size!==equipped.length)throw Error('装備データが重複しています。')
 // Honor milestones already earned by saves created before study gear existed.
 const correct=s.study.records.filter(r=>r.rewarded&&!r.practice).length
 for(const item of studyGear)if(correct>=item.milestone&&!s.items.includes(item.id))s.items.push(item.id)
 return s
}
export const saveKey='monster-tamers-v1'
export function load(storage){
 let raw
 try{
  raw=storage.getItem(saveKey)??null
  return {state:raw===null?fresh():decode(raw),error:false}
 }catch{return {state:fresh(),error:true,raw}}
}
export class ProtectedSaveError extends Error {
 constructor(raw){
  super('既存のセーブデータを保護しています。')
  this.raw=raw
 }
}
export function save(storage,state,{replaceCorrupt=false}={}){
 const current=storage.getItem(saveKey)
 if(current!=null&&!replaceCorrupt){
  try{decode(current)}
  catch{throw new ProtectedSaveError(current)}
 }
 storage.setItem(saveKey,JSON.stringify(state))
}
