const test=require('node:test'),assert=require('node:assert/strict'),OTP=require('otpauth')
const a=require('../lib/access11.cjs'),{authenticate}=require('../lib/workspace.cjs')
const company=()=>({id:'1'.repeat(32),portfolio:{apps:[3,4].map(id=>({id,stage:'Ativo'}))},name:'Teste'})
const email='qa@example.invalid',password='teste-apenas-para-QA'
function issue(co,profile='vendedor'){return a.manage(co,{action:'invite11',profile,name:'Teste',apps:[3,4],email,revision:0})}
test('convite único, senha, dispositivo, encerramento e recuperação',async()=>{
 const co=company(),db={clients:[co]},save=async()=>{}
 const {invite}=issue(co)
 const b={email,password,invite,action:'activate11'}
 const result=await a.login(db,b,save)
 await assert.rejects(a.login(db,b,save))
 const {user}=authenticate(db,['',...result.key.split('.')])
 assert(!JSON.stringify(a.access(co)).includes(user.password))
 const form={email,password,company:co.id,action:'login11'}
 await a.login(db,form,save)
 assert.equal(user.devices.length,2)
 a.manage(co,{action:'disconnect11',user:user.id,device:user.devices[1].id,revision:1})
 assert.throws(()=>authenticate(db,['',...result.key.split('.')]))
 const reset=a.manage(co,{action:'reset11',user:user.id,revision:2})
 await assert.rejects(a.login(db,form,save))
 await a.login(db,{...b,invite:reset.invite,password:password+'X'},save)
 await assert.rejects(a.login(db,form,save))
 a.manage(co,{action:'trial11',date:'2020-01-01',revision:3})
 assert.equal(a.valid(co),false)
})
test('segundo fator de gerente e bloqueio de reutilização',async()=>{
 const co=company(),db={clients:[co]},save=async()=>{}
 const {invite}=issue(co,'gerente')
 const b={invite,email,password,action:'activate11'}
 await assert.rejects(a.login(db,b,save))
 const {secret}=await a.login(db,{...b,action:'setup11'},save)
 const otp=new OTP.TOTP({secret}).generate()
 assert((await a.login(db,{...b,otp},save)).key)
 await assert.rejects(a.login(db,{action:'login11',company:co.id,email,password,otp},save))
})
test('CRM cifrado, compartilhamento, conflito de versão e leitura restrita',()=>{
 const co=company();issue(co)
 const u=co.operators[0],entry={version:0,name:'Cliente A',contact:'loja@example.invalid',stage:'Novo',apps:[3],note:'Teste'}
 const result=a.crm(co,u,entry)
 assert.equal(result.rows.length,1);assert(!co.crm.includes('Cliente A'))
 assert.equal(a.crm(co,{...u,apps:[4]}).rows.length,0)
 assert.throws(()=>a.crm(co,u,entry))
 assert.throws(()=>a.crm(co,u,{...entry,version:1,id:result.rows[0].id}))
 u.rights={3:'both',4:'both'}
 const edit={...entry,id:result.rows[0].id,apps:[3,4],version:1,stage:'Proposta'}
 assert.equal(a.crm(co,u,edit).rows[0].history.length,2)
 assert.equal(a.crm(co,{...u,apps:[4]}).rows[0].editable,false)
 assert.throws(()=>a.crm({...co,id:'2'.repeat(32)},u))
})
