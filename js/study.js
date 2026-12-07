export const categories=['文章読解','条件整理','原因と結果','情報比較','優先順位・論理的思考','計算']
const topics=[
 ['図書室','本','棚','貸し出し'],['花畑','花の苗','花壇','植え付け'],['港','荷物','倉庫','積み込み'],
 ['博物館','化石','展示台','展示'],['商店街','商品','売り場','品出し'],['音楽室','楽器','台','演奏'],
 ['牧場','えさ袋','小屋','配達'],['天文台','観察ノート','机','記録'],['工房','道具','作業台','修理'],
 ['冒険者の宿','食料袋','保管庫','出発準備'],['山小屋','毛布','箱','点検'],['学校','プリント','教室','配布'],
 ['市場','果物','かご','販売'],['海辺','救命具','ロッカー','訓練'],['劇場','衣装','控室','上演'],
 ['公園','苗木','区画','植樹'],['駅','案内板','ホーム','案内'],['水族館','観察カード','受付','見学'],
 ['遺跡','調査道具','テント','調査'],['農園','野菜','台車','収穫']
]
const names=['アオ','ユイ','レン','ミオ','ハル','ソラ','リン','ナギ','カイ','フウ','ルカ','トワ','マオ','ユキ','レオ','セナ']
const distribution=[0,0,0,0,0,0,1,1,1,1,2,2,2,3,3,3,4,4,5,5]
function create(level,index,dynamicSeed=null){
 const n=dynamicSeed??((level-1)*20+index), category=distribution[index]
 const [place,item,spot,task]=topics[(n+level*3)%topics.length]
 const namesAt=offset=>names[(n+level*3+offset)%names.length]
 const [a,b,c,d]=[namesAt(0),namesAt(3),namesAt(6),namesAt(9)]
 const people=[a,b,c,d], quantities=[4+n%4,7+n%4,9+n%4,12+n%4]
 const context=`【${place}】`
 let prompt, answer, distractors, hint, explanation
 function set(p,y,wrong,h,e){prompt=context+p;answer=y;distractors=wrong;hint=h;explanation=e}
 function nameQuestion(p,who,h,e){set(p,who,people.filter(person=>person!==who),h,e)}
 const type=index%3
 if(category===5){
  const x=4+n%6, y=2+n%3, z=1+n%2
  const boxes=level>=5?y+1:y, removed=level>=7?z:0, added=level>=9?2:0
  const result=x*boxes-removed+added
  set(`${item}を1箱に${x}個ずつ、${y}箱に入れました。${level>=5?`同じ数が入った箱をもう1箱加えます。`:''}${removed?`全体から${removed}個取り出します。`:''}${added?`最後にばらの${added}個を足します。`:''}合わせて何個ですか？`,`${result}個`,[result+1,result-1,result+x].map(v=>`${v}個`),'箱に入っている分を先に数えましょう。',`${x} × ${boxes}${removed?` − ${removed}`:''}${added?` ＋ ${added}`:''} ＝ ${result}個です。`)
 }else if(category===2){
  if(level<=2)set(`${task}が遅れました。${spot}がぬれていたので、${a}たちは乾くのを待ちました。遅れた理由は何ですか？`,`${spot}がぬれていた`,[`${item}が売り切れた`,`${a}が帰った`,`${spot}が乾きすぎた`],'「ので」の前に注目しましょう。',`${spot}がぬれていたことが原因で、乾くまで待ちました。`)
  else if(level<=6)nameQuestion(`${a}は鍵、${b}は${item}、${c}は記録紙、${d}は飲み水を持ちます。鍵で${spot}を開け、${item}を入れてから数を記録します。今日は箱が開かず、後の作業が始められません。まず誰の持ち物が必要ですか？`,a,'作業が止まった最初の地点を探しましょう。','最初に箱を開けるには鍵が必要です。記録紙や中に入れる物はその後に使います。')
  else set(`${spot}のランプは、鍵が開いて中に${item}があれば点灯し、どちらか一方でも欠けると消えます。電源は正常です。鍵は開いたと確認できましたが、ランプは消えています。確実に言えることは？`,`${item}が中にない`,['鍵が閉じている','予備電源が止まった','ランプが点いている'],'確認済みの条件と、残る条件を分けましょう。',`電源と鍵の条件は満たしています。点灯していないので、残りの条件である「${item}が中にある」が成立していません。`)
 }else if(level<=2){
  const who=people[(index+level)%4]
  const assignment=people.map((p,i)=>`${p}は${quantities[i]}個`).join('、')
  if(category===0&&type===0)nameQuestion(`${assignment}の${item}を用意しました。${quantities[people.indexOf(who)]}個用意したのは誰ですか？`,who,'数のすぐ前の名前を読みましょう。',`「${who}は${quantities[people.indexOf(who)]}個」と書いてあります。`)
  else if(category===1)nameQuestion(`${a}は赤、${b}は青、${c}は白、${d}は緑の札を持ちます。青い札を持つ人だけが${spot}を使えます。誰が使えますか？`,b,'使える札の色を確かめましょう。',`使えるのは青い札の人です。${b}が青い札を持っています。`)
  else if(category===3)nameQuestion(`${assignment}の${item}を運びました。一番多く運んだのは誰ですか？`,d,'4人の数をくらべましょう。',`${quantities[3]}個がもっとも多いので${d}です。`)
  else if(category===4)nameQuestion(`${a}、${b}、${c}、${d}の順に${task}をします。${a}が終わった直後に始めるのは？`,b,'順番のとなりを見ましょう。',`${a}の次に並んでいるのは${b}です。`)
  else nameQuestion(`${a}は朝、${b}は昼、${c}は夕方、${d}は翌朝に${task}を担当します。${type===1?'昼':'夕方'}の担当は誰ですか？`,type===1?b:c,'たずねられた時間を見つけましょう。',`予定表には${type===1?b+'が昼':c+'が夕方'}の担当とあります。`)
 }else if(category===0&&level<=4&&type!==0){
  if(type===1)nameQuestion(`午前に${a}が${item}を運び、${b}が数えました。午後の${task}は${c}の予定でしたが、${c}が休んだため${d}が代わりました。午後の担当は実際には誰でしたか？`,d,'最初の予定と、後から変わった点を分けましょう。',`予定では${c}でしたが、休みのため${d}が担当しました。`)
  else nameQuestion(`${a}は${spot}を片づけ、${b}は${item}を数えました。${c}は終わった作業を記録し、${d}は明日の予定を書きました。今日終わったことを確認したいとき、誰の記録を見ますか？`,c,'今日の結果と明日の予定を区別しましょう。',`終わった作業を記録したのは${c}です。${d}のメモは明日の予定です。`)
 }else if(category===0&&level>=5&&type!==0){
  if(type===1)nameQuestion(`${a}は朝の${task}を引き受けました。雨がやまない場合だけ、${b}が朝の担当になります。${c}が記録した天気では、夜は雨でしたが朝にはやみました。${d}は昼の担当です。実際に朝の担当になるのは？`,a,'交代が起きる条件と、実際の朝の天気を照らし合わせましょう。',`朝には雨がやんでいたので交代条件を満たしません。最初の予定どおり${a}です。`)
  else nameQuestion(`${a}は${item}を数えました。最初の報告には「不足」とありました。その後、${b}が別の${spot}にあった分を加え、${c}が「全員分そろった」と記録しました。${d}は前日の記録を書いた人です。現在の在庫状況を確認するには、誰の記録を見ればよいですか？`,c,'知りたい情報は作業後の状態です。記録の順序を確認しましょう。',`不足分が追加された後の在庫を記録したのは${c}です。`)
 }else if(category===1&&level>=5&&type!==0){
  nameQuestion(`${a}と${c}は${spot}の鍵を持ち、${b}と${c}と${d}は${item}を運べます。${a}と${d}は午後だけ、${b}と${c}は午前だけ来られます。午前中に自分で鍵を開けて${item}を運べるのは誰ですか？`,c,'鍵、運搬、午前の3条件で候補をしぼりましょう。',`鍵と運搬の両方を満たすのは${c}だけで、午前にも来られます。`)
 }else if(category===4&&level>=3&&type===1){
  nameQuestion(`${place}の${task}に4人が参加します。${a}は${b}の直前、${d}は${c}の直後です。${b}は${c}より前に作業します。${level>=7?'最後の人の2つ前':'2番目'}に作業するのは誰ですか？`,b,'「直前」「直後」の組を作ってから前後を決めましょう。',`2組を順につなぐと、${a} → ${b} → ${c} → ${d}です。該当するのは${b}です。`)
 }else if(level<=4){
  const who=type===0?b:c
  nameQuestion(`${a}は赤札で午前、${b}は青札で午前、${c}は青札で午後、${d}は赤札で午後に来ます。${spot}で${task}するには青札が必要です。${type===0?'午前':'午後'}に担当できるのは？`,who,'札の色と来る時間を、別々に確認しましょう。',`${b}と${c}は青札ですが、指定の時間も満たすのは${who}だけです。`)
 }else if(level<=6||category===3){
  const min=quantities[1], cap=type===0?3:4
  const times=[2,3,4,5]
  const values=people.map((p,i)=>`${p}は${times[i]}分で${quantities[i]}個`).join('、')
  const who=cap===3?b:c
  nameQuestion(`${values}の${item}を運べます。${cap}分以内に少なくとも${min}個が必要です。条件を満たす人のうち最も多く運べるのは？`,who,'まず時間と最低個数で候補をしぼり、それから個数を比べましょう。',`${a}は最低個数に届かず、${d}は時間を超えます。${who}が時間内の候補で最も多く運べます。`)
 }else if(level<=8){
  const who=type===0?b:c
  nameQuestion(`${a}、${b}、${c}、${d}のうち一人だけが${spot}を開けました。開けた人は青札を持ち、朝の記録が残ります。${a}と${d}は赤札、${b}と${c}は青札です。朝の記録が残っていたのは${a}と${who}だけでした。開けた人は誰ですか？`,who,'青札の集合と朝の記録の集合を重ねましょう。',`青札を持つのは${b}と${c}です。朝の記録も残るのは${who}しかいません。`)
 }else{
  const fast=type===0?2:3
  nameQuestion(`${item}を${spot}へ運ぶ担当を決めます。到着までの時間／運べる数／通行証は、${a}が1分／10個／なし、${b}が${fast}分／9個／あり、${c}が2分／7個／あり、${d}が${fast}分／11個／ありです。通行証があり8個以上運べる人から最短時間を選び、同じ時間なら個数が多い方を優先します。担当は？`,d,'必須条件、所要時間、同点時の個数の順で判定します。',`${a}には通行証がなく、${c}は8個未満です。${b}と${d}は同じ時間なので、11個を運べる${d}が優先です。`)
 }
 return {id:dynamicSeed===null?`f-${level}-${index}`:`d-${level}-${index}-${dynamicSeed}`,level,category:categories[category],prompt,answer,options:[answer,...distractors],hint,explanation}
}
export const fixed=Array.from({length:200},(_,i)=>create(Math.floor(i/20)+1,i%20))
export const dynamicQuestion=(level,index,seed)=>create(level,index,seed)
export function shuffle(list,rng=Math.random){
 const result=[...list]
 for(let i=result.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[result[i],result[j]]=[result[j],result[i]]}
 return result
}
export function draw(s,rng=Math.random){
 const {level,records}=s.study
 const tried=new Set(records.map(r=>r.id))
 const dynamic=(s.study.draws++%3===2)||fixed.filter(q=>q.level===level).every(q=>tried.has(q.id))
 const pool=fixed.filter(q=>q.level===level&&!tried.has(q.id))
 const q=dynamic?dynamicQuestion(level,Math.floor(rng()*20),Math.floor(rng()*120)):pool[Math.floor(rng()*pool.length)]
 return {...q,options:shuffle(q.options,rng)}
}
export function localDate(now=new Date()){
 return [now.getFullYear(),now.getMonth()+1,now.getDate()].map((v,i)=>String(v).padStart(i?2:4,'0')).join('-')
}
export function answerQuestion(s,q,choice,{seconds=0,hint=false,date=localDate()}={}){
 const study=s.study, records=study.records, correct=choice===q.answer
 const identity=JSON.stringify([q.prompt,q.answer])
 const same=r=>r.id===q.id||r.identity===identity
 const first=!records.some(same), rewarded=correct&&!records.some(r=>same(r)&&r.rewarded)
 records.push({id:q.id,identity,category:q.category,level:q.level,correct,first,rewarded,date,seconds,hint})
 const reward={}
 if(rewarded){
  const total=records.filter(r=>r.rewarded).length
  reward.gold=100
  if(total%3===0)reward.stones=1
  if(total%5===0)reward.material=1
  if(total%10===0)reward.rare=1
  for(const [key,value] of Object.entries(reward))s[key]+=value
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
