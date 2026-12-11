const {put}=require('@vercel/blob/client'),assert=require('node:assert/strict')
const host='https://pg-criativos.vercel.app/api/studio'
const key='Bearer '+process.env.PG_KEY
const blob=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=','base64')
async function api(action,body={},authorization=key,status=200){
 const r=await fetch(host,{method:'POST',headers:{authorization,'Content-Type':'application/json'},body:JSON.stringify({action,...body}),redirect:'error'})
 console.log(action,r.status)
 assert.equal(r.status,status);if(status!==200)return
 return action==='file'?Buffer.from(await r.arrayBuffer()):r.json()
}
async function main(){
 await api('list',{},'Bearer inválido'.replace('inválido','bad'),401)
 let a=(await api('client',{name:'QA-PG-A-'+Date.now()})).client,b=(await api('client',{name:'QA-PG-B-'+Date.now()})).client
 async function share(client){let r=await api('link',{client,enabled:true});return 'Share '+client+'.'+r.clients.find(x=>x.id===client).token}
 const A=await share(a),B=await share(b)
 let d=await api('start',{name:'Teste PG',client:a,size:blob.length,type:'image/png'}),id=d.id
 await put(d.path,blob,{access:'private',contentType:'image/png',token:d.token})
 await api('finish',{id});await api('file',{id},A,404)
 assert.equal((await api('list',{},A)).items.length,0)
 await api('review',{id,previous:'pendentes',status:'aprovados',confirm:true},B,401)
 await api('review',{id,previous:'pendentes',status:'ajustes',review:'NOTA INTERNA'})
 await api('review',{id,previous:'ajustes',status:'aprovados',confirm:true,review:'NOTA INTERNA'})
 let list=await api('list',{},A);assert.equal(list.items.length,1);assert(!JSON.stringify(list).includes('NOTA INTERNA'))
 assert.deepEqual(await api('file',{id},A),blob)
 await api('file',{id},B,404)
 await api('link',{client:a,enabled:false});await api('list',{},A,401)
 await api('link',{client:b,enabled:false})
 await api('review',{id,previous:'aprovados',status:'pendentes'})
 await api('remove',{id,confirm:id})
 for(const client of [a,b])await api('removeClient',{client})
 console.log('OK • bytes, aprovação, isolamento e revogação')
}
main().catch(e=>{console.error(e.name,e.code||'',e.stack?.split('\n').filter(s=>s.includes('smoke.cjs')).at(0));process.exitCode=1})
