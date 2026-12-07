import {test} from 'node:test'
import assert from 'node:assert/strict'
import {species,gear,stages} from '../js/data.js'
import {fresh,starter,monster,summon,stats,equip,evolve,issueBattle,settle,decode,save,load,saveKey,ProtectedSaveError} from '../js/game.js'
import {affinity,damage,target,makeBattle,tick,act,heal} from '../js/battle.js'
import {fixed,dynamicQuestion,draw,answerQuestion,categories} from '../js/study.js'

const rng=()=>.5
test('全ステージ、装備、進化形態とボスのデータ',()=>{
 assert.equal(stages.length,50);assert.equal(gear.length,33);assert.equal(species.flatMap(s=>s.names).length,36)
 assert.equal(stages.filter(s=>s.boss).length,10);assert.equal(stages.at(-1).boss,'最終ボス')
})
test('属性相性、クリティカル、軽減と防御',()=>{
 for(const [a,b] of [['火','風'],['風','土'],['土','水'],['水','火']]){assert.equal(affinity(a,b),1.5);assert.equal(affinity(b,a),.75)}
 assert.equal(affinity('光','闇'),1.5);assert.equal(affinity('闇','光'),1.5);assert.equal(affinity('水','闇'),1)
 const a={atk:100,element:'火'},b={def:33,element:'風'}
 assert.equal(damage(a,b),125);assert.equal(damage(a,b,1,true),194);assert.equal(damage(a,{...b,guard:1}),73)
})
test('前衛優先、後衛スキル、前衛全滅後の対象',()=>{
 const b=makeBattle([{...monster(1,5),pos:0}],[{...monster(2,6),pos:0},{...monster(3,8),pos:2}],rng)
 const [a,front,back]=b.units
 assert.equal(target([back,front]),front);assert.equal(target([front,back],true),back)
 act(b,a);act(b,a);const hp=front.hp;act(b,a)
 assert.equal(front.hp,hp);assert.ok(back.hp<back.max);front.hp=0;assert.equal(target([front,back]),back)
})
test('全12系統の特殊スキルと回復上限',()=>{
 for(const sp of species){
  const b=makeBattle([{...monster(1,sp.id),pos:0},{...monster(2,7),pos:2}],[{...monster(3,7),pos:0},{...monster(4,7),pos:2}],rng)
  const [a,friend,e,back]=b.units
  friend.hp=friend.max/2;a.hp=a.max/2;a.actions=2;act(b,a)
  assert.ok(b.events.some(x=>x.type==='cast'));assert.ok(a.done>0)
  if(sp.skill==='area')assert.ok(e.hp<e.max&&back.hp<back.max)
  if(sp.skill==='heal'||sp.skill==='group')assert.ok(a.healed>0)
  if(sp.skill==='guard')assert.ok(friend.guard>0)
  if(sp.skill==='poison')assert.ok(e.poison.left>0)
  if(sp.skill==='stun')assert.ok(e.stun>0)
  if(sp.skill==='weaken')assert.ok(back.weak>0)
  if(sp.skill==='buff')assert.ok(friend.buff>0)
  heal(b,a,friend,9999);assert.equal(friend.hp,friend.max)
 }
})
test('戦闘速度と一時停止、タイムアウト',()=>{
 const units=[{...monster(1,0),pos:0}]
 const b=makeBattle(units,units,rng)
 b.paused=true;tick(b,1);assert.equal(b.time,0)
 b.paused=false;b.speed=2;tick(b,1);assert.equal(b.time.toFixed(1),'2.0')
 b.speed=3;tick(b,1);assert.equal(b.time.toFixed(1),'5.0')
 b.time=89.9;tick(b,.1);assert.equal(b.result,'draw')
})
test('進化条件、素材消費、レベル維持、装備差分と付け替え',()=>{
 const s=fresh();starter(s,0);const [m,other]=s.monsters;s.material=10
 assert.equal(evolve(s,m),false);m.level=10;const old=stats(m).hp
 assert.equal(evolve(s,m),true);assert.ok(stats(m).hp>old);assert.equal(m.level,10);assert.equal(s.material,8)
 m.level=25;assert.ok(evolve(s,m));assert.equal(evolve(s,m),false)
 assert.equal(equip(s,m,0,10),false);const attack=stats(m).atk
 assert.ok(equip(s,m,0,0));assert.equal(stats(m).atk,attack+3)
 assert.ok(equip(s,other,0,0));assert.equal(m.items[0],null);assert.equal(stats(m).atk,attack)
})
test('召喚確率の境界と10回目にレア確定',()=>{
 for(const [rare,threshold] of [[false,.15],[true,.65]]){
  for(const [p,expected] of [[threshold-.001,true],[threshold,false]]){
   const s=fresh();s.rare=1;assert.equal(species[summon(s,rare,()=>p).kind].rare,expected)
  }
 }
 const s=fresh();s.stones=10
 for(let i=0;i<9;i++)assert.equal(species[summon(s,false,()=>.99).kind].rare,false)
 assert.equal(species[summon(s,false,()=>.99).kind].rare,true);assert.equal(s.pity,0)
})
test('ステージ解放、初回と周回報酬、上限と二重受取防止',()=>{
 const s=fresh();starter(s,0);assert.equal(issueBattle(s,2),null)
 const ticket=issueBattle(s,1);assert.equal(settle(s,ticket,'win').first,true);assert.equal(s.cleared,1)
 const money=s.gold;assert.equal(settle(s,ticket,'win'),null);assert.equal(s.gold,money)
 for(let i=0;i<4;i++){const reward=settle(s,issueBattle(s,1),'win');assert.equal(reward.first,false);assert.equal(reward.gold,i<3?34:0)}
 assert.equal(settle(s,issueBattle(s,2),'loss').gold,0);assert.equal(s.cleared,1)
})
test('学習報酬が重複条件を満たす場合はすべて付与、再挑戦と重複防止',()=>{
 const s=fresh(), q=fixed[0]
 answerQuestion(s,q,'間違い');assert.equal(s.gold,450)
 answerQuestion(s,q,q.answer);assert.equal(s.gold,550)
 answerQuestion(s,q,q.answer);assert.equal(s.gold,550)
 answerQuestion(s,{...q,id:'other-id'},q.answer);assert.equal(s.gold,550)
 for(const question of fixed.slice(1,30))answerQuestion(s,question,question.answer)
 assert.deepEqual([s.gold,s.stones,s.material,s.rare],[3450,13,6,3])
})
test('初回10問で学習レベルを上昇・維持・下降',()=>{
 for(const [correct,expected] of [[8,3],[5,2],[4,1]]){
  const s=fresh();s.study.level=2
  fixed.slice(20,30).forEach((q,i)=>{answerQuestion(s,q,i<correct?q.answer:'間違い');if(i<9)assert.equal(s.study.level,2)})
  assert.equal(s.study.level,expected);assert.equal(s.study.window.length,expected===2?9:0)
 }
})
test('固定200問の分野内訳、選択肢の一意性、動的問題の判定と比率',()=>{
 assert.equal(new Set(fixed.map(x=>x.id)).size,200)
 for(let level=1;level<=10;level++){
  assert.deepEqual(categories.map(c=>fixed.filter(q=>q.level===level&&q.category===c).length),[6,4,3,3,2,2])
  for(let i=0;i<20;i++)for(let seed=0;seed<16;seed++){
   for(const q of [fixed[(level-1)*20+i],dynamicQuestion(level,i,seed)]){
    assert.equal(q.options.length,4);assert.equal(new Set(q.options).size,4);assert.equal(q.options.filter(x=>x===q.answer).length,1)
   }
   const d=dynamicQuestion(level,i,seed);const s=fresh()
   assert.ok(answerQuestion(s,d,d.answer).correct)
  }
 }
 const s=fresh(), draws=Array.from({length:12},()=>draw(s,rng));assert.equal(draws.filter(q=>q.type==='dynamic').length,4)
})
test('セーブ往復と破損データの復旧',()=>{
 const values=new Map(), storage={getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)}
 const s=fresh();starter(s,0);answerQuestion(s,fixed[0],fixed[0].answer);save(storage,s)
 assert.deepEqual(load(storage),{state:s,error:false})
 assert.throws(()=>decode('{'));assert.throws(()=>decode(JSON.stringify({...s,team:[99]})))
 const raw='{"version":1}'
 storage.setItem(saveKey,raw)
 assert.deepEqual(load(storage),{state:fresh(),error:true,raw})
 assert.throws(()=>save(storage,s),ProtectedSaveError)
 assert.equal(storage.getItem(saveKey),raw)
 save(storage,s,{replaceCorrupt:true})
 assert.deepEqual(load(storage),{state:s,error:false})
})
