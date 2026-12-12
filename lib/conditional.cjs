const blob=require('@vercel/blob')
// Private downloads can carry a weak HTTP validator. Only retry when
// the metadata validator matches that exact version after normalization.
const normalized=t=>t.replace(/^W\//,'').replace(/^"(.+)"$/,'$1')
async function write(path,body,etag){
 const put=tag=>blob.put(path,body,{access:'private',addRandomSuffix:false,contentType:'application/json',allowOverwrite:!!tag,...(tag?{ifMatch:tag}:{})})
 try{return await put(etag)}catch(e){
  if(!etag||!/Precondition/i.test(e.name+e.message))throw e
  const head=await blob.head(path)
  if(!head.etag||normalized(head.etag)!==normalized(etag))throw e
  if(head.etag!==etag)return put(head.etag)
  throw e
 }
}
module.exports={write}
