import assert from 'node:assert/strict'
import {species,stages,gear} from '../js/data.js'
import {fresh,starter,stats,teamFor,train,trainingCost,evolve,upgradeSkill,summon,equip,issueBattle,settle} from '../js/game.js'
import {makeBattle,tick,affinity} from '../js/battle.js'
import {draw,answerQuestion} from '../js/study.js'

export function seeded(seed){
 return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
}
function choose(s,stage){
 const enemy=stage.enemies.map(m=>species[m.kind].element)
 const score=m=>{
  const sp=species[m.kind], attributes=stats(m)
  return attributes.atk*attributes.speed+attributes.hp*.13+attributes.def*.4+enemy.reduce((total,type)=>total+(affinity(sp.element,type)-affinity(type,sp.element))*7,0)
 }
 const ranked=[...s.monsters].sort((a,b)=>score(b)-score(a))
 const pick=(roles,exclude=[])=>ranked.find(m=>roles.includes(species[m.kind].skill)&&!exclude.includes(m))||ranked.find(m=>!exclude.includes(m))
 const tank=pick(['guard','stun'])
 const heal=pick(['heal','group'],[tank])
 const second=pick(['stun','guard','strike','burst'],[tank,heal])
 const back=pick(['back','area','weaken','burst'],[tank,heal,second])
 const all=[tank,second,heal,back,pick(['buff','poison','area','strike','weaken'],[tank,heal,second,back])]
 s.team=all.map(m=>m?.id??null)
 for(const m of s.monsters)m.items.fill(null)
 for(let slot=0;slot<3;slot++){
  const sorted=s.items.filter(id=>gear[id].slot===slot).sort((a,b)=>b-a)
  const priority=slot===1?[tank,second,heal,back,all[4]]:[back,second,heal,tank,all[4]]
  priority.forEach((m,i)=>{if(m&&sorted[i]!==undefined)equip(s,m,slot,sorted[i])})
 }
}
export function simulate(mode){
 const s=fresh(), rng=seeded(513804), studyRng=seeded(1339)
 starter(s,0)
 if(mode==='A'){
  const reserves=[summon(s,false,rng),summon(s,false,rng)]
  reserves.forEach((m,i)=>s.team[i+3]=m.id)
 }
 let runs=0, questions=0, consecutive=0, spent=0, totalDuration=0, victories=0
 const challenge=stage=>{
  runs++
  const ticket=issueBattle(s,stage.number), b=makeBattle(teamFor(s),stage.enemies,rng)
  while(!b.result)tick(b,2)
  settle(s,ticket,b.result)
  if(b.result==='win'){totalDuration+=b.time;victories++}
  return b.result==='win'
 }
 while(s.cleared<50&&consecutive<9){
  const stage=stages[s.cleared]
  if(mode==='C'&&consecutive===0){
   for(let i=0;i<2;i++){
    const q=draw(s,studyRng);questions++
    answerQuestion(s,q,questions%6===0?'見送り':q.answer)
   }
  }
  if(mode!=='A'){
   if(s.monsters.length<16)while(s.stones||s.rare){summon(s,Boolean(s.rare),rng);if(s.monsters.length===16)break}
   choose(s,stage)
  }else for(let i=0;i<3;i++)equip(s,s.monsters[i],i,i*10)
  const active=teamFor(s).map(x=>s.monsters.find(m=>m.id===x.id))
  for(const m of active.sort((a,b)=>a.level-b.level)){
   while(m.level<Math.min(50,Math.ceil(stage.number*.77)+2)&&s.gold>=trainingCost(m)+180){
    spent+=trainingCost(m);train(s,m)
   }
   evolve(s,m)
   if(m.skillLevel<3&&s.gold>=110*m.skillLevel+220)upgradeSkill(s,m)
  }
  if(challenge(stage))consecutive=0
  else{
   consecutive++
   if(s.cleared>0&&consecutive<=3)challenge(stages[s.cleared-1])
  }
 }
 const roster=teamFor(s)
 return {mode,cleared:s.cleared,battles:runs,questions,spent,levels:roster.map(m=>m.level),forms:roster.map(m=>m.form),skills:roster.map(m=>m.skillLevel),equipped:roster.flatMap(m=>m.items.filter(x=>x!==null)).length,averageVictorySeconds:Math.round(totalDuration/Math.max(victories,1))}
}
const results=['A','B','C'].map(simulate)
console.table(results.map(({levels,forms,skills,...r})=>({...r,levels:levels.join('/'),forms:forms.join('/'),skills:skills.join('/')})))
assert.ok(results[0].cleared<50,'A must not clear all 50 stages')
assert.equal(results[2].cleared,50,'C should clear the final stage')
