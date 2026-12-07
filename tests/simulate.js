import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {species,stages,gear} from '../js/data.js'
import {fresh,starter,stats,teamFor,train,trainingCost,evolve,upgradeSkill,summon,equip,issueBattle,settle} from '../js/game.js'
import {makeBattle,tick,affinity} from '../js/battle.js'
import {draw,answerQuestion} from '../js/study.js'

export function seeded(seed){
 return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
}
const mix=(seed,salt)=>{
 let n=(seed^salt)>>>0
 n=Math.imul(n^(n>>>16),0x7feb352d)
 n=Math.imul(n^(n>>>15),0x846ca68b)
 return (n^(n>>>16))>>>0
}
export const seeds=Array.from({length:40},(_,i)=>mix(i+1,513804))
const strategies={A:{questions:0,accuracy:0},B:{questions:0,accuracy:0},C:{questions:1,accuracy:.6},D:{questions:2,accuracy:.8}}
const formBonus=m=>m.form*8+m.skillLevel*3

function choose(s,stage,retry){
 const current=s.team.map(id=>s.monsters.find(m=>m.id===id))
 // Keep the trained core. Swap positions for favorable matchups and only bring in
 // a reserve when it can fill a missing role without losing too much growth.
 const enemy=stage.enemies.map(m=>species[m.kind].element)
 const effect=m=>enemy.reduce((sum,type)=>sum+affinity(species[m.kind].element,type)-affinity(type,species[m.kind].element),0)
 const score=m=>{
  const a=stats({...m,items:[]})
  return a.atk*a.speed+a.hp*.13+a.def*.45+effect(m)*(5+retry%3*2)+formBonus(m)+m.level*3
 }
 const tank=m=>{
  const a=stats({...m,items:[]})
  return a.hp*.28+a.def*2+effect(m)*(retry%2?18:8)+formBonus(m)+(species[m.kind].skill==='guard'?18:0)
 }
 const ranked=[...current].sort((a,b)=>score(b)-score(a))
 const tankUnit=[...current].sort((a,b)=>tank(b)-tank(a))[0]
 const heal=ranked.find(m=>m!==tankUnit&&['heal','group'].includes(species[m.kind].skill))
 const second=ranked.find(m=>m!==tankUnit&&m!==heal)
 const back=ranked.find(m=>m!==tankUnit&&m!==heal&&m!==second)
 const tail=ranked.find(m=>![tankUnit,second,heal,back].includes(m))
 if(!heal)return
 const lineup=[tankUnit,second,heal,back,tail]
 if(retry===2||stage.number<=3){
  const previous=lineup[4]
  const alternatives=s.monsters.filter(m=>!lineup.includes(m)&&m.level>=previous.level-(stage.number<=3?3:2))
  const utility=m=>score(m)+(['area','buff','weaken'].includes(species[m.kind].skill)?24:0)
  const best=alternatives.sort((a,b)=>utility(b)-utility(a))[0]
  if(best&&utility(best)>utility(previous))lineup[4]=best
 }
 s.team=lineup.map(m=>m.id)
}
function assignGear(s){
 const lineup=s.team.map(id=>s.monsters.find(m=>m.id===id))
 for(const m of s.monsters)m.items.fill(null)
 for(let slot=0;slot<3;slot++){
  const quality=id=>Object.entries(gear[id].bonus).reduce((sum,[k,v])=>sum+v*({hp:.16,atk:1,def:.8,speed:90,crit:40}[k]),0)
  const sorted=s.items.filter(id=>gear[id].slot===slot).sort((a,b)=>quality(b)-quality(a))
  const order=slot===1?[0,1,2,3,4]:[3,1,2,0,4]
  order.map(pos=>lineup[pos]).filter(Boolean).forEach((m,i)=>{if(sorted[i]!==undefined)equip(s,m,slot,sorted[i])})
 }
}
export function simulate(mode,seed){
 const strategy=strategies[mode], s=fresh()
 const battleSeed=mix(seed,0x77c831), summonRng=seeded(mix(seed,0x372651)), questionRng=seeded(mix(seed,0xf117e3)), answerRng=seeded(mix(seed,0x5daa11))
 const attempts=new Map()
 starter(s,0)
 for(const pos of [3,4])s.team[pos]=summon(s,false,summonRng).id
 let battles=0,questions=0,correct=0,retry=0,battleSeconds=0
 const challenge=stage=>{
  battles++
  const attempt=attempts.get(stage.number)||0
  attempts.set(stage.number,attempt+1)
  const rng=seeded(mix(battleSeed,stage.number*1024+attempt))
  const ticket=issueBattle(s,stage.number), b=makeBattle(teamFor(s),stage.enemies,rng)
  while(!b.result)tick(b,2)
  battleSeconds+=b.time
  settle(s,ticket,b.result)
  return b.result==='win'
 }
 while(s.cleared<50&&retry<10){
  const stage=stages[s.cleared]
  if(mode!=='A'){
   while(s.monsters.length<20&&(s.stones||s.rare))summon(s,Boolean(s.rare),summonRng)
   choose(s,stage,retry)
  }
  if(!retry){
   for(let i=0;i<strategy.questions;i++){
    const question=draw(s,questionRng), right=answerRng()<strategy.accuracy
    questions++;correct+=Number(right)
    answerQuestion(s,question,right?question.answer:question.options.find(x=>x!==question.answer))
   }
  }
  assignGear(s)
  const active=s.team.map(id=>s.monsters.find(m=>m.id===id)).filter(Boolean)
  const target=Math.min(50,Math.ceil(stage.number*.81)+2+(retry?Math.min(8,retry*2):0))
  const reserve=retry?0:180
  for(const m of active.sort((a,b)=>a.level-b.level)){
   if(mode!=='A'&&m.skillLevel<5){
    const duplicate=s.monsters.find(candidate=>candidate.kind===m.kind&&!s.team.includes(candidate.id))
    if(duplicate)upgradeSkill(s,m,duplicate)
   }
   while(m.level<target&&s.gold>=trainingCost(m)+reserve)train(s,m)
   evolve(s,m)
   if(m.skillLevel<(retry>=2?5:3)&&s.gold>=110*m.skillLevel+reserve)upgradeSkill(s,m)
  }
  if(challenge(stage))retry=0
  else{
   retry++
   if(s.cleared&&retry<=3)challenge(stages[s.cleared-1])
  }
 }
 const finalForms=teamFor(s).filter(m=>m.form===3).length
 return {cleared:s.cleared,battles,questions,correct,finalForms,battleSeconds}
}
export function summarize(runs){
 const avg=key=>runs.reduce((sum,r)=>sum+r[key],0)/runs.length
 return {
  cleared:avg('cleared'),clearRate:100*runs.filter(r=>r.cleared===50).length/runs.length,
  battles:avg('battles'),questions:avg('questions'),correct:avg('correct'),finalForms:avg('finalForms'),
  battleMinutes:avg('battleSeconds')/60,
  ...Object.fromEntries([30,60,120].map(seconds=>['minutes'+seconds,(avg('battleSeconds')+seconds*avg('questions'))/60])),
  stage10:100*runs.filter(r=>r.cleared>=10).length/runs.length
 }
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const results=Object.keys(strategies).map(mode=>[mode,summarize(seeds.map(seed=>simulate(mode,seed)))])
 console.log(`${seeds.length} shared seeds, standard battle speed, all fights included`)
 console.table(Object.fromEntries(results.map(([mode,values])=>[mode,Object.fromEntries(Object.entries(values).map(([k,v])=>[k,Number(v.toFixed(2))]))])))
 const [a,b,c,d]=results.map(([,r])=>r)
 assert.ok(a.stage10>=90,'Opening should be accessible without study')
 assert.ok(a.clearRate<50,'Fixed formations should have difficulty finishing')
 assert.ok(b.clearRate>a.clearRate&&b.clearRate<95,'Strategic no-study wins should be possible and challenging')
 assert.ok(c.cleared>b.cleared&&d.clearRate>=c.clearRate&&d.battleMinutes<c.battleMinutes&&d.finalForms>c.finalForms,'Study should improve progress and completion')
}
