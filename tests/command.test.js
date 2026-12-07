import {test} from 'node:test'
import assert from 'node:assert/strict'
import {makeBattle,tick,damage,useCommand,selectEnemy,attackTarget,commandStatus} from '../js/battle.js'
import {fixed,answerQuestion} from '../js/study.js'
import {makePreparation,questionCount,answerPreparation,initialCP} from '../js/preparation.js'
import {monster,fresh,starter,issueBattle,settle,settleVictoryQuiz,decode} from '../js/game.js'

const unit=(kind,pos,extra={})=>({...monster(pos+1,kind),pos,...extra})
const match=(correct=5,boss=false)=>makeBattle(
 [unit(0,0),unit(2,1),unit(6,2)],[unit(4,0,{boss}),unit(8,1),unit(10,2)],()=>.85,{correct}
)
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${a} != ${b}`)

test('全ステージの準備枠、基本CPと上限、準備内の重複防止',()=>{
 for(let stage=1;stage<=50;stage++)assert.equal(questionCount(stage),1+Number(stage>=6)+Number(stage>=11)+Number(stage>=21)+Number(stage>=31))
 const p=makePreparation(31)
 assert.equal(initialCP(p.correct),2)
 for(const [i,q] of fixed.slice(0,5).entries()){
  assert.equal(answerPreparation(p,q,true),true)
  assert.equal(answerPreparation(p,{...q,id:'variant-id'},true),false)
  assert.equal(initialCP(p.correct),3+i)
 }
 assert.equal(answerPreparation(p,fixed[7],true),false);assert.equal(initialCP(50),7)
 const s=fresh();answerQuestion(s,fixed[0],fixed[0].answer)
 const review=makePreparation(1)
 assert.ok(answerPreparation(review,fixed[0],true));assert.equal(initialCP(review.correct),3)
 assert.deepEqual(answerQuestion(s,fixed[0],fixed[0].answer).reward,{})
})

test('攻撃指定、前衛制約と単体攻撃の原子的な消費',()=>{
 const b=match(0),enemy=b.units[4],ally=b.units[0],hp=enemy.hp
 assert.ok(selectEnemy(b,'enemy2'))
 assert.equal(selectEnemy(b,'enemy1'),'')
 assert.equal(attackTarget(b),enemy)
 assert.ok(useCommand(b,'strike').ok)
 assert.equal(enemy.hp,Math.max(0,hp-damage(ally,enemy,3)))
 assert.equal(b.cp,1)
 assert.equal(useCommand(b,'strike').ok,false);assert.equal(b.cp,1)
 b.units[3].hp=0;enemy.hp=0
 assert.equal(selectEnemy(b,'enemy2'),'')
 assert.equal(b.cp,1)
 assert.equal(commandStatus(b,'ultimate'),'CP不足')
})

test('単体回復・全体回復は不足分だけ、未負傷時は無料',()=>{
 const b=match(),[a,c]=b.units
 assert.equal(useCommand(b,'mend').ok,false)
 assert.equal(b.cp,7)
 a.hp=1
 assert.ok(useCommand(b,'mend').ok)
 close(a.hp,1+a.max*.35)
 b.cooldown=0;c.hp=1
 assert.ok(useCommand(b,'chorus').ok)
 close(c.hp,1+c.max*.25);assert.equal(b.cp,4)
})

test('鉄壁と攻撃強化は持続し、重複・停止中の操作を拒否',()=>{
 const b=match(),[a]=b.units,enemy=b.units[3]
 const original=damage(enemy,a)
 assert.ok(useCommand(b,'shield').ok);assert.ok(b.units.slice(0,3).every(u=>u.shield===5))
 assert.ok(Math.abs(damage(enemy,a)-original/2)<=1)
 b.cooldown=0
 assert.equal(useCommand(b,'shield').ok,false);assert.equal(b.cp,6)
 b.paused=true;const time=b.time
 tick(b,10);assert.equal(b.time,time);assert.equal(useCommand(b,'rally').ok,false)
 b.paused=false;assert.ok(useCommand(b,'rally').ok);assert.equal(a.rally,8)
 b.speed=3;tick(b,1);close(b.time,3);close(a.rally,5)
})

test('全体必殺技、復活制限と戦闘終了CPの破棄',()=>{
 const b=match(),[a,c,d]=b.units
 assert.ok(useCommand(b,'ultimate').ok)
 assert.ok(b.units.slice(3).every(u=>u.hp<u.max));assert.equal(b.cp,5)
 b.cooldown=0;c.hp=0
 assert.equal(useCommand(b,'strike',c.key).ok,false)
 assert.ok(useCommand(b,'revive',c.key).ok);close(c.hp,c.max*.3)
 b.cooldown=0;d.hp=0;b.cp=4
 assert.equal(useCommand(b,'revive',d.key).ok,false);assert.equal(b.cp,4)
 for(const u of b.units.slice(3))u.hp=1
 assert.ok(useCommand(b,'ultimate',a.key).ok);assert.equal(b.result,'win');assert.equal(b.cp,0)
 assert.equal(match(0).cp,2)
})

test('ボスの予告、妨害、発動、猛攻、AUTO防御',()=>{
 const b=match(5,true)
 tick(b,16.1);assert.ok(b.warning>0)
 const boss=b.boss
 assert.ok(useCommand(b,'disrupt',b.allyKey,boss.key).ok);assert.equal(b.warning,0);assert.equal(boss.stun,3)
 const telegraph=match(5,true)
 telegraph.boss.hp=telegraph.boss.max*.42
 tick(telegraph,.1);assert.ok(telegraph.enraged)
 tick(telegraph,5);assert.ok(telegraph.warning>0)
 tick(telegraph,4);assert.ok(telegraph.events.some(e=>e.type==='boss-blast'))
 const auto=match(2,true);auto.auto=true;auto.autoAt=0;auto.warning=2
 tick(auto,.1)
 assert.equal(auto.used.shield,1);assert.equal(auto.cp,3)
 const manual=match(2,true)
 assert.ok(useCommand(manual,'shield').ok);assert.equal(manual.cp,3)
})

test('勝利ボーナスは再読込後も一度だけ。周回ゴールドの累計上限を保持',()=>{
 let s=fresh();starter(s,0)
 const t=issueBattle(s,1),gold=settle(s,t,'win').gold
 s=decode(JSON.stringify(s))
 assert.equal(settle(s,t,'win'),null)
 assert.equal(settleVictoryQuiz(s,t,true),gold)
 s=decode(JSON.stringify(s))
 assert.equal(settleVictoryQuiz(s,t,true),null)
 let total=0
 for(let i=0;i<4;i++){
  const ticket=issueBattle(s,1)
  total+=settle(s,ticket,'win').gold
  total+=settleVictoryQuiz(s,ticket,true)||0
 }
 assert.equal(total,102)
 const current=issueBattle(s,2), saved=decode(JSON.stringify(s))
 const restarted=issueBattle(saved,2)
 assert.equal(settle(saved,current,'win'),null)
 assert.ok(settle(saved,restarted,'win').gold>0)
 assert.equal(settleVictoryQuiz(saved,restarted,false),0)
 assert.equal(settleVictoryQuiz(saved,restarted,true),null)
})
