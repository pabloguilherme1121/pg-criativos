const blob=require('@vercel/blob'),{workspace}=require('./lib/workspace.cjs'),{performance}=require('node:perf_hooks')
const c={id:'9'.repeat(32),storageKey:'0'.repeat(64),portfolio:{apps:[{id:3,stage:'Piloto'}]}}
const user={role:'edicao',name:'Teste',id:'a'.repeat(32)}
let file=null
blob.get=async()=>file?{stream:new Response(file).body,statusCode:200,blob:{etag:'load'}}:null
blob.put=async(k,s)=>{file=s}
;(async()=>{
 const times=[]
 for(let i=1;i<=3000;i++){
  const start=performance.now()
  try{
   await workspace(c,user,{action:'record',app:3,revision:i-1,data:{date:'2027-01-02',owner:'Equipe',ref:'QA-'+i,description:'Teste de capacidade com retorno comercial e próximo contato no início do mês.'}})
  }catch(e){
   if(e.code!==413)throw e
   const after=await workspace(c,null,{action:'overview'})
   if(after.count!==i-1)throw Error('Divergência')
   console.log('Limite 413 • registros preservados',after.count)
   break
  }
  times.push(performance.now()-start)
  if([1,100,250,500,750,1000,1250,1500,2000,2500,3000].includes(i)){
   const x=JSON.parse(file)
   console.log(i,'registros • SQLite',Buffer.from(x.current.data,'base64').length,'bytes • objeto',Buffer.byteLength(file),'bytes • p95 local ms',times.slice(-100).sort((a,b)=>a-b)[Math.floor(.95*Math.min(100,times.length))].toFixed(1))
  }
 }
})()
