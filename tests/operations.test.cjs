const {test}=require('node:test'),a=require('node:assert/strict')
const op=require('../lib/operations.cjs'),studio=require('../lib/studio.cjs')
const setup=()=>({c:{id:'client',name:'Demo',enabled:true,feedback:true},x:{id:'demo',client:'client',status:'aprovados',round:1}})
const b={round:1,choice:'corrigir',note:'Alterar fonte'}
test('link somente leitura, coleção diferente e peça privada não respondem',()=>{
 const {c,x}=setup()
 for(const mod of [{feedback:false},{enabled:false},{id:'other'}])a.throws(()=>op.feedback(x,{...c,...mod},b))
 a.throws(()=>op.feedback({...x,status:'pendentes'},c,b))
})
test('resposta única por rodada e sem herança',()=>{
 const {c,x}=setup();op.feedback(x,c,b);a.throws(()=>op.feedback(x,c,b));op.release([x],x);a.equal(op.detail(x).decision,null);a.throws(()=>op.feedback(x,c,b))
 op.feedback(x,c,{choice:'aceita',round:2});a.equal(x.decisions.length,2)
})
test('nova versão só substitui a anterior depois da liberação',()=>{
 const {c,x}=setup();let db={clients:[c],items:[x]}
 a.throws(()=>op.nextVersion([x],'other',x.id))
 let y={...x,id:'next',status:'pendentes',...op.nextVersion([x],c.id,x.id)}
 db.items.push(y);a.equal(studio.view(db,false,c).items[0].id,x.id)
 op.release(db.items,y);y.status='aprovados';a.equal(x.status,'arquivados')
 a.equal(studio.view(db,false,c).items.length,1);a.equal(studio.view(db,false,c).items[0].version,2)
 a.throws(()=>op.nextVersion(db.items,c.id,x.id));a.throws(()=>op.release(db.items,x))
})
const q={action:'quote',amount:12000,scope:'Material',valid:'2027-01-02',due:'2027-01-20',revision:0,monthly:true}
test('orçamento recusa datas impossíveis, valor inválido e gravação desatualizada',()=>{
 const {c}=setup();for(const mod of [{amount:-1},{valid:'2027-02-31'},{revision:4},{due:'2026-11-30'}])a.throws(()=>op.business(c,{...q,...mod}))
})
test('histórico, valor líquido e dados privados',()=>{
 const {c,x}=setup();op.business(c,q)
 const event={action:'event',deal:c.deals[0].id,date:'2026-12-11',ref:'TESTE',kind:'Recebimento',value:2000}
 op.business(c,{...event,revision:1});a.throws(()=>op.business(c,{...event,revision:2}))
 a.throws(()=>op.business(c,{...event,kind:'Estorno',revision:2,value:2500}))
 op.business(c,{...event,kind:'Estorno',revision:2,value:500})
 a.equal(c.deals[0].events.reduce((v,r)=>v+r.value,0),1500)
 a(!JSON.stringify(studio.view({clients:[c],items:[x]},false,c)).includes('TESTE'))
})
