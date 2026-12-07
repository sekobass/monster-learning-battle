import {species,spellFor} from './data.js'
import {stats} from './game.js'
const beats={火:'風',風:'土',土:'水',水:'火',光:'闇',闇:'光'}
export function affinity(a,b){return beats[a]===b?1.5:beats[b]===a?.75:1}
export function target(list,back=false){
 const live=list.filter(x=>x.hp>0)
 return (back?live.find(x=>x.pos>=2):live.find(x=>x.pos<2))||live[0]
}
export function damage(a,b,power=1,critical=false){
 const atk=a.atk*(a.buff>0?1.27:1)*(a.weak>0?.72:1)
 return Math.max(1,Math.round(atk*power*affinity(a.element,b.element)*(critical?1.55:1)*(b.guard>0?.58:1)/(1+b.def/(a.atk*1.65))))
}
export function makeBattle(allies,enemies,rng=Math.random){
 const make=(m,side)=>{const attributes=stats(m), sp=species[m.kind];return {...m,...attributes,key:side+m.pos,side,element:sp.element,max:attributes.hp,actions:0,clock:m.pos*.12,done:0,taken:0,healed:0}}
 return {units:[...allies.map(m=>make(m,'ally')),...enemies.map(m=>make(m,'enemy'))],rng,time:0,speed:1,paused:false,result:null,events:[],carry:0}
}
function hit(b,a,t,power,type){
 if(!t||t.hp<=0)return
 const critical=b.rng()<a.crit, value=Math.min(t.hp,damage(a,t,power,critical))
 t.hp-=value;t.taken+=value;a.done+=value
 b.events.push({from:a.key,to:t.key,type,value:Math.ceil(value),critical})
}
export function heal(b,a,t,amount){
 const value=Math.min(t.max-t.hp,amount)
 if(value<=0)return
 t.hp+=value;a.healed+=value
 b.events.push({from:a.key,to:t.key,type:'heal',value:Math.ceil(value)})
}
export function act(b,a){
 const allies=b.units.filter(x=>x.side===a.side&&x.hp>0), enemies=b.units.filter(x=>x.side!==a.side&&x.hp>0)
 const t=target(enemies), sp=species[a.kind], power=1+(a.form-1)*.15+((a.skillLevel||1)-1)*.16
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
   for(const k of ['guard','buff','weak','stun'])a[k]=Math.max(0,(a[k]||0)-step)
   if(a.poison?.left>0){
    a.poison.left-=step
    const v=Math.min(a.hp,a.poison.dps*step)
    a.hp-=v;a.taken+=v;a.poison.source.done+=v
   }
   if(a.hp<=0||a.stun>0)continue
   a.clock+=step*a.speed
   if(a.clock>=actionInterval){a.clock-=actionInterval;act(b,a)}
  }
  const ally=b.units.some(x=>x.side==='ally'&&x.hp>0), enemy=b.units.some(x=>x.side==='enemy'&&x.hp>0)
  b.result=!ally&&!enemy?'draw':!enemy?'win':!ally?'loss':b.time>=90?'draw':null
 }
}
