import {species,elements,gear,slots,stages,areas,themes,skillText,spellFor} from './data.js'
import {fresh,ProtectedSaveError,starter,stats,xpNeeded,trainingCost,train,evolve,evolveCost,upgradeSkill,summon,equip,teamFor,issueBattle,settle,settleVictoryQuiz,decode,load,save} from './game.js'
import {makeBattle,tick,affinity,findUnit,selectEnemy,useCommand} from './battle.js'
import {categories,draw,answerQuestion,csv,shuffle} from './study.js'
import {art,icon} from './art.js'
import {arenaView,updateArena,battleEffect,commandNote} from './arena.js'
import {makePreparation,canAnswer,answerPreparation,initialCP} from './preparation.js'

const app=document.querySelector('#app')
const loaded=load(localStorage)
let state=loaded.state, page='home', selectedStage=Math.min(50,state.cleared+1), selectedMonster=null, detailTab='育成', filter='', areaFilter=Math.min(4,Math.floor(state.cleared/10))
let battle=null,ticket=null,reward=null,frame,lastFrame,problem=null,feedback=null,hintUsed=false,studyStart=0
let preparation=null,bonusFeedback=null
let toastTimer,saveError=loaded.error,protectedSave=loaded.raw,audio
const nav=[['home','ホーム'],['adventure','冒険'],['team','チーム編成'],['monsters','モンスター'],['summon','召喚'],['study','修行'],['dex','図鑑'],['records','学習記録'],['settings','設定']]
const titles={...Object.fromEntries(nav),detail:'モンスター詳細',battle:'指揮バトル',prepare:'戦闘準備',result:'戦闘結果'}
const resources={gold:'ゴールド',stones:'通常召喚石',rare:'レア召喚石',material:'進化素材',xp:'経験値'}
const resourceIcons={gold:'coin',stones:'summon',rare:'summon',material:'evolve'}
const sp=m=>species[m.kind]
const name=m=>sp(m).names[m.form-1]
const nfmt=n=>Number(n).toLocaleString('ja-JP')
const fmtStat=(k,v)=>k==='crit'?(v*100).toFixed(1)+'%':k==='speed'?v.toFixed(2):Math.round(v)
const attrs={hp:'HP',atk:'攻撃力',def:'防御力',speed:'攻撃速度',crit:'クリティカル'}
const btn=(text,action,data='',cls='')=>`<button class="${cls}" data-action="${action}" ${data}>${text}</button>`
const link=(text,to,cls='')=>btn(text,'nav',`data-to="${to}"`,cls)
const badge=el=>`<span class="element e${elements.indexOf(el)}"><i></i>${el}</span>`
const value=m=>`data-id="${m.id}"`
const heading=(label,title,sub='')=>`<header class="page-heading"><div class="eyebrow">${label}</div><h1>${title}</h1>${sub?`<p>${sub}</p>`:''}</header>`
function persist(){
 if(typeof protectedSave==='string')return
 try{save(localStorage,state);saveError=false}
 catch(error){
  saveError=true
  if(error instanceof ProtectedSaveError){
   protectedSave=error.raw
   if(page==='settings')render()
   toast('保存を一時停止しました。設定で元のデータを確認できます。')
  }else toast('自動保存できません。設定からセーブを書き出せます。')
 }
 const indicator=document.querySelector('.saved')
 if(indicator)indicator.textContent=saveIndicator()
}
const saveIndicator=()=>typeof protectedSave==='string'?'保存を保護中':saveError?'保存エラー':'自動保存オン'
function replaceSave(incoming){
 try{save(localStorage,incoming,{replaceCorrupt:true})}
 catch{toast('保存できませんでした。元の状態を維持しています。');return false}
 state=incoming;protectedSave=undefined;saveError=false
 problem=null;feedback=null;battle=null;ticket=null;reward=null;preparation=null;bonusFeedback=null
 cancelAnimationFrame(frame)
 selectedStage=Math.min(50,state.cleared+1);areaFilter=Math.floor((selectedStage-1)/10)
 go('home');return true
}
function toast(text){
 const node=document.querySelector('#toast')
 node.textContent=text;node.classList.add('visible')
 clearTimeout(toastTimer);toastTimer=setTimeout(()=>node.classList.remove('visible'),2850)
}
function tone(type='win'){
 if(state.mute||!state.volume||!window.AudioContext)return
 try{
  audio ||= new AudioContext()
  if(audio.state==='suspended')void audio.resume().catch(()=>{})
  const voices={loss:[310,246],hit:[130],magic:[520,680],blast:[95,58],heal:[480,660,830],
   shield:[220,330],warning:[250,250],ultimate:[180,360,720,920],win:[392,523,659]}
  const frequencies=voices[type]||voices.win
  frequencies.forEach((f,i)=>{
   const osc=audio.createOscillator(), gain=audio.createGain(), time=audio.currentTime+i*.09
   osc.frequency.value=f;gain.gain.setValueAtTime(state.volume*.12,time);gain.gain.exponentialRampToValueAtTime(.001,time+.15)
   osc.connect(gain).connect(audio.destination);osc.start(time);osc.stop(time+.16)
  })
 }catch{/* Sound is optional when a browser denies audio. */}
}
function download(name,text,type){
 const url=URL.createObjectURL(new Blob([text],{type})),a=document.createElement('a')
 a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)
}
function go(next){
 if(page==='battle'&&battle&&!battle.result){toast('戦闘が終わるまでお待ちください。');return}
 if(['study','prepare','result'].includes(page)&&next!==page&&next!=='prepare'){window.speechSynthesis?.cancel();problem=null;feedback=null}
 if(next==='team'&&state.tutorial===1){state.tutorial=2;persist()}
 page=next;render();window.scrollTo(0,0)
}
function render(){
 if(page==='battle'){
  document.querySelector('#toast').classList.remove('visible')
  app.innerHTML=`<main id="content" class="combat-main">${arenaView(battle,stages[ticket.stage-1],{reduced:state.reduceEffects,tutorial:state.tutorial!==-1&&!state.skipCommandHelp})}</main>`
  updateArena(battle)
  return
 }
 app.innerHTML=`<div class="shell">
 <aside class="sidebar"><button class="brand" data-action="nav" data-to="home"><span class="crest">${icon('monsters',23)}</span><span>モンスターテイマーズ<small>MONSTER TAMERS</small></span></button>
 <div class="nav-caption">冒険者メニュー</div>
 <nav aria-label="メインメニュー">${nav.map(([id,label])=>`<button data-action="nav" data-to="${id}" class="nav-link ${(id===page||id==='monsters'&&page==='detail'||id==='adventure'&&['prepare','battle','result'].includes(page))?'active':''}">${icon(id,19)}<span>${label}</span></button>`).join('')}</nav>
 <div class="sidebar-bottom"><span class="save-dot"></span><span class="saved">${saveIndicator()}</span></div></aside>
 <div class="workspace"><header class="topbar"><div class="crumb">${icon('home',16)} <span>テイマーギルド</span><span class="slash">/</span><strong>${titles[page]}</strong></div><div class="wallet">${Object.entries(resourceIcons).map(([key,i])=>`<span class="currency ${key}" title="${resources[key]}" aria-label="${resources[key]} ${state[key]}">${icon(i,16)} <b>${nfmt(state[key])}</b></span>`).join('')}</div></header>
 <main id="content">${views[page]()}</main>
 <footer><span>モンスターテイマーズ</span><button data-action="affinity">${icon('dex',15)} 属性相性</button></footer></div></div>`
}
const tutorialHints=[
 ['最初の仲間を選ぼう','3体の候補から、冒険をともにするモンスターを選びます。','仲間を選ぶ','starter-dialog'],
 ['チームを確認しよう','前衛が攻撃を受け止め、後衛が仲間を支援します。','チーム編成','team'],
 ['初めての戦闘へ','始まりの草原で最初のステージに挑戦しましょう。','冒険へ','adventure'],
 ['戦闘報酬を確認しよう','ゴールドと経験値を使って、次の冒険に備えましょう。','報酬を見る','result'],
 ['仲間を強化しよう','モンスター詳細からゴールドでレベルを上げましょう。','モンスターへ','monsters'],
 ['初めての修行','問題を一問解いて、育成に役立つ報酬を獲得しましょう。','修行へ','study'],
 ['召喚に挑戦しよう','召喚石を使って新しい仲間を迎えましょう。','召喚へ','summon'],
 ['属性相性を確認しよう','得意な属性の相手を選ぶと、戦闘が有利になります。','相性表を見る','affinity']
]
function tutorial(){
 const step=state.tutorial,t=tutorialHints[step]
 if(!t)return ''
 return `<section class="tutorial panel"><div class="step-icon">${icon('dex',21)}</div><div><div class="eyebrow">チュートリアル　${step+1} / 8</div><h3>${t[0]}</h3><p>${t[1]}</p></div><div class="tutorial-actions">${['starter-dialog','affinity'].includes(t[3])?btn(t[2],t[3],'','small primary'):link(t[2],t[3],'small primary')}${btn('スキップ','skip','','text-button')}</div></section>`
}
const quickLinks=[['team','チーム編成','前衛と後衛の配置を見直す'],['summon','モンスター召喚','召喚石で新しい仲間を迎える'],['study','修行','問題を解いて育成素材を集める'],['dex','モンスター図鑑','36種類の進化形態を見る']]
function home(){
 const next=stages[Math.min(state.cleared,49)]
 return `<section class="hero"><div class="hero-copy"><div class="eyebrow"><i></i> 冒険者の拠点</div><h1>仲間とともに、<br>未知の世界へ。</h1><p>モンスターを集め、育て、編成し、<br>果てしない冒険に旅立とう。</p>${btn('冒険をはじめる <span>→</span>','home-start','','primary hero-button')}</div><div class="hero-art">${art(0,3)}${art(6,2)}${art(2,1)}</div><div class="hero-area">${icon('adventure',15)} ${areas[next.area]}</div></section>
 ${tutorial()}
 <section class="section"><div class="section-head"><div><h2>冒険の進捗</h2></div><span>クリア済み ${state.cleared} / 50</span></div><div class="regions">${areas.map((a,i)=>`<button class="region region-${i} ${i===next.area?'current':''}" data-action="region" data-id="${i}"><div class="region-top"><span>エリア ${String(i+1).padStart(2,'0')}</span>${icon(i<=next.area?'adventure':'settings',16)}</div><h3>${a}</h3><span class="range">STAGE ${i*10+1}–${i*10+10}</span><div class="track"><i style="width:${Math.max(0,Math.min(10,state.cleared-i*10))*10}%"></i></div></button>`).join('')}</div></section>
 <section class="section"><div class="section-head"><h2>ギルドの施設</h2></div><div class="quick-grid">${quickLinks.map(([id,label,desc])=>`<button class="panel quick" data-action="nav" data-to="${id}"><span class="quick-icon ${id}">${icon(id,22)}</span><span><strong>${label}</strong><small>${desc}</small></span><span class="arrow">›</span></button>`).join('')}</div></section>`
}
function adventure(){
 const stage=stages[selectedStage-1]||stages[0], allies=teamFor(state)
 return `${heading('ADVENTURE','冒険','ステージを選び、敵の編成を確認してから挑戦しましょう。')}<div class="tabs">${areas.map((a,i)=>btn(a,'region',`data-id="${i}"`,areaFilter===i?'selected':'')).join('')}</div>
 <div class="split"><section class="panel padded"><h2>${areas[areaFilter]}</h2><p class="muted">攻略テーマ　${themes[areaFilter]}</p><div class="stage-grid">${stages.filter(x=>x.area===areaFilter).map(x=>btn(`<b>${String(x.number).padStart(2,'0')}</b><small>${x.number<=state.cleared?'クリア':x.boss|| (x.number>state.cleared+1?'未解放':'挑戦可能')}</small>`,'stage',`data-id="${x.number}"`,`stage ${stage===x?'selected':''} ${x.number>state.cleared+1?'locked':''}`)).join('')}</div></section>
 <section class="panel padded"><div class="eyebrow">STAGE ${String(stage.number).padStart(2,'0')}　${stage.boss}</div><h2>敵の編成</h2><div class="enemy-list">${stage.enemies.map(m=>`<div>${art(m.kind,m.form,true)}<div><strong>${name(m)} ${badge(sp(m).element)}</strong><small>${m.pos<2?'前衛':'後衛'} · Lv.${m.level} · ${spellFor(m)} Lv.${m.skillLevel}　${skillText[sp(m).skill]}</small></div></div>`).join('')}</div>
 <h3>味方チーム</h3><p class="muted">${allies.map(m=>`${name(m)}（${m.pos<2?'前':'後'}）`).join('、')||'仲間を選択するとチームが編成されます。'}</p><div class="row">${link('編成を確認','team')}${!state.monsters.length?btn('最初の仲間を選ぶ','starter-dialog','','primary'):btn(stage.number<=state.cleared?'再挑戦':'戦闘開始','battle-start',stage.number>state.cleared+1||!allies.length?'disabled':'','primary')}</div></section></div>`
}
function team(){
 return `${heading('FORMATION','チーム編成','前衛は最大2体、後衛は最大3体。攻撃・防御・回復を組み合わせましょう。')}${!state.monsters.length?btn('最初の仲間を選ぶ','starter-dialog','','primary'):''}<section class="formation">${state.team.map((id,i)=>{
 const m=state.monsters.find(x=>x.id===id)
 return `<div class="panel slot"><div class="eyebrow">${i<2?'前衛':'後衛'} ${i<2?i+1:i-1}</div>${m?art(m.kind,m.form):`<div class="empty-art">${icon('team',32)}</div>`}<label><span class="sr-only">配置 ${i+1}</span><select data-field="team" data-slot="${i}"><option value="">空き枠</option>${state.monsters.map(x=>`<option value="${x.id}" ${id===x.id?'selected':''}>${name(x)} Lv.${x.level} #${x.id}</option>`).join('')}</select></label>${m?`<small>${badge(sp(m).element)} ${sp(m).role}</small>`:''}</div>`
 }).join('')}</section><div class="row section">${link('冒険へ','adventure','primary')}${btn('属性相性','affinity')}</div>`
}
function monsters(){
 const list=state.monsters.filter(m=>!filter||sp(m).element===filter)
 return `${heading('MONSTERS','モンスター',`所持 ${state.monsters.length} 体`)}<div class="tabs">${['',...elements].map(el=>btn(el||'すべて','filter',`data-id="${el}"`,filter===el?'selected':'')).join('')}</div><div class="monster-grid">${list.map(m=>`<button class="panel monster-card" data-action="detail" ${value(m)}><div class="monster-art e${elements.indexOf(sp(m).element)}">${badge(sp(m).element)}${art(m.kind,m.form)}<span>Lv.${m.level}</span></div><div class="monster-label"><strong>${name(m)}</strong><small>${sp(m).role} · ${sp(m).rare?'レア':'通常'}</small></div></button>`).join('')||'<p class="muted">この条件のモンスターはいません。</p>'}</div>`
}
function statRows(m){const st=stats(m);return Object.entries(attrs).map(([k,label])=>`<div><span>${label}</span><b>${fmtStat(k,st[k])}</b></div>`).join('')}
function detail(){
 const m=state.monsters.find(x=>x.id===selectedMonster)
 if(!m)return monsters()
 const s=sp(m), duplicates=state.monsters.filter(x=>x.id!==m.id&&x.kind===m.kind&&!state.team.includes(x.id))
 return `${heading(s.family,name(m),`Lv.${m.level}　形態 ${m.form} / 3　${s.role}　${s.rare?'レア':'通常'}`)}<div class="tabs">${link('一覧に戻る','monsters')}${['育成','装備'].map(t=>btn(t,'detail-tab',`data-id="${t}"`,detailTab===t?'selected':'')).join('')}</div><div class="split">
 <section class="panel padded portrait e${elements.indexOf(s.element)}">${badge(s.element)}${art(m.kind,m.form)}<div class="stat-grid">${statRows(m)}</div><p>経験値 ${m.level===50?'最大':`${m.xp} / ${xpNeeded(m)}`}</p></section>
 <section class="panel padded">${detailTab==='育成'?`<h2>育成・進化</h2><div class="action-stack"><article><h3>レベル強化</h3><p>${m.level===50?'最大レベルに到達しました。':`${trainingCost(m)} ゴールドで1レベル上がります。`}</p>${btn('レベルを上げる','train',m.level===50||state.gold<trainingCost(m)?'disabled':'','primary')}</article>
 <article><h3>${spellFor(m)}　Lv.${m.skillLevel}</h3><p>${skillText[s.skill]}。最大Lv.5。</p><div class="row">${btn(`強化 · ${110*m.skillLevel} G`,'skill',m.skillLevel===5||state.gold<110*m.skillLevel?'disabled':'')}${duplicates.length?btn('重複個体を素材にする','duplicate',m.skillLevel===5?'disabled':''):''}</div></article>
 <article><h3>進化</h3><p>${m.form===3?'最終形態です。':`${s.names[m.form]}へ進化。Lv.${m.form===1?10:25}以上、進化素材${evolveCost(m)}個が必要です。`}</p>${btn('進化する','evolve',m.form===3||m.level<(m.form===1?10:25)||state.material<evolveCost(m)?'disabled':'')}</article></div>`:
 `<h2>装備</h2><p class="muted">選択すると変更前後の能力を確認できます。</p><div class="action-stack">${slots.map((label,i)=>`<article><label class="stack">${label}<select data-field="gear" data-slot="${i}"><option value="">装備なし</option>${state.items.filter(id=>gear[id].slot===i).map(id=>`<option value="${id}" ${m.items[i]===id?'selected':''}>${gear[id].name} · ${gear[id].rarity}</option>`).join('')}</select></label><small>${m.items[i]===null?'未装備':Object.entries(gear[m.items[i]].bonus).filter(([,v])=>v).map(([k,v])=>`${attrs[k]} +${fmtStat(k,v)}`).join('、')}</small></article>`).join('')}</div>`}</section></div>`
}
function summoning(){
 return `${heading('SUMMON','召喚','召喚石を使って、新たな仲間を迎えましょう。')}<div class="summon-grid">${[false,true].map(rare=>`<section class="panel summon-card ${rare?'rare':''}"><div class="portal-art">${icon('summon',70)}</div><h2>${rare?'レア召喚':'通常召喚'}</h2><p>レア ${rare?65:15}％ ／ 通常 ${rare?35:85}％</p><p>所持 ${rare?state.rare:state.stones} 個</p>${btn('1回召喚する','summon',`data-id="${rare?1:0}" ${(rare?state.rare:state.stones)&&state.monsters.length?'':'disabled'}`,'primary')}</section>`).join('')}</div><section class="section panel padded"><h3>召喚確率と救済</h3><p>同じレアリティ内の系統は等確率（通常8系統、レア4系統）。9回連続で通常が出ると、次の召喚でレアが確定します。現在 ${state.pity} / 9 回。</p><p>重複した仲間はモンスター詳細でスキル強化に使えます。${state.monsters.length?'':' まずホームから最初の仲間を選びましょう。'}</p></section>`
}
const lore=['成長するほど翼が熱を帯び、尾に小さな火をともす。','火の粉を羽根に集め、群れを守る。','水滴を蓄え、傷ついた仲間に分ける。','潮の流れに身を隠し、毒を牙にためる。','風を読み、敵より早く飛びかかる。','高く舞い上がり、後列の隙を見つける。','岩を重ね、仲間を守る壁になる。','地面を踏み鳴らし、道を切り開く。','角に星の光を宿し、群れを癒やす。','翼で空気を集め、仲間の動きを助ける。','足音を立てずに近づき、相手の力を奪う。','長い角と重い影で、ひときわ強い一撃を放つ。']
function dex(){
 return `${heading('BESTIARY','モンスター図鑑','12系統、36種類の進化形態を収録。')}<div class="row section">${btn('属性相性表','affinity')}</div><div class="monster-grid">${species.flatMap(s=>s.names.map((label,i)=>`<button class="panel monster-card" data-action="dex-card" data-id="${s.id}" data-form="${i+1}"><div class="monster-art e${elements.indexOf(s.element)}">${badge(s.element)}${art(s.id,i+1)}<span>形態 ${i+1}</span></div><div class="monster-label"><strong>${label}</strong><small>${s.family} · ${s.role}</small></div></button>`)).join('')}</div>`
}
function questionCard(next=''){
 return `<div class="question"><div class="eyebrow">Lv.${problem.level}　${problem.category}　${problem.type==='fixed'?'固定問題':'動的問題'}</div><h2>${problem.prompt}</h2><div class="row">${btn('読み上げ','speak')}${btn('ヒント','hint',feedback?'disabled':'')}</div>${hintUsed?`<p class="tip">${problem.hint}</p>`:''}<div class="answers">${problem.options.map((o,i)=>btn(`<b>${i+1}</b> ${o}`,'answer',`data-id="${i}" ${feedback?'disabled':''}`,feedback&&o===problem.answer?'correct':'')).join('')}</div>
 ${feedback?`<div class="tip ${feedback.correct?'good':''}"><strong>${feedback.correct?'正解！':'もう一歩でした'}</strong><p>${problem.explanation}</p>${Object.keys(feedback.reward).length?`<p>${studyRewardText(feedback.reward)}</p>`:feedback.correct?'<p>復習の正解として学習記録に追加しました。</p>':''}</div>${next}`:''}</div>`
}
function prepare(){
 const left=preparation.limit-preparation.answered.size
 const stage=stages[preparation.stage-1]
 return `${heading('MISSION PREPARATION',`ステージ ${stage.number}　戦闘準備`,'正解するごとに指揮ポイントが1増えます。途中からでも出撃できます。')}
 <section class="panel padded combat-quiz">
 <div class="prep-status"><span>回答 <b>${preparation.answered.size} / ${preparation.limit}</b>　正解 <b>${preparation.correct}</b></span>
 <strong>${icon('summon',21)} <span data-prep-cp>${initialCP(preparation.correct)} CP</span></strong></div>
 ${questionCard(left?btn('次の問題','question','','primary'):'')}
 <div class="row section">${btn(preparation.answered.size?'このCPで出撃':'スキップして出撃','deploy','','primary')}${link('冒険に戻る','adventure')}</div></section>`
}
function study(){
 return `${heading('TRAINING','修行','自分のペースで問題を解き、仲間の育成に役立つ報酬を獲得しましょう。')}<div class="study-layout"><section class="panel padded study-card">
 <div class="row between"><label>出題レベル <select data-field="level" ${problem&&!feedback?'disabled':''}>${Array.from({length:10},(_,i)=>`<option value="${i+1}" ${state.study.level===i+1?'selected':''}>Lv.${i+1}</option>`).join('')}</select></label>${link('学習記録','records')}</div>
 ${!problem?`<div class="study-intro">${icon('study',54)}<h2>修行をはじめる</h2><p>時間制限はありません。読み上げやヒントも利用できます。</p>${btn('問題を出す','question','','primary')}</div>`:
 questionCard(`<div class="row">${btn('次の問題','question','','primary')}${!feedback?.correct?btn('この問題に再挑戦','retry'):''}</div>`)}

 </section><aside class="panel padded"><h3>学習報酬</h3><div class="stat-grid">${[['正解報酬','100 G ＋ 編成中の経験値'],['3問ごと','通常召喚石'],['5問ごと','進化素材'],['10問ごと','レア召喚石'],['3・14・28問','修行装備']].map(([k,v])=>`<div><span>${k}</span><b>${v}</b></div>`).join('')}</div><p class="muted">同じ問題の正解報酬は1回です。動的問題は考え方の異なる復習で最大2回、25 Gを受け取れます。</p></aside></div>`
}
function records(){
 const r=state.study.records, first=r.filter(x=>x.first), correct=first.filter(x=>x.correct).length
 const rate=list=>list.length?`${Math.round(list.filter(x=>x.correct).length/list.length*100)}%`:'—'
 const dates=[...new Set(r.map(x=>x.date))].reverse()
 const categoriesWithData=categories.map(c=>[c,first.filter(x=>x.category===c)]).filter(([,l])=>l.length).sort((a,b)=>a[1].filter(x=>x.correct).length/a[1].length-b[1].filter(x=>x.correct).length/b[1].length)
 return `${heading('STUDY LOG','学習記録')}<div class="metric-grid">${[['学習問題数',first.length],['初回正答数',correct],['初回正答率',rate(first)],['学習時間',Math.floor(r.reduce((a,x)=>a+x.seconds,0)/60)+'分'],['ヒント使用',r.filter(x=>x.hint).length],['再挑戦',r.length-first.length],['現在の難易度','Lv.'+state.study.level],['苦手分野',categoriesWithData[0]&&rate(categoriesWithData[0][1])!=='100%'?categoriesWithData[0][0]:'—']].map(([k,v])=>`<div class="panel metric"><span>${k}</span><strong>${v}</strong></div>`).join('')}</div>
 <div class="split section"><section class="panel padded"><h2>分野別正答率</h2><div class="stat-grid">${categories.map(c=>`<div><span>${c}</span><b>${rate(first.filter(x=>x.category===c))}</b></div>`).join('')}</div></section><section class="panel padded"><h2>難易度別正答率</h2><div class="stat-grid">${Array.from({length:10},(_,i)=>`<div><span>Lv.${i+1}</span><b>${rate(first.filter(x=>x.level===i+1))}</b></div>`).join('')}</div></section></div>
 <section class="panel padded section"><h2>日別の履歴</h2><div class="stat-grid">${dates.map(d=>`<div><span>${d}</span><b>${r.filter(x=>x.date===d).length}回答</b></div>`).join('')||'<p>記録はまだありません。</p>'}</div>${btn('CSVを出力','csv')}</section>`
}
function settings(){
 return `${heading('SETTINGS','設定')}<div class="split"><section class="panel padded"><h2>サウンド</h2><div class="action-stack"><label>音量 <input type="range" min="0" max="100" value="${Math.round(state.volume*100)}" data-field="volume"></label><label><input type="checkbox" data-field="mute" ${state.mute?'checked':''}> 消音</label><label><input type="checkbox" data-field="effects" ${state.reduceEffects?'checked':''}> 発光・画面振動を軽減</label></div></section><section class="panel padded"><h2>セーブデータ</h2><p>このブラウザに自動保存されます。バックアップの書き出しと読み込みができます。</p>${typeof protectedSave==='string'?`<p class="tip">読み込めないセーブを保護しています。元データを保存したうえで、バックアップを読み込むか新規開始を選べます。</p><div class="row">${btn('元データをダウンロード','export-corrupt')}${btn('新規開始','new-save')}</div>`:''}<div class="row">${btn('エクスポート','export')}${btn('インポート','import')}<input type="file" accept=".json,application/json" data-field="file" hidden></div></section></div>`
}
const rewardText=r=>Object.entries(r).filter(([k,v])=>resources[k]&&v).map(([k,v])=>`${resources[k]} +${nfmt(v)}`).join('　')
function studyRewardText(r){
 return [rewardText(r),r.studyXp?`編成中の仲間に経験値 合計+${nfmt(r.studyXp)}`:'',
  r.levels?`レベルアップ 計${r.levels}回`:'',r.item?`装備「${r.item}」を獲得`:''].filter(Boolean).join('　')
}
function result(){
 if(!battle?.result)return `${heading('BATTLE RESULT','戦闘結果')}${link('冒険へ','adventure','primary')}`
 const outcome={win:'勝利',loss:'敗北',draw:'引き分け'}[battle.result]
 return `<div class="result-banner ${battle.result}"><span class="eyebrow">BATTLE RESULT　STAGE ${ticket.stage}</span><h1>${outcome}</h1><p>${reward?.first?'初回クリア報酬':battle.result==='win'?(reward?.xp?'周回報酬':'このステージの周回報酬上限に達しました。'):'前衛に防御役を置き、属性相性や装備の組み合わせを見直しましょう。'}　${rewardText(reward||{})}</p></div>
 ${state.victoryQuiz?.serial===ticket.serial?`<section class="panel padded section combat-quiz"><h2>問題に正解してゴールド2倍</h2>
 ${bonusFeedback!==null?`<p>${bonusFeedback?`追加 ${bonusFeedback} ゴールドを獲得しました。`:'通常報酬を獲得済みです。'}</p>${problem?questionCard():''}`:problem?questionCard():btn('ボーナス問題に挑戦','victory-question','','primary')}</section>`:''}
 <section class="panel padded section"><h2>戦闘統計</h2><div class="combat-table" role="table" aria-label="戦闘統計"><div role="row"><b role="columnheader">モンスター</b><b role="columnheader">与ダメージ</b><b role="columnheader">回復</b><b role="columnheader">被ダメージ</b></div>${battle.units.map(m=>`<div role="row"><span role="cell">${badge(m.element)} ${name(m)} <small>${m.side==='ally'?'味方':'敵'}</small></span><span role="cell">${Math.round(m.done)}</span><span role="cell">${Math.round(m.healed)}</span><span role="cell">${Math.round(m.taken)}</span></div>`).join('')}</div></section>
 <div class="row section">${btn('報酬を確認して冒険に戻る','finish','','primary')}${battle.result==='win'?'':`${btn('再挑戦','retry-battle')}${link('チーム編成を変更する','team')}${link('モンスターを強化する','monsters')}${link('修行して強くなる','study')}`}</div>`
}
function openPreparation(){
 preparation=makePreparation(selectedStage)
 window.speechSynthesis?.cancel()
 problem=draw(state,Math.random,q=>canAnswer(preparation,q))
 feedback=null;hintUsed=false;studyStart=performance.now()
 go('prepare')
}
function startBattle(){
 if(!preparation)return
 ticket=issueBattle(state,preparation.stage)
 if(!ticket)return
 persist()
 tone('hit')
 battle=makeBattle(teamFor(state),stages[ticket.stage-1].enemies,Math.random,{correct:preparation.correct})
 preparation=null;bonusFeedback=null
 lastFrame=performance.now()
 go('battle')
 frame=requestAnimationFrame(animate)
}
function showBattleEvents(events){
 for(const e of events)battleEffect(e,{reduced:state.reduceEffects,sound:tone})
}
function completeBattle(){
 reward=settle(state,ticket,battle.result)
 if(state.tutorial===2&&battle.result==='win')state.tutorial=3
 persist()
 if(battle.boss&&battle.result==='win'){
  const boss=document.getElementById(battle.boss.key)
  if(boss)showBattleEvents([{from:boss.id,to:boss.id,type:'boss-defeat',label:'ボス撃破！'}])
 }
 const current=battle
 setTimeout(()=>{
  if(page!=='battle'||battle!==current)return
  tone(battle.result==='win'?'win':'loss');go('result')
 },state.reduceEffects?120:850)
}
function animate(now){
 if(page!=='battle')return
 tick(battle,Math.min(.15,(now-lastFrame)/1000))
 lastFrame=now
 updateArena(battle);showBattleEvents(battle.events)
 if(battle.result)completeBattle()
 else frame=requestAnimationFrame(animate)
}
function dialog(title,body){
 document.querySelector('dialog')?.remove()
 const dlg=document.createElement('dialog')
 dlg.innerHTML=`<div class="dialog-head"><h2>${title}</h2>${btn('閉じる','close','','text-button')}</div>${body}`
 dlg.addEventListener('click',ev=>{if(ev.target===dlg)dlg.close()})
 dlg.addEventListener('close',()=>dlg.remove(),{once:true})
 document.body.append(dlg);dlg.showModal()
}
function showAffinity(){
 if(state.tutorial===7){state.tutorial=8;persist();if(page==='home')render()}
 dialog('属性相性',`<p>火 → 風 → 土 → 水 → 火。光と闇は互いに有利です。</p><table class="affinity"><thead><tr><th scope="col">攻＼防</th>${elements.map(e=>`<th scope="col">${e}</th>`).join('')}</tr></thead><tbody>${elements.map(a=>`<tr><th scope="row">${a}</th>${elements.map(b=>`<td class="${affinity(a,b)===1.5?'good':''}">${affinity(a,b).toFixed(affinity(a,b)===.75?2:1)}</td>`).join('')}</tr>`).join('')}</tbody></table>`)
}
function chooseStarter(){
 if(state.monsters.length){go('team');return}
 dialog('最初の仲間を選ぶ',`<div class="starter-grid">${[0,2,4].map(k=>btn(`${art(k)}<strong>${species[k].names[0]}</strong><small>${species[k].element} · ${species[k].role}</small>`,'starter',`data-id="${k}"`)).join('')}</div>`)
}
function monsterEffect(m,title){
 document.querySelector('dialog')?.close()
 dialog(title,`<div class="reveal">${art(m.kind,m.form)}<h3>${name(m)}</h3><p>${badge(sp(m).element)}　形態 ${m.form}　${sp(m).rare?'レア':'通常'}</p></div>`)
 tone()
}
function nextQuestion(retry=false){
 window.speechSynthesis?.cancel()
 if(!retry)problem=draw(state,Math.random,page==='prepare'?q=>canAnswer(preparation,q):undefined)
 else problem={...problem,options:shuffle(problem.options)}
 feedback=null;hintUsed=false;studyStart=performance.now();persist();render()
}
const views={home,adventure,team,monsters,detail,summon:summoning,study,dex,records,settings,prepare,result}
document.addEventListener('click',event=>{
 const button=event.target.closest('[data-action]')
 if(!button||button.disabled)return
 const {action,id,to,form}=button.dataset
 const m=state.monsters.find(x=>x.id===selectedMonster)
 switch(action){
 case 'nav':go(to);break
 case 'close':button.closest('dialog')?.close();break
 case 'skip':state.tutorial=-1;persist();render();break
 case 'home-start':if(!state.monsters.length)chooseStarter();else go('adventure');break
 case 'starter-dialog':chooseStarter();break
 case 'starter':
  if(starter(state,Number(id))){
   if(state.tutorial===0)state.tutorial=1
   persist();button.closest('dialog').close();go('home');toast('最初の仲間が加わりました')
  }break
 case 'region':areaFilter=Number(id);selectedStage=Math.min((areaFilter+1)*10,Math.max(areaFilter*10+1,state.cleared+1));go('adventure');break
 case 'stage':selectedStage=Number(id);render();break
 case 'battle-start':openPreparation();break
 case 'retry-battle':selectedStage=ticket.stage;openPreparation();break
 case 'deploy':startBattle();break
 case 'victory-question':if(state.victoryQuiz?.serial===ticket.serial&&!state.victoryQuiz.used&&bonusFeedback===null)nextQuestion();break
 case 'pick-unit':{
  const unit=findUnit(battle,id)
  battle.inspectKey=id
  if(unit.side==='ally'){battle.allyKey=id;if(unit.hp<=0)commandNote('戦闘不能の味方は復活のみ指定できます。')}
  else{const reason=selectEnemy(battle,id);if(reason)commandNote(reason)}
  updateArena(battle);break
 }
 case 'unit-detail':{
  const unit=findUnit(battle,battle.inspectKey||battle.allyKey)
  if(unit){
   const wasPaused=battle.paused
   battle.paused=true;updateArena(battle)
   dialog(name(unit),`<p>${badge(unit.element)} Lv.${unit.level}　HP ${Math.round(unit.hp)} / ${Math.round(unit.max)}</p>
    <p>攻撃 ${Math.round(unit.atk)}　防御 ${Math.round(unit.def)}　速度 ${unit.speed.toFixed(2)}　会心 ${Math.round(unit.crit*100)}％</p>`)
   document.querySelector('dialog').addEventListener('close',()=>{battle.paused=wasPaused;updateArena(battle)},{once:true})
  }
  break
 }
 case 'battle-auto':battle.auto=!battle.auto;updateArena(battle);break
 case 'battle-skip-help':state.skipCommandHelp=true;button.closest('.battle-help').remove();persist();break
 case 'command':{
  const offset=battle.events.length, response=useCommand(battle,id)
  if(response.ok)showBattleEvents(battle.events.slice(offset))
  else commandNote(response.reason)
  updateArena(battle);break
 }
 case 'speed':
  battle.speed=Number(id)
  document.querySelectorAll('[data-action="speed"]').forEach(b=>b.setAttribute('aria-pressed',b===button))
  break
 case 'pause':battle.paused=!battle.paused;button.textContent=battle.paused?'再開':'一時停止';updateArena(battle);break
 case 'finish':
  if(state.tutorial===3)state.tutorial=4
  selectedStage=Math.min(50,state.cleared+1);areaFilter=Math.floor((selectedStage-1)/10)
  persist();go('adventure');break
 case 'filter':filter=id;render();break
 case 'detail':selectedMonster=Number(id);detailTab='育成';go('detail');break
 case 'detail-tab':detailTab=id;render();break
 case 'train':if(m&&train(state,m)){if(state.tutorial===4)state.tutorial=5;persist();render();toast('レベルが上がりました')}break
 case 'evolve':if(m&&evolve(state,m)){persist();render();monsterEffect(m,'進化しました')}break
 case 'skill':if(m&&upgradeSkill(state,m)){persist();render();toast('スキルを強化しました')}break
 case 'duplicate':{
  const d=state.monsters.find(x=>x.id!==m.id&&x.kind===m.kind&&!state.team.includes(x.id))
  if(d)dialog('重複モンスターを素材にする',`<p>${name(d)} #${d.id} を消費してスキルを1段階強化します。装備は所持品に戻ります。</p>${btn('素材にする','consume',`data-id="${d.id}"`,'primary')}`)
  break
 }
 case 'consume':if(m&&upgradeSkill(state,m,state.monsters.find(x=>x.id===Number(id)))){button.closest('dialog').close();persist();render();toast('スキルを強化しました')}break
 case 'summon':{
  const found=summon(state,id==='1')
  if(found){if(state.tutorial===6)state.tutorial=7;persist();render();monsterEffect(found,'新しい仲間が加わりました')}
  break
 }
 case 'affinity':showAffinity();break
 case 'dex-card':{
  const s=species[Number(id)], example={kind:s.id,form:Number(form),level:1}
  dialog(name(example),`<div class="reveal">${art(s.id,example.form)}</div><p>${badge(s.element)}　${s.family}・形態 ${form}　${s.role}</p><p>${lore[s.id]}${['',' 体格が変わり、魔力の装甲をまとう。',' 装甲に精気が集まり、周囲に光が浮かぶ。'][example.form-1]}</p><h3>${spellFor(example)}</h3><p>${skillText[s.skill]}</p><div class="stat-grid">${statRows(example)}</div>`);break
 }
 case 'equip-confirm':if(m&&equip(state,m,Number(button.dataset.slot),id===''?null:Number(id))){button.closest('dialog').close();persist();render();toast('装備を変更しました')}break
 case 'question':nextQuestion();break
 case 'retry':nextQuestion(true);break
 case 'hint':hintUsed=true;render();break
 case 'speak':
  if(window.speechSynthesis){
   speechSynthesis.cancel()
   const utterance=new SpeechSynthesisUtterance([problem.prompt,...problem.options].join('。'))
   utterance.lang='ja-JP';utterance.volume=state.mute?0:state.volume
   utterance.onerror=e=>{if(!['interrupted','canceled'].includes(e.error))toast('日本語の読み上げを利用できません')}
   speechSynthesis.speak(utterance)
  }else toast('このブラウザは読み上げに対応していません')
  break
 case 'answer':{
  if(!problem||feedback||!Object.hasOwn(problem.options,id))break
  const chosen=problem.options[Number(id)], right=chosen===problem.answer
  if(page==='prepare'&&!answerPreparation(preparation,problem,right))break
  if(page==='result'){
   bonusFeedback=settleVictoryQuiz(state,ticket,right)??0
  }
  feedback=answerQuestion(state,problem,problem.options[Number(id)],{hint:hintUsed,seconds:Math.round((performance.now()-studyStart)/1000)})
  if(page==='study'&&state.tutorial===5)state.tutorial=6
  if(feedback.correct)tone()
  persist();render();break
 }
 case 'csv':download('monster-tamers-study.csv',csv(state.study.records),'text/csv;charset=utf-8');break
 case 'export':download('monster-tamers-save.json',JSON.stringify(state,null,2),'application/json');break
 case 'export-corrupt':
  if(typeof protectedSave==='string')download('monster-tamers-original.json',protectedSave,'application/json')
  break
 case 'new-save':
  if(typeof protectedSave==='string'&&confirm('保護中のセーブを新しいデータに置き換えますか？')&&replaceSave(fresh()))toast('新しいゲームを開始しました')
  break
 case 'import':document.querySelector('[data-field="file"]').click();break
 }
})
document.addEventListener('change',async event=>{
 const input=event.target, {field,slot}=input.dataset
 switch(field){
 case 'team':{
  const i=Number(slot),id=Number(input.value)||null,prev=state.team.indexOf(id)
  if(id&&prev>=0)state.team[prev]=state.team[i]
  state.team[i]=id;persist();render();break
 }
 case 'gear':{
  const m=state.monsters.find(x=>x.id===selectedMonster), i=Number(slot)
  const id=input.value===''?null:Number(input.value), other=state.monsters.find(x=>x.id!==m.id&&id!==null&&x.items[i]===id)
  const items=[...m.items];items[i]=id;input.value=m.items[i]??''
  const before=stats(m),after=stats({...m,items})
  dialog(id===null?'装備を外す':gear[id].name,`<div class="stat-grid">${Object.entries(attrs).map(([k,label])=>`<div><span>${label}</span><b>${fmtStat(k,before[k])} → ${fmtStat(k,after[k])}</b></div>`).join('')}</div>${other?`<p>${name(other)} から移します。</p>`:''}${btn('変更を確定','equip-confirm',`data-id="${id??''}" data-slot="${i}"`,'primary')}`)
  break
 }
 case 'level':state.study.level=Number(input.value);state.study.window=[];persist();break
 case 'volume':state.volume=Number(input.value)/100;persist();tone();break
 case 'effects':state.reduceEffects=input.checked;persist();break
 case 'mute':state.mute=input.checked;persist();break
 case 'file':{
  const file=input.files[0]
  input.value=''
  if(!file)return
  try{
   const incoming=decode(await file.text())
   if(!confirm('現在のセーブを読み込んだデータで置き換えますか？'))return
   if(replaceSave(incoming))toast('セーブを読み込みました')
  }catch{toast('対応していない、または破損したセーブデータです')}
  break
 }
 }
})
render()
if(loaded.error)toast('セーブの読み込みに失敗しました。設定で元データの保護と復元を確認できます。')
