import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {species,stages,gear} from '../js/data.js'
import {fresh,starter,monster,stats,teamFor,train,trainingCost,evolve,upgradeSkill,summon,equip,issueBattle,settle} from '../js/game.js'
import {makeBattle,tick,affinity,damage,commands,useCommand,attackTarget} from '../js/battle.js'
import {makePreparation,canAnswer,answerPreparation} from '../js/preparation.js'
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
const strategies={A:{},B:{manual:true},C:{accuracy:.4,manual:true},D:{accuracy:.6,manual:true},
 E:{accuracy:.8,manual:true},F:{accuracy:1,manual:true},G:{accuracy:.6,auto:true}}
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
function tacticallyCommand(b,careless){
 const alive=b.units.filter(u=>u.hp>0&&u.side==='ally'), enemies=b.units.filter(u=>u.hp>0&&u.side==='enemy')
 if(!alive.length||!enemies.length||b.cooldown>1e-7||!b.cp)return
 const t=attackTarget(b)
 const attacker=[...alive].sort((a,c)=>damage(c,t)-damage(a,t))[0]
 const bestEnemy=enemies.filter(e=>e.pos<2||!enemies.some(u=>u.pos<2)).sort((a,c)=>a.hp-c.hp)[0]
 const hurt=[...alive].sort((a,c)=>a.hp/a.max-c.hp/c.max)
 const use=(id,u=attacker,target=t)=>useCommand(b,id,u?.key,target?.key).ok
 if(careless){
  if(b.time>=4)use('strike',alive[0])
  return
 }
 if(b.warning>0&&b.warning<2.1&&(use('disrupt',attacker,b.boss)||use('shield')))return
 const fallen=b.units.find(u=>u.side==='ally'&&u.hp<=0)
 if(fallen&&b.time<69&&alive.length<=3&&use('revive',fallen))return
 if(hurt.filter(u=>u.hp/u.max<.66).length>=3&&use('chorus'))return
 if(hurt[0].hp/hurt[0].max<.36&&use('mend',hurt[0]))return
 if(b.boss&&b.boss.hp>0&&b.cp===1&&b.time<66&&b.time+4>=b.bossAt)return
 if(b.time>=8&&enemies.length>=3&&b.cp>=3&&enemies.filter(e=>e.hp>damage(attacker,e,1.8)*.8).length>=3&&use('ultimate'))return
 if((bestEnemy.hp<=damage(attacker,bestEnemy,3)&&b.time>=4||b.time>=57)&&use('strike',attacker,bestEnemy))return
 if(b.cp>=3&&b.time>=22&&alive.length>=4)use('rally')
}
export function simulate(mode,seed,{growth=true,cp=true,careless=false}={}){
 const strategy=strategies[mode],s=fresh()
 const battleSeed=mix(seed,0x77c831),summonRng=seeded(mix(seed,0x372651)),questionRng=seeded(mix(seed,0xf117e3)),answerRng=seeded(mix(seed,0x5daa11))
 const attempts=new Map(),usage=Object.fromEntries(Object.keys(commands).map(id=>[id,0]))
 starter(s,0)
 for(const pos of [3,4])s.team[pos]=summon(s,false,summonRng).id
 let battles=0,questions=0,correct=0,retry=0,battleSeconds=0,earnedCP=0,spentCP=0
 const challenge=(stage,training=true)=>{
  battles++
  const attempt=attempts.get(stage.number)||0
  attempts.set(stage.number,attempt+1)
  const rng=seeded(mix(battleSeed,stage.number*1024+attempt))
  const prep=makePreparation(stage.number)
  if(strategy.accuracy&&training){
   for(let i=0;i<prep.limit;i++){
    const q=draw(s,questionRng,item=>canAnswer(prep,item)),right=answerRng()<strategy.accuracy
    answerPreparation(prep,q,right)
    questions++;correct+=Number(right)
    if(growth)answerQuestion(s,q,right?q.answer:q.options.find(x=>x!==q.answer))
   }
  }
  const ticket=issueBattle(s,stage.number),b=makeBattle(teamFor(s),stage.enemies,rng,{correct:cp?prep.correct:0})
  b.auto=Boolean(strategy.auto)
  earnedCP+=b.initialCP
  while(!b.result){
   tick(b,.8)
   if(!b.result&&strategy.manual)tacticallyCommand(b,careless)
  }
  for(const [id,count] of Object.entries(b.used)){usage[id]+=count;spentCP+=count*commands[id].cost}
  battleSeconds+=b.time
  settle(s,ticket,b.result)
  return b.result==='win'
 }
 while(s.cleared<50&&retry<8){
  const stage=stages[s.cleared]
  while(s.monsters.length<20&&(s.stones||s.rare))summon(s,Boolean(s.rare),summonRng)
  choose(s,stage,retry)
  assignGear(s)
  const active=s.team.map(id=>s.monsters.find(m=>m.id===id)).filter(Boolean)
  const target=Math.min(50,Math.ceil(stage.number*.81)+2+(retry?Math.min(8,retry*2):0)),reserve=retry?0:180
  for(const m of active.sort((a,b)=>a.level-b.level)){
   if(m.skillLevel<5){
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
   if(s.cleared&&retry<=3)challenge(stages[s.cleared-1],false)
  }
 }
 const finalForms=teamFor(s).filter(m=>m.form===3).length
 return {cleared:s.cleared,battles,questions,correct,finalForms,battleSeconds,earnedCP,spentCP,usage}
}
export function summarize(runs){
 const avg=key=>runs.reduce((sum,r)=>sum+(r[key]||0),0)/runs.length
 return {
  cleared:avg('cleared'),clearRate:100*runs.filter(r=>r.cleared===50).length/runs.length,
  battles:avg('battles'),questions:avg('questions'),correct:avg('correct'),finalForms:avg('finalForms'),
  battleMinutes:avg('battleSeconds')/60,secondsPerFight:avg('battleSeconds')/avg('battles'),
  cpPerFight:avg('earnedCP')/avg('battles'),usedPerFight:avg('spentCP')/avg('battles'),
  ...Object.fromEntries([30,60,120].map(seconds=>['minutes'+seconds,(avg('battleSeconds')+seconds*avg('questions'))/60])),
  stage10:100*runs.filter(r=>r.cleared>=10).length/runs.length
 }
}
// Identical boss, party, equipment, initial CP and combat seed isolate timing.
function pairedBoss(seed,careless){
 const stage=stages[49]
 const allies=[6,0,8,5,1].map((kind,pos)=>({
  ...monster(pos+1,kind),pos,level:42,form:3,skillLevel:4,items:[9-pos,19-pos,29-pos]
 }))
 const b=makeBattle(allies,stage.enemies,seeded(mix(seed,4900)),{correct:3})
 while(!b.result){
  tick(b,.8)
  if(!b.result)tacticallyCommand(b,careless)
 }
 return b.result==='win'
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const plans=[...Object.keys(strategies).map(mode=>[mode,mode,{}]),
  ['D:CPのみ','D',{growth:false}],['D:育成のみ','D',{cp:false}],['D:無計画','D',{careless:true}]]
 const results=Object.fromEntries(plans.map(([name,mode,opts])=>[name,seeds.map(seed=>simulate(mode,seed,opts))]))
 const metrics=Object.fromEntries(Object.entries(results).map(([name,runs])=>[name,summarize(runs)]))
 console.log(`${seeds.length} shared seeds, standard battle speed, all fights included`)
 console.table(Object.fromEntries(Object.entries(metrics).map(([mode,values])=>[mode,Object.fromEntries(Object.entries(values).map(([k,v])=>[k,Number(v.toFixed(2))]))])))
 const paired=[false,true].map(careless=>seeds.filter(seed=>pairedBoss(seed,careless)).length)
 console.log('Paired stage 50, fixed roster and 5 CP. Tactical / careless wins:',paired.join(' / '),'of',seeds.length)
 console.log('Average command uses per full run')
 console.table(Object.fromEntries(Object.entries(results).map(([mode,runs])=>[mode,Object.fromEntries(Object.keys(commands).map(id=>[id,Number((runs.reduce((sum,r)=>sum+r.usage[id],0)/runs.length).toFixed(2))]))])))
 assert.ok(metrics.B.stage10>=90,'Early stages should be accessible without study')
 assert.ok(metrics.B.cleared>=metrics.A.cleared&&metrics.D.clearRate>=metrics.B.clearRate)
 assert.ok(metrics['D:CPのみ'].secondsPerFight<metrics.B.secondsPerFight,'Extra CP should shorten battles without growth rewards')
 assert.ok(paired[0]>paired[1],'Equal CP should favor tactical commands on the paired boss')
 assert.ok(metrics.D.secondsPerFight<metrics['D:無計画'].secondsPerFight)
}
