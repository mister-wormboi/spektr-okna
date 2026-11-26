// Videos intentionally stay in Git; report their exact byte sizes and checksums.
const fs=require('node:fs');const path=require('node:path');const crypto=require('node:crypto');
const root=path.resolve(__dirname,'..');
function inventory(){return fs.readdirSync(path.join(root,'assets'),{recursive:true}).filter(p=>/\.(mp4|webm)$/i.test(p)).map(p=>{const file='assets/'+p;const data=fs.readFileSync(path.join(root,file));return {file,bytes:data.length,sha256:crypto.createHash('sha256').update(data).digest('hex')};});}
module.exports={inventory};
if(require.main===module){const videos=inventory();console.log(JSON.stringify({videos,totalBytes:videos.reduce((n,v)=>n+v.bytes,0)},null,2));}
