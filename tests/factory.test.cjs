const {test}=require('node:test'),assert=require('node:assert/strict')
const {configure,visible,followup}=require('../lib/factory.cjs')
const products=require('../public/products.js')
const ref={id:3,stage:'Piloto',due:'2027-01-01',note:'interno'}
const config={revision:0,apps:[ref],color:'#003322',brand:'A',shared:false}
test('18 produtos com links únicos',()=>{
 assert.equal(products.length,18)
 assert.equal(new Set(products.map(x=>x[2])).size,18)
 assert.equal(products[3][2],'01.html')
})
test('configuração inválida, data impossível e duplicidade',()=>{
 for(const apps of [[ref,ref],[{...ref,id:18}],[{...ref,due:'2027-02-29'}],[{...ref,stage:'outro'}]])
 assert.throws(()=>configure({},{...config,apps}))
})
test('compartilhamento opt-in, isolamento, revisão e reversão privada',()=>{
 const a={},b={}
 configure(a,config);configure(b,{...config,brand:'B'})
 assert.equal(visible(a),undefined)
 assert.throws(()=>configure(a,config))
 configure(a,{...config,revision:1,shared:true,apps:[ref,{...ref,id:2,stage:'Pausado'}]})
 assert.deepEqual(visible(a),{brand:'A',color:'#003322',apps:[3]})
 assert.equal(visible(b),undefined)
 configure(a,{revision:2,action:'restorePortfolio'})
 assert.equal(visible(a),undefined)
})
test('retornos privados, duplicidade, fechamento e escopo da empresa',()=>{
 const a={},b={},start={ref:'OP-1',day:'2027-02-10',note:'teste',revision:1,status:'Pendente'}
 configure(a,config);configure(b,config)
 followup(a,start)
 assert.throws(()=>followup(a,{...start,revision:2}))
 const end={...start,id:a.returns[0].id,status:'Encerrado',revision:2}
 assert.throws(()=>followup(b,{...end,revision:1}))
 followup(a,end)
 assert.throws(()=>followup(a,{...end,revision:3}))
 assert.equal(a.returns[0].events.length,2)
 assert.equal(b.returns,undefined)
})
