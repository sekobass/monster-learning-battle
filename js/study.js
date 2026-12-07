import bank from './fixed-questions.js'
import {generate} from './dynamic-questions.js'
import {awardStudyGrowth} from './game.js'
import {studyGear} from './data.js'

export const categories=['文章読解','条件整理','原因と結果','情報比較','優先順位・論理的思考','計算']
const distribution=[0,0,0,0,0,0,1,1,1,1,2,2,2,3,3,3,4,4,5,5]
const clues=[
 'たずねられた内容に当たる一文を探し、前後のつながりも読みましょう。',
 '条件を一つずつ確認して、当てはまらないものを除きましょう。',
 'きっかけ、直接の原因、結果を分けて考えましょう。',
 '何を比べるかを確かめ、単位や対象をそろえましょう。',
 '先に必要なことと、条件を満たした後に行うことを分けましょう。',
 '分かっている数と求める数を整理して、式を考えましょう。'
]
export const fixed=bank.flatMap((rows,l)=>rows.map(([prompt,answer,...rest],index)=>{
 const category=distribution[index]
 return {id:`f2-${l+1}-${index}`,type:'fixed',level:l+1,category:categories[category],prompt,answer,
  options:[answer,...rest.slice(0,3)],hint:clues[category],explanation:rest[3]}
}))
export const dynamicQuestion=(level,index,seed)=>({
 ...generate(level,index,seed),id:`d2-${level}-${index}-${seed}`,type:'dynamic',level,category:categories[index%6]
})
export function shuffle(list,rng=Math.random){
 const result=[...list]
 for(let i=result.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[result[i],result[j]]=[result[j],result[i]]}
 return result
}
export function draw(s,rng=Math.random,accept=()=>true){
 const {level,records}=s.study
 const tried=new Set(records.map(r=>r.id))
 const pool=fixed.filter(q=>q.level===level&&!tried.has(q.id)&&accept(q))
 const dynamic=(s.study.draws++%3===2)||!pool.length
 // Shuffle an interleaving of categories, avoiding consecutive matching categories when possible.
 const previous=records.at(-1)?.category
 const varied=pool.filter(q=>q.category!==previous)
 const fixedPool=varied.length?varied:pool
 let q
 if(dynamic){
  const firstIndex=Math.floor(rng()*6)
  const seed=Math.floor(rng()*65536)
  for(let offset=0;offset<6;offset++){
   const candidate=dynamicQuestion(level,(firstIndex+offset)%6,seed)
   if(!accept(candidate))continue
   if(!q||candidate.category!==previous)q=candidate
   if(candidate.category!==previous&&!tried.has(candidate.id))break
  }
 }else q=fixedPool[Math.floor(rng()*fixedPool.length)]
 // When a preparation has already used a similar problem, find another family.
 if(!q)q=fixed.find(item=>item.level===level&&accept(item))
 return {...q,options:shuffle(q.options,rng)}
}
export function localDate(now=new Date()){
 return [now.getFullYear(),now.getMonth()+1,now.getDate()].map((v,i)=>String(v).padStart(i?2:4,'0')).join('-')
}
export function answerQuestion(s,q,choice,{seconds=0,hint=false,date=localDate()}={}){
 const study=s.study, records=study.records, correct=choice===q.answer
 const identity=JSON.stringify([q.prompt,q.answer])
 const same=r=>r.id===q.id||r.identity===identity
 const first=!records.some(same)
 const qualifying=records.filter(r=>r.rewarded&&r.family===q.family)
 const alreadyPaid=records.some(r=>same(r)&&r.rewarded)
 const full=correct&&!alreadyPaid&&(!q.family||!qualifying.length)
 const practice=Boolean(q.family)&&correct&&!alreadyPaid&&!full&&qualifying.length<3&&!qualifying.some(r=>r.variant===q.variant)
 const rewarded=full||practice
 records.push({id:q.id,identity,...(q.family?{family:q.family,variant:q.variant}:{}),...(practice?{practice:true}:{}),
  category:q.category,level:q.level,correct,first,rewarded,date,seconds,hint})
 const reward={}
 if(full){
  const total=records.filter(r=>r.rewarded&&!r.practice).length
  reward.gold=100
  if(total%3===0)reward.stones=1
  if(total%5===0)reward.material=1
  if(total%10===0)reward.rare=1
  for(const [key,value] of Object.entries(reward))s[key]+=value
  const prize=studyGear.find(item=>item.milestone===total)
  if(prize&&!s.items.includes(prize.id)){s.items.push(prize.id);reward.item=prize.name}
  Object.assign(reward,awardStudyGrowth(s))
 }else if(practice){
  reward.gold=25
  s.gold+=reward.gold
 }
 if(first&&q.level===study.level){
  study.window.push(correct)
  if(study.window.length===10){
   const good=study.window.filter(Boolean).length
   const next=Math.min(10,Math.max(1,study.level+(good>=8?1:good<=4?-1:0)))
   if(next!==study.level){study.level=next;study.window=[]}
   else study.window.shift()
  }
 }
 return {correct,reward}
}
export function csv(records){
 const quote=value=>`"${String(value).replaceAll('"','""')}"`
 return '\ufeff'+[['日付','問題ID','分野','難易度','正解','初回','報酬','秒','ヒント'],...records.map(r=>[r.date,r.id,r.category,r.level,r.correct,r.first,r.rewarded,r.seconds,r.hint])].map(row=>row.map(quote).join(',')).join('\r\n')
}
