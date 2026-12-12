require('./catalogo.cjs')
require('esbuild').buildSync({stdin:{contents:"import {put} from '@vercel/blob/client';window.sendPrivate=put",resolveDir:process.cwd()},platform:'browser',bundle:true,minify:true,outfile:'public/blob.js'})
// Confirm the deployment runtime can round-trip a disposable SQLite database.
// This build check never reads credentials or connects to storage.
{
 const {DatabaseSync}=require('node:sqlite')
 const source=new DatabaseSync(':memory:'),restored=new DatabaseSync(':memory:')
 try{
  source.exec('CREATE TABLE probe(value INTEGER); INSERT INTO probe VALUES (5)')
  restored.deserialize(source.serialize())
  if(restored.prepare('SELECT value FROM probe').get().value!==5)throw Error('SQLite indisponível')
  console.log('SQLite • round-trip OK')
 }finally{source.close();restored.close()}
}
require('esbuild').buildSync({entryPoints:['lib/reports.mjs'],platform:'browser',format:'iife',globalName:'PGReports',bundle:true,minify:true,outfile:'public/reports.js'})
