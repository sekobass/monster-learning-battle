import {areas,elements,species} from './data.js'
import {icon,art} from './art.js'
import {attackTarget,battleLimit,commands,commandStatus,findUnit,affinity,targetRestriction} from './battle.js'

const name=u=>species[u.kind].names[u.form-1]
const button=(label,action,attrs='')=>`<button data-action="${action}" ${attrs}>${label}</button>`
const rounded=n=>Math.round(n)
const health=u=>`${rounded(u.hp)} / ${rounded(u.max)}`
const hint=[
 '味方を選んで「強力攻撃」。通常の攻撃は自動で続きます。',
 'HPの減った味方を選んで「単体回復」。',
 '敵をタップすると狙いを変更できます。前衛が残る間、後衛は守られます。',
 '攻撃が重なる前に「鉄壁防御」で全員を守りましょう。',
 'ボスの予告が出たら「鉄壁防御」、またはボスを選んで「行動妨害」。'
]
const colors=['#ff8b45','#79e6ff','#b9f58d','#ffcd89','#fff1a0','#d8aaff']
const tint=u=>colors[elements.indexOf(u.element)]
export function arenaView(b,stage,{reduced,tutorial}){
 return `<div class="combat-screen ${reduced?'reduced-effects':''}">
 <header class="combat-top"><div class="combat-stage"><span class="eyebrow">STAGE ${String(stage.number).padStart(2,'0')}</span><strong>${areas[stage.area]}</strong></div>
 <div class="cp-display" aria-label="指揮ポイント"><span class="cp-icon">${icon('summon',19)}</span><div><small>指揮ポイント</small><b id="battle-cp"></b></div><div id="cp-pips" aria-hidden="true"></div></div>
 <div class="battle-options"><div><b id="clock">0 秒</b><small id="remaining">残り90秒</small></div>
 <div class="speed-controls">${[1,2,3].map(x=>button(x+'×','speed',`data-id="${x}" aria-pressed="${x===1}"`)).join('')}</div>
 ${button('一時停止','pause','id="pause"')}</div></header>
 <div class="team-health"><div><span>味方 HP</span><b id="ally-total"></b></div><div><span>敵 HP</span><b id="enemy-total"></b></div></div>
 <section class="arena command-arena biome-${stage.area}" aria-label="戦場">
  <div class="arena-grid" aria-hidden="true"></div>
  <div class="battle-overlay" aria-live="polite" hidden></div>
  ${stage.boss?`<div class="boss-hud"><div><b>${stage.boss} · ${name(b.boss)}</b><span id="boss-hp"></span></div><div class="boss-meter"><i></i></div><strong id="boss-warning"></strong></div>`:''}
  ${b.units.map(u=>`<button type="button" id="${u.key}" class="fighter ${u.side} pos-${u.pos} ${u.boss?'is-boss':''}" style="--unit-tint:${tint(u)}" data-action="pick-unit" data-id="${u.key}">
   <span class="fighter-label"><em>${u.element}</em> <strong>${name(u)}</strong> <small>Lv.${u.level}</small></span>
   <span class="hp" role="meter" aria-label="${name(u)}のHP" aria-valuemin="0" aria-valuemax="100" aria-valuenow="100"><i></i></span>
   <span class="hp-number">${health(u)}</span><span class="fighter-art">${art(u.kind,u.form,u.side==='enemy')}</span><span class="unit-status"></span></button>`).join('')}
 </section>
 <section class="command-deck" aria-label="指揮スキル">
  <div class="deck-top"><div id="command-selection"></div><div class="deck-controls">${button('手動','battle-auto','id="battle-auto" aria-pressed="false"')}${button('詳細','unit-detail','id="unit-detail"')}</div></div>
  <div class="command-grid">${Object.entries(commands).map(([k,v])=>`<button data-action="command" data-id="${k}" title="${v.description}" aria-label="${v.label}、${v.cost} CP、${v.description}"><span><b>${v.label}</b><em>${v.cost} CP</em></span><small>${v.description}</small></button>`).join('')}</div>
  <div class="deck-note"><span id="command-note" role="status"></span>${tutorial&&hint[stage.number-1]?`<span class="battle-help">${hint[stage.number-1]} ${button('説明を閉じる','battle-skip-help')}</span>`:''}</div>
 </section></div>`
}
function text(node,value){if(node.textContent!==value)node.textContent=value}
export function updateArena(b){
 const root=document.querySelector('.combat-screen')
 if(!root)return
 const get=id=>root.querySelector('#'+id), selected=findUnit(b,b.allyKey), enemy=attackTarget(b)
 text(get('battle-cp'),`${b.cp} / ${b.initialCP}`)
 const pips=get('cp-pips')
 if(pips.dataset.cp!==String(b.cp)){
  pips.dataset.cp=b.cp
  pips.innerHTML=Array.from({length:b.initialCP},(_,i)=>`<i class="${i<b.cp?'charged':''}"></i>`).join('')
 }
 text(get('clock'),`${Math.floor(b.time)} 秒`)
 text(get('remaining'),`残り ${Math.max(0,Math.ceil(battleLimit-b.time))} 秒`)
 for(const side of ['ally','enemy']){
  const list=b.units.filter(u=>u.side===side)
  text(get(side+'-total'),`${rounded(list.reduce((n,u)=>n+u.hp,0))} / ${rounded(list.reduce((n,u)=>n+u.max,0))}`)
 }
 const matchup=selected&&enemy?affinity(selected.element,enemy.element):1
 text(get('command-selection'),`味方 ${selected?name(selected):'—'}　→　${enemy?name(enemy):'—'}${matchup!==1?(matchup>1?'　属性有利':'　属性不利'):''}`)
 text(get('battle-auto'),b.auto?'AUTO':'手動')
 get('battle-auto').setAttribute('aria-pressed',b.auto)
 if(b.boss){
  text(get('boss-hp'),health(b.boss))
  root.querySelector('.boss-meter i').style.width=100*b.boss.hp/b.boss.max+'%'
  text(get('boss-warning'),b.warning>0?`必殺技まで ${Math.ceil(b.warning)} 秒`:b.enraged&&b.boss.hp>0?'猛攻態勢':'')
  root.querySelector('.boss-hud').classList.toggle('charging',b.warning>0)
 }
 for(const u of b.units){
  const node=get(u.key), percent=rounded(100*u.hp/u.max)
  node.querySelector('.hp i').style.width=percent+'%'
  node.querySelector('.hp').setAttribute('aria-valuenow',percent)
  text(node.querySelector('.hp-number'),health(u))
  node.classList.toggle('down',u.hp<=0)
  node.classList.toggle('shielded',u.shield>0||u.guard>0)
  node.classList.toggle('picked',u===selected||u===enemy)
  node.classList.toggle('blocked',u.side==='enemy'&&Boolean(targetRestriction(b,u)))
  node.setAttribute('aria-pressed',u===selected||u===enemy)
  text(node.querySelector('.unit-status'),u.hp<=0?'戦闘不能':[
   u.poison?.left>0&&'毒',u.stun>0&&'停止',u.guard>0||u.shield>0?'防御':null,u.buff>0||u.rally>0?'攻撃↑':null,u.weak>0&&'攻撃↓'
  ].filter(Boolean).join('・'))
 }
 for(const button of root.querySelectorAll('[data-action="command"]')){
  const id=button.dataset.id, reason=b.auto?'AUTOモード':commandStatus(b,id)
  button.disabled=Boolean(reason)
  button.title=reason||commands[id].description
 }
 const note=get('command-note')
 if(!note.dataset.message||performance.now()>Number(note.dataset.until)){
  text(note,b.cooldown>1e-7?`指揮 再使用まで ${Math.ceil(b.cooldown)} 秒`:'')
  delete note.dataset.message
 }
}
export function commandNote(message){
 const node=document.querySelector('#command-note')
 if(!node)return
 node.dataset.message=message;node.dataset.until=performance.now()+2600
 node.textContent=message
}
const effects={火:'flame',水:'water',風:'wind',土:'earth',光:'light',闇:'dark'}
export function battleEffect(e,{reduced,sound}){
 const from=document.getElementById(e.from),to=document.getElementById(e.to)
 if(!from||!to)return
 const arena=to.closest('.arena'), skipMotion=reduced||matchMedia('(prefers-reduced-motion: reduce)').matches
 const ability=e.type==='command'||e.type.startsWith('boss-')
 if(ability&&e.label){
  const banner=arena.querySelector('.battle-overlay')
  banner.textContent=e.label;banner.hidden=false
  banner.classList.toggle('danger',e.type.startsWith('boss-'))
  clearTimeout(banner.hideTimer);banner.hideTimer=setTimeout(()=>{banner.hidden=true},1050)
  sound(e.skill==='shield'?'shield':['mend','chorus','revive'].includes(e.skill)?'heal':e.type==='boss-warning'?'warning':'ultimate')
  if(!skipMotion&&(e.skill==='ultimate'||e.type==='boss-blast'))arena.animate([{transform:'translateX(0)'},{transform:'translateX(-4px)'},{transform:'translateX(4px)'},{transform:'translateX(0)'}],250)
 }
 if(e.value===undefined)return
 const healing=e.type==='heal', powerful=e.type==='command-hit'||e.type==='boss-hit'||e.value>=85
 const impact=()=>{
  if(!to.isConnected)return
  const label=document.createElement('span')
  label.className=`float ${e.critical?'critical':''} ${powerful?'huge':''} ${e.type}`
  label.textContent=[e.critical?'CRITICAL':null,e.match>1?'弱点！':e.match<1?'耐性':null,`${healing?'+':'−'}${e.value}`].filter(Boolean).join(' ')
  to.querySelector('.float')?.remove()
  to.append(label);setTimeout(()=>label.remove(),850)
  sound(healing?'heal':powerful?'blast':e.type==='hit'?'hit':'magic')
  if(skipMotion)return
  to.querySelector('.fighter-art').animate(healing?[{filter:'drop-shadow(0 0 12px #8ffa9a)'},{filter:'none'}]:[
   {transform:'translateX(0)',filter:'brightness(1.42)'},{transform:`translateX(${to.classList.contains('ally')?-9:9}px)`},{transform:'translateX(0)',filter:'none'}
  ],340)
  const burst=document.createElement('i')
  burst.className=`battle-burst ${healing?'healing':(e.shock?'lightning':effects[e.element])||''} ${powerful?'powerful':''}`
  burst.style.setProperty('--effect',healing?'#80ffa1':from.style.getPropertyValue('--unit-tint'))
  to.append(burst);setTimeout(()=>burst.remove(),460)
 }
 if(skipMotion||healing){impact();return}
 const fromRect=from.getBoundingClientRect(),toRect=to.getBoundingClientRect()
 const dx=toRect.x+toRect.width/2-fromRect.x-fromRect.width/2,dy=toRect.y+toRect.height*.62-fromRect.y-fromRect.height*.62
 const direction=from.classList.contains('ally')?1:-1
 from.querySelector('.fighter-art').animate([{transform:'translateX(0)'},{transform:`translateX(${-7*direction}px) scale(.94)`,offset:.25},{transform:`translateX(${direction*(e.type==='hit'?24:13)}px)`,offset:.57},{transform:'translateX(0)'}],340)
 const bolt=document.createElement('i')
 bolt.className=`battle-bolt ${(e.shock?'lightning':effects[e.element])||''} ${powerful?'powerful':''}`
 bolt.style.setProperty('--effect',from.style.getPropertyValue('--unit-tint'))
 from.append(bolt)
 const angle=Math.atan2(dy,dx)*180/Math.PI
 bolt.animate([{opacity:0,transform:`rotate(${angle}deg) scale(.45)`},{opacity:1,offset:.24},{opacity:.85,transform:`translate(${dx}px,${dy}px) rotate(${angle}deg) scale(1)`}],230).finished.then(()=>{bolt.remove();impact()})
}
