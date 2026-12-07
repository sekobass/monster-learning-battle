import {species,spellFor} from './data.js'
import {initialCP} from './preparation.js'
import {stats} from './game.js'
const beats={火:'風',風:'土',土:'水',水:'火',光:'闇',闇:'光'}
export function affinity(a,b){return beats[a]===b?1.5:beats[b]===a?.75:1}
export function target(list,back=false){
 const live=list.filter(x=>x.hp>0)
 return (back?live.find(x=>x.pos>=2):live.find(x=>x.pos<2))||live[0]
}
export function damage(a,b,power=1,critical=false){
 const atk=a.atk*(a.rally>0?1.30:a.buff>0?1.27:1)*(a.weak>0?.72:1)
 return Math.max(1,Math.round(atk*power*affinity(a.element,b.element)*(critical?1.55:1)*(b.shield>0?.50:b.guard>0?.58:1)*(b.charging?.72:1)/(1+b.def/(a.atk*1.65))))
}
export function makeBattle(allies,enemies,rng=Math.random,options={}){
 const make=(m,side)=>{const attributes=stats(m), sp=species[m.kind];return {...m,...attributes,key:side+m.pos,side,element:sp.element,max:attributes.hp,stun:0,actions:0,clock:m.pos*.12,done:0,taken:0,healed:0}}
 const units=[...allies.map(m=>make(m,'ally')),...enemies.map(m=>make(m,'enemy'))]
 const boss=options.boss===false?null:units.find(u=>u.side==='enemy'&&u.boss)
 if(boss){
  const resilience=1+Math.max(0,boss.level-12)*.010
  boss.hp*=resilience;boss.max=boss.hp
 }
 const cp=initialCP(options.correct)
 return {units,rng,time:0,speed:1,paused:false,result:null,events:[],carry:0,cp,initialCP:cp,cooldown:0,
  auto:false,autoAt:8,used:{},revived:false,allyKey:units.find(u=>u.side==='ally')?.key,
  enemyKey:null,boss,bossAt:boss?.level>=15?12:16,warning:0,enraged:false}
}
function hit(b,a,t,power,type){
 if(!t||t.hp<=0)return
 const critical=b.rng()<a.crit, value=Math.min(t.hp,damage(a,t,power,critical))
 t.hp-=value;t.taken+=value;a.done+=value
 b.events.push({from:a.key,to:t.key,type,value:Math.ceil(value),critical,element:a.element,shock:a.kind===4&&type==='blast',match:affinity(a.element,t.element)})
}
export function heal(b,a,t,amount){
 const value=Math.min(t.max-t.hp,amount)
 if(value<=0)return
 t.hp+=value;a.healed+=value
 b.events.push({from:a.key,to:t.key,type:'heal',value:Math.ceil(value)})
}
export function act(b,a){
 const allies=b.units.filter(x=>x.side===a.side&&x.hp>0), enemies=b.units.filter(x=>x.side!==a.side&&x.hp>0)
 const t=a.side==='ally'?attackTarget(b):target(enemies), sp=species[a.kind], power=1+(a.form-1)*.15+((a.skillLevel||1)-1)*.16
 if(!t)return
 if(++a.actions%3!==0){hit(b,a,t,1,'hit');return}
 b.events.push({from:a.key,to:a.key,type:'cast',label:spellFor(a)})
 switch(sp.skill){
 case 'area':enemies.forEach(x=>hit(b,a,x,.91*power,'blast'));break
 case 'heal':heal(b,a,[...allies].sort((x,y)=>x.hp/x.max-y.hp/y.max)[0],a.atk*2.65*power);hit(b,a,t,.57,'magic');break
 case 'group':allies.forEach(x=>heal(b,a,x,a.atk*1.18*power));hit(b,a,t,.55,'magic');break
 case 'guard':allies.forEach(x=>x.guard=5*power);hit(b,a,t,.85,'blast');break
 case 'buff':allies.forEach(x=>x.buff=6*power);hit(b,a,t,.9,'magic');break
 case 'weaken':enemies.forEach(x=>x.weak=5*power);hit(b,a,t,1.05,'magic');break
 case 'poison':t.poison={source:a,left:5,dps:a.atk*.23*power};hit(b,a,t,1.1,'magic');break
 case 'stun':t.stun=2.1*power;hit(b,a,t,1.32*power,'blast');break
 case 'back':hit(b,a,target(enemies,true),1.5*power,'projectile');break
 case 'burst':hit(b,a,t,2.3*power,'magic');break
 default:hit(b,a,t,1.8*power,'blast')
 }
}
export const battleLimit=90
const step=.1
const actionInterval=7.5
export function tick(b,seconds){
 b.events=[]
 if(b.paused||b.result)return
 b.carry+=seconds*b.speed
 while(b.carry+1e-7>=step&&!b.result){
  b.carry-=step;b.time+=step
  for(const a of b.units){
   if(a.hp<=0)continue
   for(const k of ['guard','buff','weak','stun','shield','rally'])a[k]=Math.max(0,(a[k]||0)-step)
   if(a.poison?.left>0){
    a.poison.left-=step
    const v=Math.min(a.hp,a.poison.dps*step)
    a.hp-=v;a.taken+=v;a.poison.source.done+=v
   }
   if(a.hp<=0||a.stun>0)continue
   a.clock+=step*a.speed
   if(a.clock>=actionInterval){a.clock-=actionInterval;act(b,a)}
  }
  b.cooldown=Math.max(0,b.cooldown-step)
  tickBoss(b)
  if(b.auto&&b.time>=b.autoAt)autoCommand(b)
  const ally=b.units.some(x=>x.side==='ally'&&x.hp>0), enemy=b.units.some(x=>x.side==='enemy'&&x.hp>0)
  b.result=!ally&&!enemy?'draw':!enemy?'win':!ally?'loss':b.time+1e-7>=battleLimit?'draw':null
  if(b.result)b.cp=0
 }
}

export const commands={
 strike:{label:'強力攻撃',cost:1,description:'選んだ味方が指定先へ3倍攻撃'},
 mend:{label:'単体回復',cost:1,description:'選んだ味方の最大HPの35％'},
 shield:{label:'鉄壁防御',cost:1,description:'全員の被ダメージを5秒間半減'},
 disrupt:{label:'行動妨害',cost:1,description:'選んだ敵を3秒停止。ボスの予告も中断'},
 rally:{label:'攻撃強化',cost:1,description:'全員の攻撃力を8秒間30％増加'},
 chorus:{label:'全体回復',cost:2,description:'全員の最大HPの25％'},
 ultimate:{label:'全体必殺技',cost:2,description:'選んだ味方の属性で敵全体に1.8倍攻撃'},
 revive:{label:'復活',cost:3,description:'戦闘不能の味方をHP30％で復活。1戦1回'}
}
const live=(b,side)=>b.units.filter(u=>u.side===side&&u.hp>0)
export const findUnit=(b,key)=>b.units.find(u=>u.key===key)
export function targetRestriction(b,unit){
 if(!unit||unit.side!=='enemy'||unit.hp<=0)return '戦闘中の敵を選んでください'
 if(unit.pos>=2&&live(b,'enemy').some(u=>u.pos<2))return '敵の前衛が残っています'
 return ''
}
export function attackTarget(b){
 const selected=findUnit(b,b.enemyKey)
 return targetRestriction(b,selected)?target(live(b,'enemy')):selected
}
export function selectEnemy(b,key){
 const reason=targetRestriction(b,findUnit(b,key))
 if(!reason)b.enemyKey=key
 return reason
}
export function commandStatus(b,id,allyKey=b.allyKey,enemyKey=attackTarget(b)?.key){
 const command=commands[id]
 if(!command||b.result||b.paused)return '戦闘中に使用できます'
 if(b.cp<command.cost)return 'CP不足'
 if(b.cooldown>1e-7)return 'クールダウン中'
 const ally=findUnit(b,allyKey), enemy=findUnit(b,enemyKey), allies=live(b,'ally')
 if(!allies.length)return '行動できる味方がいません'
 if(id==='revive')return b.revived?'復活は1戦につき1回です':ally?.side!=='ally'||ally.hp>0?'戦闘不能の味方を選んでください':''
 if(['strike','mend','ultimate'].includes(id)&&(ally?.side!=='ally'||ally.hp<=0))return '戦闘中の味方を選んでください'
 if(id==='strike'||id==='disrupt'){
  const reason=targetRestriction(b,enemy)
  if(reason)return reason
 }
 if(id==='disrupt'&&enemy.stun>0)return 'すでに行動停止中です'
 if(id==='mend'&&ally.hp>=ally.max||id==='chorus'&&allies.every(u=>u.hp>=u.max))return '回復が必要な味方を選んでください'
 if(id==='shield'&&allies.some(u=>u.shield>0)||id==='rally'&&allies.some(u=>u.rally>0))return '同じ指揮効果が発動中です'
 if(['strike','ultimate'].includes(id)&&!live(b,'enemy').length)return '攻撃対象がいません'
 return ''
}
export function useCommand(b,id,allyKey=b.allyKey,enemyKey=attackTarget(b)?.key){
 const reason=commandStatus(b,id,allyKey,enemyKey)
 if(reason)return {ok:false,reason}
 const command=commands[id], ally=findUnit(b,allyKey), enemy=findUnit(b,enemyKey), allies=live(b,'ally')
 const source=ally?.hp>0?ally:allies[0]
 b.cp-=command.cost
 b.cooldown=2
 b.used[id]=(b.used[id]||0)+1
 b.events.push({from:source.key,to:source.key,type:'command',skill:id,label:command.label})
 switch(id){
 case 'strike':hit(b,ally,enemy,3,'command-hit');break
 case 'mend':heal(b,ally,ally,ally.max*.35);break
 case 'shield':for(const u of allies)u.shield=5;break
 case 'disrupt':
  enemy.stun=3
  if(enemy===b.boss&&b.warning>0){b.warning=0;enemy.charging=false;b.bossAt=b.time+14}
  break
 case 'rally':for(const u of allies)u.rally=8;break
 case 'chorus':for(const u of allies)heal(b,source,u,u.max*.25);break
 case 'ultimate':for(const u of live(b,'enemy'))hit(b,ally,u,1.8,'command-hit');break
 case 'revive':
  b.revived=true
  ally.poison=null;ally.clock=0
  for(const key of ['guard','buff','weak','stun','shield','rally'])ally[key]=0
  heal(b,source,ally,ally.max*.30);break
 }
 if(!live(b,'enemy').length){b.result='win';b.cp=0}
 return {ok:true}
}
function tickBoss(b){
 const boss=b.boss
 if(!boss||boss.hp<=0){b.warning=0;return}
 if(!b.enraged&&boss.hp<=boss.max*.45){
  b.enraged=true;boss.speed*=1.2;b.bossAt=Math.min(b.bossAt,b.time+4)
  b.events.push({from:boss.key,to:boss.key,type:'boss-phase',label:'猛攻態勢'})
 }
 if(b.warning>0){
  b.warning=Math.max(0,b.warning-step)
  if(b.warning<=1e-7){
   b.warning=0;boss.charging=false;b.bossAt=b.time+(b.enraged?11:16)
   b.events.push({from:boss.key,to:boss.key,type:'boss-blast',label:'大地を裂く一撃'})
   const pressure=Math.max(0,boss.level-14)*.028
   for(const u of live(b,'ally'))hit(b,boss,u,(b.enraged?1.9:1.4)+pressure,'boss-hit')
  }
 }else if(b.time>=b.bossAt&&boss.stun<=0){
  b.warning=b.enraged?2.6:3.8
  boss.charging=true
  b.events.push({from:boss.key,to:boss.key,type:'boss-warning',label:'必殺技を準備'})
 }
}
function autoCommand(b){
 if(b.cooldown>1e-7||!b.cp)return
 const allies=live(b,'ally'), enemy=attackTarget(b)
 const lowest=[...allies].sort((a,c)=>a.hp/a.max-c.hp/c.max)[0]
 if(!lowest||!enemy)return
 const attacker=[...allies].sort((a,c)=>c.atk-a.atk)[0]
 const choice=b.warning>0&&b.warning<2.7?['shield',attacker]:
  allies.filter(u=>u.hp/u.max<.62).length>=3&&b.cp>=3?['chorus',attacker]:
  lowest.hp/lowest.max<.35?['mend',lowest]:
  b.cp>1&&enemy.hp<attacker.atk*1.9?['strike',attacker]:
  b.time>=52&&b.cp>0?['strike',attacker]:null
 if(!choice)return
 if(useCommand(b,choice[0],choice[1].key,enemy.key).ok)b.autoAt=b.time+5
}
