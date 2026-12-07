export const baseCP=2
export const maxCP=7
export const initialCP=correct=>Math.min(maxCP,baseCP+Math.max(0,Math.trunc(correct)||0))
export const questionCount=stage=>stage<=5?1:stage<=10?2:stage<=20?3:stage<=30?4:5
export const makePreparation=stage=>({stage,limit:questionCount(stage),answered:new Set(),identities:new Set(),correct:0})
const identityFor=q=>q.family?JSON.stringify([q.family,q.variant]):JSON.stringify([q.prompt,q.answer])
export const canAnswer=(prep,q)=>prep.answered.size<prep.limit&&!prep.answered.has(q.id)&&!prep.identities.has(identityFor(q))
export function answerPreparation(prep,q,right){
 if(!canAnswer(prep,q))return false
 prep.answered.add(q.id)
 prep.identities.add(identityFor(q))
 if(right)prep.correct++
 return true
}
