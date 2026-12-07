// Question IDs identify individual attempts. The family and reasoning variant
// identify rewards, and deliberately exclude names, scenery and random numbers.
export function generate(level,index,seed){
 const band=Math.floor((level-1)/2)
 const n=(Math.imul(seed+1,1103515245)+Math.imul(index+1,12345)+level)>>>0
 const [a,b,c,d]=['アキ','ミオ','レン','ユイ'].map((_,i,list)=>list[(i+n%4)%4])
 const people=[a,b,c,d]
 const key=['読解','条件','因果','比較','順序','計算'][index%6]
 const otherNames=answer=>people.filter(person=>person!==answer)
 let data
 switch(key){
 case '読解': {
  const correction=(n>>>8)%2===0
  const afternoon=band>=2
  const answer=correction?c:a
  const time=afternoon?'午後':'今日'
  data=['delivery-memo',`${afternoon?'separate-shifts':'single-shift'}-${correction?'change':'keep'}`,
   `配達メモ。${time}の担当は${a}です。${afternoon?`午前の担当は${b}です。`:''}${a}が休む場合は${c}に交代します。${d}から「${a}は${correction?'休み':'予定どおり来る'}」と連絡がありました。${time}の担当は誰ですか？`,
   answer,otherNames(answer),'最初の担当と、交代が必要になる条件を確かめましょう。',
   correction?`${a}は休みなので、${c}に交代します。`:`${a}は来るので、交代の条件を満たしません。`]
  break
 }
 case '条件': {
  const exclude=band>=1, later=band>=3, answer=later?d:c
  data=['sort-club',later?'three-conditions':exclude?'two-conditions':'one-condition',
   `体育館係の候補は${a}・${b}・${c}・${d}です。鍵を持つのは${exclude?c+'と'+d:c}。${exclude?`水曜に来るのは${a}と${c}${later?'と'+d:''}。`:''}${later?`前日に同じ係をした${c}は今回は担当できません。`:''}鍵を持ち${exclude?'、水曜に担当できる':''}人は誰ですか？`,
   answer,otherNames(answer),'一つずつ条件を当てはめ、当てはまらない人を候補から外しましょう。',
   later?`${c}と${d}は鍵を持ち水曜に来られますが、${c}は前日担当のため除外します。`:exclude?`鍵を持ち水曜に来られる両条件を満たすのは${c}です。`:`鍵を持っていると書かれているのは${c}だけです。`]
  break
 }
 case '因果': {
  const compare=band>=2, cave=(n>>>10)%2===0
  const change=cave?'布で包んだ水筒':'日陰に置いた水筒'
  const reason=cave?'布で包んだこと':'日陰に置いたこと'
  data=['water-temperature',compare?'isolate-other-condition':'effect',
   `同じ水温で始めた二つの水筒のうち、${change}だけ温度の変化が小さくなりました。${compare?'ただし、一方には水を少なく入れました。調べたい条件以外の差を減らすには？':'温度の変化が小さかったのはどちらですか？'}`,
   compare?'水の量を同じにする':change,
   compare?['初めの水温も変える','片方だけ違う時間に測る','二つの水を混ぜる']:['もう一方の水筒','両方同じ','どちらも変化はなかった'],
   '何を変え、何が起きたかを分けて考えましょう。',
   compare?`${reason}の影響を比べるには、水の量をそろえます。`:`記録では${change}の変化が小さかったとあります。`]
  break
 }
 case '比較': {
  const price=120+(n%11)*10, fee=40+((n>>>7)%6)*20
  const saving=40+((n>>>12)%7)*20
  const count=band>=2?3:1, costA=price*count, costB=(price-saving/2)*count+fee
  const answer=costA===costB?'同額':costA<costB?'A店':'B店'
  data=['delivery-total',count===1?'single-plus-fee':'multiply-plus-fee',
   `同じ商品がA店では1点${price}円で送料無料、B店では1点${price-saving/2}円で送料は注文につき${fee}円です。${count}点買うと支払額が低いのは？`,
   answer,['A店','B店','同額','情報が足りない'].filter(v=>v!==answer),'商品代に、注文一回分の送料を足して比べましょう。',
   `送料込みでA店は${costA}円、B店は${costB}円です。`]
  break
 }
 case '順序': {
  const parallel=band>=3, reverse=(n>>>11)%2===0, answer=parallel?(reverse?d:b):b
  data=['tent-order',parallel?'parallel-with-prerequisite':'linear-prerequisite',
   `テントの係は、${a}が道具をそろえ、${b}が骨組みを立て、${c}が布をかけ、${d}が荷物を運びます。骨組みは道具がそろってから、布は骨組みの後です。${parallel?`荷物運びは${reverse?'道具を待っている間に':'布をかけた後に'}できます。今、道具をそろえている最中です。別の人が同時にできる作業は${reverse?'誰の作業ですか？':'ありません。道具がそろった直後に次の設営を始める人は？'}`:'道具がそろった後、次に設営をするのは誰ですか？'}`,
   answer,otherNames(answer),'骨組みと布の前後関係を確認し、荷物運びの条件も読みましょう。',
   parallel&&reverse?`他の設営は道具を待ちますが、${d}は同時に荷物を運べます。`:`道具がそろった直後の設営は${b}の骨組みです。`]
  break
 }
 default: {
  const boxes=2+n%6, inBox=4+((n>>>8)%8), out=band>=2?2+((n>>>12)%4):0
  const extra=band===4?1:0, total=(boxes+extra)*inBox-out
  data=['supply-boxes',extra?'multiply-add-box-subtract':out?'multiply-subtract':'multiply',
   `補給用の箱が${boxes}箱あり、一箱に${inBox}個ずつ実が入っています。${extra?'同じ箱を一箱加えます。':''}${out?`合計から${out}個を仲間に渡します。`:''}残りは何個ですか？`,
   `${total}個`,[total-1,total+1,total+inBox].map(k=>`${k}個`),'箱の数を確かめ、箱全部の合計から渡す数を引きましょう。',
   `${boxes+extra}×${inBox}${out?'−'+out:''}＝${total}個です。`]
 }
 }
 const [family,variant,prompt,answer,wrong,hint,explanation]=data
 return {family,variant,prompt,answer,options:[answer,...wrong],hint,explanation}
}
