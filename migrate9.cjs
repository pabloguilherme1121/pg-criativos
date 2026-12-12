// Input from a trusted offline process only. Never accept a browser request.
const {Client}=require('pg')
const {schema,migrate}=require('./lib/postgres.cjs')
async function main(){
 if(!process.env.PG9_DATABASE_URL||process.argv[2]!=='--offline')throw Error()
 const {company,backup}=JSON.parse(require('node:fs').readFileSync(0,'utf8'))
 if(!/^[a-f0-9]{32}$/.test(company.id))throw Error()
 const client=new Client({connectionString:process.env.PG9_DATABASE_URL,connectionTimeoutMillis:5000})
 await client.connect()
 try{
  await client.query(schema)
  console.log('Registros conferidos:',await migrate(client,company,backup))
 }finally{await client.end()}
}
main().catch(()=>{console.error('Migração recusada. Verifique destino, empresa, cópia e revisão.');process.exitCode=1})
