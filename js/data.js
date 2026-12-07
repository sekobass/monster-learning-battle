export const elements = ['火','水','風','土','光','闇']
export const species = [
 ['ドラゴン','火','高火力','strike','火竜の咆哮','火花竜|焔翼竜|紅蓮天竜',100,23,9,1.0],
 ['フェニックス','火','範囲攻撃','area','不死鳥の火雨','灯羽鳥|朱炎鳥|暁の不死鳥',86,20,8,1.04],
 ['スライム','水','回復','heal','癒しのしずく','雫スライム|泉スライム|蒼海の精滴',112,14,10,.94],
 ['シーサーペント','水','状態異常','poison','深海の毒牙','波蛇|潮牙蛇|深淵海竜',99,19,9,1.02],
 ['ウルフ','風','高速攻撃','stun','疾風の一閃','風走狼|嵐爪狼|天翔嵐狼',90,18,8,1.38],
 ['グリフォン','風','後衛攻撃','back','天翔の狩り','羽獅子|翠嵐獅子|天空の王翼',93,22,8,1.07],
 ['ゴーレム','土','防御','guard','大地の障壁','苔石兵|巨岩兵|万年巌の守護者',148,14,17,.77],
 ['ベヒーモス','土','高HP','stun','地鳴りの突進','岩角獣|震岳獣|地殻の巨獣',171,17,12,.78],
 ['ユニコーン','光','味方回復','group','星明かりの祝福','星角仔|月白の一角獣|聖星天馬',96,15,9,1.01],
 ['ペガサス','光','味方強化','buff','黎明の翼','雲駆け馬|曙翼馬|陽光の天駆',100,16,10,1.12],
 ['ゴースト','闇','敵弱体化','weaken','影の呪縛','灯影霊|宵闇霊|深夜の影王',89,18,8,1.15],
 ['デーモン','闇','単体高火力','burst','奈落の大鎌','小角鬼|冥刃鬼|奈落の魔将',101,25,8,.92]
].map(([family,element,role,skill,spell,names,hp,atk,def,speed],id)=>({id,family,element,role,skill,spell,names:names.split('|'),hp,atk,def,speed,rare:[1,5,8,11].includes(id)}))
const evolvedSpells=[
 ['焔翼の双牙','紅蓮の竜星'],['朱炎の羽嵐','暁天の火雨'],['湧泉の抱擁','蒼海の息吹'],
 ['潮渦の毒牙','深淵の瘴潮'],['嵐爪の連撃','天嵐の雷爪'],['翠嵐の急降下','王翼の狩場'],
 ['巨岩の砦','万年巌の聖壁'],['震岳の踏撃','地殻の衝突'],['月光の祈り','聖星の大祝福'],
 ['曙光の追い風','陽光の大号令'],['宵に沈む灯','深夜王の呪印'],['冥刃の刻印','奈落将の断罪']
]
export const spellFor=m=>m.form===1?species[m.kind].spell:evolvedSpells[m.kind][m.form-2]
export const skillText={strike:'前列に強打',area:'敵全体に火雨',heal:'最も傷ついた味方を回復',poison:'毒で継続ダメージ',stun:'敵の行動を一時停止',back:'後衛を直接攻撃',guard:'味方全体の被ダメージを軽減',group:'味方全体を回復',buff:'味方全体の攻撃力を強化',weaken:'敵全体の攻撃力を低下',burst:'単体に大ダメージ'}
export const areas=['始まりの草原','魔物の森','灼熱の火山','氷結の大地','古代竜の城']
export const themes=['基本操作','属性相性','防御と回復','特殊スキル','総合戦略']
export const slots=['武器','防具','アクセサリー']
const gearNames=[['木枝の杖','風切りの短剣','流水の槍','竜牙の剣','熔岩の大斧','月影の弓','雷鳴の槌','白銀の騎槍','星喰らいの鎌','暁の聖剣'],['旅人の外套','樹皮のベスト','青鱗の胸当て','風紋の鎧','黒曜の盾','月鋼の鎧','雪原の毛皮','輝晶の甲冑','竜王の鱗鎧','天穹の大盾'],['琥珀の指輪','潮騒の耳飾り','羽根のお守り','琉璃の首輪','火精の宝珠','宵闇の印章','霜花の腕輪','朝星の冠','双月の護符','太陽の勲章']]
const standardGear=gearNames.flatMap((names,slot)=>names.map((name,i)=>({id:slot*10+i,slot,name,rarity:i<4?'通常':i<8?'希少':'伝説',bonus:slot===0?{atk:3+i*2,crit:i%3*.02}:slot===1?{def:2+i*1.5,hp:12+i*5}:{hp:8+i*5,speed:.04+i*.012,crit:i*.008}})))
export const studyGear=[
 {id:30,slot:0,name:'修行の木剣',rarity:'修行',milestone:3,bonus:{atk:9,crit:.04}},
 {id:31,slot:1,name:'探究者の胸当て',rarity:'修行',milestone:14,bonus:{hp:82,def:18}},
 {id:32,slot:2,name:'賢者の紋章',rarity:'修行',milestone:28,bonus:{hp:55,speed:.21,crit:.08}}
]
export const gear=[...standardGear,...studyGear]
const lineups=[[6,0,2,4,10],[7,4,2,5,9],[6,0,8,1,9],[7,3,2,10,4],[6,11,8,5,10],[0,7,1,9,3],[4,6,5,10,8],[3,7,2,11,9],[11,6,10,1,5],[7,0,8,9,11]]
const areaLineups=[[6,4,2,0,10],[7,4,5,2,9],[6,0,8,1,9],[7,3,2,10,4],[6,11,8,5,10]]
export const stages=Array.from({length:50},(_,i)=>{
 const number=i+1, area=Math.floor(i/10), boss=number===50?'最終ボス':number%10===0?'エリアボス':number%5===0?'中ボス':''
 const count=i===0?2:i<4?3:i<9?4:5
 const roster=i===0?[4,10]:boss?(number%10===0?areaLineups[area]:lineups[(4+area)%10]):lineups[(i+area*3)%10]
 return {number,area,boss,enemies:roster.slice(0,count).map((kind,pos)=>({kind,pos,level:Math.min(50,Math.max(1,Math.round(number*.77)+Math.floor(Math.max(0,number-15)*.34)+(boss?2:0)-(i<4?2:0))),form:number>=36+pos*2?3:number>=17+pos?2:1,skillLevel:Math.min(5,1+Math.floor(Math.max(0,number-12)/9)+(boss&&number>=20?1:0)),boss:Boolean(boss&&pos===0)}))}
})
