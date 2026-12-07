import {test} from 'node:test'
import assert from 'node:assert/strict'
import {fixed,dynamicQuestion,draw,answerQuestion} from '../js/study.js'
import {fresh,starter,decode,stats,equip,evolve,save,saveKey,load,ProtectedSaveError} from '../js/game.js'
import {studyGear,stages} from '../js/data.js'
import {seeded,seeds,simulate,summarize} from './simulate.js'

test('個別執筆の固定問題と分野を分散する出題',()=>{
 assert.equal(new Set(fixed.map(q=>q.prompt)).size,200)
 assert.ok(fixed.every(q=>q.type==='fixed'&&!q.family&&q.explanation&&q.hint&&q.prompt))
 assert.ok(fixed.filter(q=>q.level===1&&q.category==='文章読解').every(q=>q.prompt.length<65))
 // Review anchors exercise literal reading, a constrained schedule, and causal inference.
 const examples=[
  ['机に置いた物は','体操服','文章読解'],
  ['最も早く間に合う列車は','30分後','条件整理'],
  ['整備時にも用いられます','できない。整備でも船になる','原因と結果'],
  ['合計が安い','6回以上','情報比較'],
  ['登録が早い人','D','優先順位・論理的思考'],
  ['50％の液体を合わせて','150mL','計算']
 ]
 for(const [phrase,answer,category] of examples){
  const q=fixed.find(question=>question.prompt.includes(phrase))
  assert.ok(q,phrase)
  assert.equal(q.answer,answer)
  assert.equal(q.category,category)
 }
 const s=fresh(), rng=seeded(17), seen=[]
 for(let i=0;i<12;i++){
  const q=draw(s,rng)
  if(seen.length)assert.notEqual(q.category,seen.at(-1).category)
  seen.push(q);answerQuestion(s,q,'不正解')
 }
 assert.equal(seen.filter(q=>q.type==='dynamic').length,4)
})

test('動的問題は別の数値・IDでも同じ解法には再報酬を付けない',()=>{
 const s=fresh()
 const original=dynamicQuestion(1,5,4), numericVariation=dynamicQuestion(1,5,11)
 const applied=dynamicQuestion(5,5,13), advanced=dynamicQuestion(9,5,22)
 assert.notEqual(numericVariation.prompt,original.prompt)
 assert.equal(numericVariation.family,original.family)
 assert.equal(numericVariation.variant,original.variant)
 assert.deepEqual(answerQuestion(s,original,original.answer).reward,{gold:100})
 assert.deepEqual(answerQuestion(s,numericVariation,numericVariation.answer).reward,{})
 for(const q of [applied,advanced]){
  assert.deepEqual(answerQuestion(s,q,q.answer).reward,{gold:25})
  assert.deepEqual(answerQuestion(s,q,q.answer).reward,{})
 }
 assert.equal(s.gold,600)
 assert.equal(s.study.records.filter(r=>r.rewarded&&!r.practice).length,1)
 assert.equal(s.study.records.filter(r=>r.practice).length,2)
 assert.deepEqual(decode(JSON.stringify(s)),s)
})

test('3正解で編成に経験値と武器が入り、5正解で既存の進化素材も入る',()=>{
 const s=fresh();starter(s,0)
 for(const q of fixed.slice(0,3))answerQuestion(s,q,q.answer)
 const [m]=s.monsters, attack=stats(m).atk
 assert.ok(s.monsters.every(x=>x.level>=2))
 assert.equal(s.stones,4)
 assert.ok(equip(s,m,0,studyGear[0].id))
 assert.ok(stats(m).atk>attack)
 for(const q of fixed.slice(3,5))answerQuestion(s,q,q.answer)
 assert.equal(s.material,1)
 m.level=10;assert.equal(evolve(s,m),false)
 s.material++;assert.ok(evolve(s,m))
})

test('既存の正解履歴を維持し、到達済みの修行装備を補完する',()=>{
 const s=fresh()
 for(const q of fixed.slice(0,14))answerQuestion(s,q,q.answer)
 s.items=s.items.filter(id=>id<30)
 s.study.records[0].id='f-1-0'
 const restored=decode(JSON.stringify(s))
 assert.deepEqual(restored.study.records,s.study.records)
 assert.deepEqual(restored.items,[0,10,20,30,31])
})

test('空文字を含む破損セーブを保持し、新規保存の選択後だけ置き換える',()=>{
 const records=new Map(), storage={getItem:k=>records.get(k)??null,setItem:(k,v)=>records.set(k,v)}
 for(const raw of ['', '{truncated', 'null']){
  storage.setItem(saveKey,raw)
  const {state,error,raw:retained}=load(storage)
  assert.equal(error,true);assert.equal(retained,raw)
  starter(state,2)
  assert.throws(()=>save(storage,state),ProtectedSaveError)
  assert.equal(storage.getItem(saveKey),raw)
  save(storage,fresh(),{replaceCorrupt:true})
  assert.deepEqual(load(storage),{state:fresh(),error:false})
 }
})

test('攻略比較のシード再現性と時間計算',()=>{
 assert.ok(new Set(seeds).size>=30)
 const first=simulate('C',seeds[0])
 assert.deepEqual(first,simulate('C',seeds[0]))
 const result=summarize([{cleared:50,battles:50,questions:10,correct:6,finalForms:3,battleSeconds:1200}])
 assert.equal(result.clearRate,100)
 assert.equal(result.minutes30,25);assert.equal(result.minutes60,30);assert.equal(result.minutes120,40)
 assert.ok(stages.slice(0,10).every(s=>s.enemies.every(e=>e.skillLevel===1)))
 assert.ok(stages.at(-1).enemies.every(e=>e.skillLevel===5))
})
