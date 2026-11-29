export const PAGE = /* html */ `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Adentu · certificados de obra en Hedera</title><link rel="icon" href="/icons/favicon.svg"><meta name="theme-color" content="#F5F5F3">
<style>
:root{--bg:#F5F5F3;--fg:#111;--mu:#6b6b6b;--ln:#ddd}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--fg);font:16px/1.5 system-ui,-apple-system,Segoe UI,Roboto,sans-serif}
main{max-width:720px;margin:0 auto;padding:40px 20px 80px}h1{font:600 28px Georgia,serif;margin:0}h2{font:600 20px Georgia,serif;margin:32px 0 12px}
a{color:inherit}a,button,summary,label[for],input[type=file],.card{cursor:pointer}
.mu{color:var(--mu)}.top{display:flex;justify-content:space-between;align-items:baseline;gap:12px;margin-bottom:28px}
input,textarea,select{width:100%;font:inherit;padding:10px 12px;border:1px solid var(--ln);border-radius:8px;background:#fff;color:var(--fg)}
textarea{min-height:70px}label{display:block;font-size:13px;color:var(--mu);margin:14px 0 4px}.row{display:grid;grid-template-columns:1fr 1fr 1fr;gap:12px}
button{font:inherit;padding:10px 16px;border-radius:8px;border:1px solid var(--fg);background:var(--fg);color:var(--bg)}button.ghost{background:transparent;color:var(--fg)}
button:disabled{opacity:.5;cursor:wait}.card{display:block;text-decoration:none;border:1px solid var(--ln);border-radius:10px;padding:14px 16px;margin:10px 0;background:#fff}
.card:hover{border-color:var(--fg)}.pill{font-size:12px;border:1px solid var(--ln);border-radius:99px;padding:2px 8px;margin-left:6px}
.ms{display:flex;align-items:center;gap:12px;padding:12px 0;border-bottom:1px solid var(--ln)}.ms .t{flex:1}.ok{color:#1a7f37}
.cert{border:2px solid var(--fg);border-radius:12px;padding:20px;background:#fff;margin-top:20px}.mono{font:12px ui-monospace,monospace;word-break:break-all}
.err{color:#b42318;font-size:14px}.links a{display:inline-block;margin:6px 14px 0 0}
</style></head><body><main id="app"><p class="mu">Cargando…</p></main>
<script>
const $=s=>document.querySelector(s), app=$('#app');
const tx=id=>'https://hashscan.io/testnet/transaction/'+id.replace('@','-').replace(/\\.(\\d+)$/,'-$1');
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
let cfg={};
async function api(p,o){const r=await fetch(p,o&&{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(o)});const d=await r.json();if(!r.ok)throw new Error(d.error||'Error');return d}
function go(p){history.pushState(0,'',p);route()}
addEventListener('popstate',route);document.addEventListener('click',e=>{const a=e.target.closest('a[data-l]');if(a){e.preventDefault();go(a.getAttribute('href'))}});
async function route(){cfg=await fetch('/api/legacy/config').then(r=>r.json());const m=location.pathname.match(/^\\/c\\/([\\w-]+)/);m?detail(m[1]):home()}
function head(){return '<div class="top"><div><h1><a href="/" data-l style="text-decoration:none">Adentu</a></h1><div class="mu">Imagen, retrato, molde · encargos de obra con hitos y certificado de origen NFT en Hedera</div></div><div class="mu" style="font-size:13px">Hedera testnet'+(cfg.tokenId?' · <a target="_blank" href="https://hashscan.io/testnet/token/'+cfg.tokenId+'">colección HTS</a>':'')+(cfg.topicId?' · <a target="_blank" href="https://hashscan.io/testnet/topic/'+cfg.topicId+'">bitácora HCS</a>':'')+'</div></div>'}
async function home(){
  const list=await fetch('/api/legacy/commissions').then(r=>r.json());
  app.innerHTML=head()+'<h2>Nuevo encargo</h2><form id="f"><label for="t">Obra</label><input id="t" required maxlength="120" placeholder="Mural «Río abajo»">'+
  '<label for="a">Artista</label><input id="a" required maxlength="80" placeholder="Nombre del artista">'+
  '<label for="d">Descripción</label><textarea id="d" maxlength="2000" placeholder="Técnica, medidas, condiciones"></textarea>'+
  '<div class="row"><div><label for="m">Monto</label><input id="m" type="number" min="1" step="any" required value="500"></div><div><label for="cu">Moneda</label><select id="cu"><option>USD</option><option>ARS</option><option>HBAR</option></select></div><div><label for="r">Royalties %</label><input id="r" type="number" min="0" max="50" step="0.5" value="10"></div></div>'+
  '<label for="h">Hitos (uno por línea)</label><textarea id="h">Boceto aprobado\\nObra en proceso\\nEntrega final</textarea>'+
  '<label for="fi">Archivo de la obra (opcional, se calcula su SHA-256 en tu navegador)</label><input id="fi" type="file">'+
  '<p><button id="b">Crear encargo</button> <span id="e" class="err"></span></p></form>'+
  '<h2>Encargos</h2>'+(list.length?list.map(c=>'<a class="card" data-l href="/c/'+c.id+'"><b>'+esc(c.title)+'</b> <span class="mu">· '+esc(c.artist)+'</span><span class="pill">'+esc(c.status)+'</span><div class="mu" style="font-size:13px">'+c.milestones.filter(x=>x.done).length+'/'+c.milestones.length+' hitos · '+c.amount+' '+esc(c.currency)+' · royalties '+c.royaltyPct+' %</div></a>').join(''):'<p class="mu">Todavía no hay encargos.</p>');
  $('#f').onsubmit=async e=>{e.preventDefault();const b=$('#b');b.disabled=true;$('#e').textContent='';
    try{let fileSha256;const f=$('#fi').files[0];if(f){const h=await crypto.subtle.digest('SHA-256',await f.arrayBuffer());fileSha256=[...new Uint8Array(h)].map(x=>x.toString(16).padStart(2,'0')).join('')}
      const c=await api('/api/legacy/commissions',{title:$('#t').value,artist:$('#a').value,description:$('#d').value,amount:+$('#m').value,currency:$('#cu').value,royaltyPct:+$('#r').value,milestones:$('#h').value.split('\\n'),fileSha256});go('/c/'+c.id)}
    catch(x){$('#e').textContent=x.message;b.disabled=false}}
}
async function detail(id){
  let c;try{c=await api('/api/commissions/'+id)}catch(x){app.innerHTML=head()+'<p class="err">'+esc(x.message)+'</p>';return}
  const next=c.milestones.findIndex(x=>!x.done);
  app.innerHTML=head()+'<p><a href="/" data-l>← Encargos</a></p><h2 style="margin-top:8px">'+esc(c.title)+'</h2><div class="mu">'+esc(c.artist)+' · '+c.amount+' '+esc(c.currency)+' · royalties '+c.royaltyPct+' %</div>'+
  (c.description?'<p>'+esc(c.description)+'</p>':'')+'<div class="mono mu">SHA-256 ('+c.hashSource+'): '+c.sha256+'</div>'+
  (c.hcsCreated?'<div class="links" style="font-size:13px"><a target="_blank" href="'+tx(c.hcsCreated.txId)+'">Encargo registrado en HCS ↗</a></div>':'')+
  '<h2>Hitos</h2>'+c.milestones.map((m,i)=>'<div class="ms"><span class="t">'+(m.done?'<span class="ok">✓</span> ':'')+esc(m.title)+(m.doneAt?'<div class="mu" style="font-size:12px">'+new Date(m.doneAt).toLocaleString('es-AR')+(m.hcs?' · <a target="_blank" href="'+tx(m.hcs.txId)+'">HCS #'+m.hcs.seq+' ↗</a>':'')+'</div>':'')+'</span>'+(i===next&&c.status==='en curso'?'<button data-i="'+i+'">'+(i===c.milestones.length-1?'Completar y certificar':'Marcar completo')+'</button>':'')+'</div>').join('')+
  '<p id="e" class="err">'+esc(c.error||'')+'</p>'+(c.status==='error de mint'?'<button id="rm" class="ghost">Reintentar mint</button>':'')+(c.status==='minteando'?'<p class="mu">Minteando certificado en Hedera…</p>':'')+
  (c.cert&&c.cert.serial?'<div class="cert"><div class="mu" style="letter-spacing:.08em;font-size:12px">CERTIFICADO DE ORIGEN · NFT HTS</div><h2 style="margin:6px 0">'+esc(c.title)+'</h2><div>'+esc(c.artist)+'</div>'+
   '<p class="mono">Token '+c.cert.tokenId+' · serial #'+c.cert.serial+'<br>Monto '+c.amount+' '+esc(c.currency)+' · royalties '+c.royaltyPct+' % pactado · colección con royalty fee schedule on-chain de '+cfg.collectionRoyaltyPct+' %<br>SHA-256 '+c.sha256+'</p>'+
   '<div class="links"><a target="_blank" href="https://hashscan.io/testnet/token/'+c.cert.tokenId+'/'+c.cert.serial+'">Ver NFT en HashScan ↗</a><a target="_blank" href="https://hashscan.io/testnet/token/'+c.cert.tokenId+'">Colección HTS ↗</a><a target="_blank" href="'+tx(c.cert.createTx)+'">Tx TokenCreate ↗</a><a target="_blank" href="'+tx(c.cert.mintTx)+'">Tx TokenMint ↗</a><a target="_blank" href="/api/cert/'+c.id+'.json">Metadata HIP-412 ↗</a></div></div>':'');
  app.querySelectorAll('button[data-i]').forEach(b=>b.onclick=async()=>{b.disabled=true;b.textContent='Registrando en Hedera…';try{await api('/api/commissions/'+id+'/milestones/'+b.dataset.i+'/complete',{});}catch(x){alert(x.message)}detail(id)});
  const rm=$('#rm');if(rm)rm.onclick=async()=>{rm.disabled=true;try{await api('/api/commissions/'+id+'/mint',{})}catch(x){alert(x.message)}detail(id)};
}
route();
</script></body></html>`;
