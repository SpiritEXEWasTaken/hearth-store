
const K='hearth-address',msg=document.getElementById('msg'),form=document.getElementById('form'),inp=document.getElementById('addr'),what=document.getElementById('what');
const q=new URLSearchParams(location.search),out=new URLSearchParams();
for(const [k,v] of q)if(['type','entry','addons','app','section','url'].includes(k)||k.startsWith('opt.'))out.set(k,v);
function clean(a){a=(a||'').trim().replace(/\/+$/,'');try{const u=new URL(a);if(u.protocol!=='https:'&&u.protocol!=='http:')return '';if(u.username||u.password||u.search||u.hash||u.pathname!=='/')return '';return u.origin}catch{return ''}}
what.textContent=out.get('type')?('Link: '+out.get('type')+(out.get('entry')||out.get('app')?' '+(out.get('entry')||out.get('app')):'')):'No link given';
function go(a){location.href=a+'/link?'+out.toString()}
const saved=clean(localStorage.getItem('hearth-address'));
if(!out.get('type')){msg.textContent='This page forwards "Add to Hearth" links to your own Hearth. This link is missing its type.';form.hidden=true}
else if(saved&&!q.has('change')){msg.textContent='Opening your Hearth at '+saved+' …';form.hidden=true;setTimeout(()=>go(saved),400)}
else{msg.textContent='Enter your Hearth address, for example https://jarvis.example.ts.net. It is kept in this browser only and is never sent to this website.';inp.value=saved}
form.addEventListener('submit',e=>{e.preventDefault();const a=clean(inp.value);if(!a){msg.textContent='That is not a valid address. Use https://name (or http://name:port on your home network), with no path.';return}localStorage.setItem('hearth-address',a);go(a)});
document.getElementById('forget').addEventListener('click',()=>{localStorage.removeItem('hearth-address');q.set('change','1');location.search=q.toString()});
