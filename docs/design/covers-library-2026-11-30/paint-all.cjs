const fs=require('fs'),path=require('path');
(async()=>{
  const D=process.argv[2], {jobs}=JSON.parse(fs.readFileSync(D+'/jobs.json','utf8')); const OUT=D+'/out'; let i=0, done=0, failed=[];
  async function one(j){
    const f=path.join(OUT,j.id+'.jpg'); if(fs.existsSync(f)){done++;return;}
    for(let t=1;t<=2;t++){
      try{ const r=await fetch('https://api.x.ai/v1/images/generations',{method:'POST',headers:{Authorization:`Bearer ${process.env.XAI_API_KEY}`,'Content-Type':'application/json'},body:JSON.stringify({model:'grok-imagine-image-2.0',prompt:j.prompt,n:1,response_format:'b64_json',aspect_ratio:'2:3'})});
        if(r.ok){ fs.writeFileSync(f,Buffer.from((await r.json()).data[0].b64_json,'base64')); done++; console.log('ok',j.id); return; }
        const body=(await r.text()).slice(0,160); console.log('fail',t,j.id,r.status,body); if(r.status===429) await new Promise(s=>setTimeout(s,15000)); }
      catch(e){ console.log('error',t,j.id,e.message); }
    }
    failed.push(j.id);
  }
  async function worker(){ while(i<jobs.length){ const j=jobs[i++]; await one(j); } }
  await Promise.all([worker(),worker(),worker()]);
  console.log('DONE',done,'of',jobs.length,'failed',JSON.stringify(failed));
})();
