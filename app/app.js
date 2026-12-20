{
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const vnd=n=>Math.round(Number(n)||0).toLocaleString('vi-VN')+'₫';
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const today=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const daysTo=s=>{if(!s)return null;const[y,m,d]=s.split('-').map(Number);const n=new Date();n.setHours(0,0,0,0);return Math.round((new Date(y,m-1,d)-n)/864e5)};
const ago=t=>{if(!t)return'';const s=(Date.now()-t)/1e3;if(s<3600)return Math.max(1,Math.round(s/60))+' phút';if(s<86400)return Math.round(s/3600)+' giờ';return Math.round(s/86400)+' ngày'};
const L=a=>Array.isArray(a)?a:[];
const CAT={keo:'Kẹo bánh',thit:'Thịt hộp',khac:'Khác'};
const ST={moi:'Chờ trả lời',dang:'Đang tư vấn',chot:'Đã chốt',bo:'Không mua'};
const S={products:[],convos:[],campaigns:[],settings:[],sel:null,sb:null,plan:null,pre:null,media:[]};
const COLS=['products','convos','campaigns','settings'];
const ls={get(k){try{return localStorage.getItem(k)}catch{return null}},set(k,v){try{localStorage.setItem(k,v)}catch{}},del(k){try{localStorage.removeItem(k)}catch{}}};

/* ---------- Supabase ---------- */
const CFG=window.APP_CONFIG||{};
function cfg(){return{url:CFG.SUPABASE_URL||ls.get('bh_url')||'',key:CFG.SUPABASE_ANON_KEY||ls.get('bh_key')||''}}
function gate(which,msg){document.querySelectorAll('.gate').forEach(g=>g.hidden=g.id!==which);$('#app').hidden=!!which;if(msg!=null){const m=document.querySelector('#'+which+' .gmsg');if(m)m.textContent=msg}}
async function boot(){
 const c=cfg();
 if(!c.url||!c.key){gate('g-setup');return}
 if(!window.supabase){gate('g-setup','Không tải được thư viện Supabase. Kiểm tra mạng rồi tải lại trang.');return}
 try{S.sb=window.supabase.createClient(c.url,c.key,{auth:{persistSession:true,autoRefreshToken:true}})}catch(e){gate('g-setup','Địa chỉ hoặc khóa Supabase chưa đúng: '+e.message);return}
 const{data}=await S.sb.auth.getSession();
 if(!data.session){gate('g-login');return}
 start();
}
$('#f-setup').addEventListener('submit',e=>{e.preventDefault();const u=$('#su').value.trim().replace(/\/+$/,''),k=$('#sk').value.trim();if(!/^https:\/\/.+/.test(u)||k.length<20){gate('g-setup','Kiểm tra lại địa chỉ (bắt đầu bằng https://) và khóa anon.');return}ls.set('bh_url',u);ls.set('bh_key',k);boot()});
$('#f-login').addEventListener('submit',async e=>{e.preventDefault();const b=$('#lb');b.disabled=true;gate('g-login','Đang đăng nhập...');
 const{error}=await S.sb.auth.signInWithPassword({email:$('#le').value.trim(),password:$('#lp').value});b.disabled=false;
 if(error){gate('g-login',error.message==='Invalid login credentials'?'Sai email hoặc mật khẩu.':error.message);return}
 $('#lp').value='';start()});
$('#resetcfg').addEventListener('click',()=>{ls.del('bh_url');ls.del('bh_key');gate('g-setup','')});
$('#logout').addEventListener('click',async()=>{await S.sb?.auth.signOut();location.reload()});

let started=false;
async function start(){
 gate(null);if(started)return;started=true;
 note('Đang tải dữ liệu...');
 const{data,error}=await S.sb.from('bh_items').select('id,col,data');
 if(error){note('Không tải được dữ liệu: '+error.message+'. Anh đã chạy file setup.sql trong Supabase chưa?');return}
 COLS.forEach(c=>S[c]=[]);data.forEach(r=>{if(S[r.col])S[r.col].push({...r.data,id:r.id})});note('');render();
 S.sb.channel('bh').on('postgres_changes',{event:'*',schema:'public',table:'bh_items'},p=>{
  const r=p.new&&p.new.id?p.new:null,old=p.old||{};
  if(p.eventType==='DELETE'){COLS.forEach(c=>S[c]=S[c].filter(x=>x.id!==old.id))}
  else if(r&&S[r.col]){const a=S[r.col],i=a.findIndex(x=>x.id===r.id),o={...r.data,id:r.id};i<0?a.push(o):a[i]=o}
  render();
 }).subscribe();
}
async function put(col,o){
 const a=S[col],i=a.findIndex(x=>x.id===o.id);i<0?a.push(o):a[i]=o;render();
 const data=JSON.parse(JSON.stringify(o));delete data.id;
 const{error}=await S.sb.from('bh_items').upsert({id:o.id,col,data,updated_at:new Date().toISOString()});
 if(error)note('Chưa lưu được: '+error.message);
}
async function del(col,id){
 S[col]=S[col].filter(x=>x.id!==id);render();
 const{error}=await S.sb.from('bh_items').delete().eq('id',id);if(error)note('Chưa xóa được: '+error.message);
}
function note(t){const n=$('#note');n.textContent=t;n.style.display=t?'block':'none'}
const P=id=>S.products.find(p=>p.id===id);
const C=id=>S.campaigns.find(c=>c.id===id);
const sold=pid=>S.convos.reduce((a,c)=>a+L(c.orders).filter(o=>o.product===pid).reduce((b,o)=>b+(+o.qty||0),0),0);
const flags=p=>{const f=[];const d=daysTo(p.exp);if((+p.stock||0)<=(+p.min||10))f.push(['bad','Sắp hết']);if(d!==null&&d<0)f.push(['bad','Hết hạn']);else if(d!==null&&d<=60)f.push(['warn','Cận hạn '+d+' ngày']);if((+p.stock||0)>=(+p.min||10)*8)f.push(['warn','Tồn nhiều']);return f};

/* ---------- tab ---------- */
const TABS=['hop-thu','kho','chien-dich','ket-noi'];
function route(){const h=location.hash.slice(1);const t=TABS.includes(h)?h:'hop-thu';document.querySelectorAll('section[data-v]').forEach(s=>s.classList.toggle('on',s.dataset.v===t));document.querySelectorAll('nav a').forEach(a=>a.classList.toggle('on',a.dataset.t===t))}
addEventListener('hashchange',route);

/* ---------- dialog ---------- */
let onOk=null;
function dialog(html,ok,okText){$('#dbody').innerHTML=html;$('#dok').textContent=okText||'Lưu';onOk=ok;$('#dlg').showModal()}
$('#dcancel').addEventListener('click',()=>$('#dlg').close());
$('#dform').addEventListener('submit',e=>{e.preventDefault();if(onOk&&onOk()!==false)$('#dlg').close()});
const val=id=>document.getElementById(id)?.value??'';
async function copy(text,btn){try{await navigator.clipboard.writeText(text);if(btn)btn.textContent='Đã chép'}catch{if(btn)btn.textContent='Không chép được'}}

/* ---------- header ---------- */
const campConvos=id=>S.convos.filter(c=>c.campaign===id);
const campOrders=id=>campConvos(id).reduce((a,c)=>a+L(c.orders).length,0);
function renderHead(){
 $('#k1').textContent=S.convos.filter(c=>c.status==='moi').length;
 $('#k2').textContent=S.products.filter(p=>flags(p).some(f=>f[1]!=='Tồn nhiều')).length;
 const wk=Date.now()-7*864e5;let n=0;S.convos.forEach(c=>L(c.orders).forEach(o=>{if(o.at>=wk)n++}));$('#k3').textContent=n;
 let sp=0,od=0;S.campaigns.forEach(c=>{sp+=+c.spend||0;od+=campOrders(c.id)});$('#k4').textContent=od?vnd(sp/od):'–';
}

/* ---------- hộp thư ---------- */
function renderList(){
 const ch=$('#fch').value,st=$('#fst').value;
 const arr=S.convos.filter(c=>(!ch||c.channel===ch)&&(!st||c.status===st)).sort((a,b)=>(b.updated||0)-(a.updated||0));
 $('#clist').innerHTML=arr.length?arr.map(c=>{const last=L(c.msgs).slice(-1)[0];return `<button class="ci${c.id===S.sel?' on':''}" data-id="${esc(c.id)}"><span class="t"><b>${esc(c.name)}</b><span class="tag ${c.channel==='zalo'?'zalo':'fb'}">${c.channel==='zalo'?'Zalo':'FB'}</span></span><span class="t" style="margin-top:4px"><span class="tag${c.status==='moi'?' warn':''}">${esc(ST[c.status]||'')}</span><span class="mut">${esc(ago(c.updated))}</span></span><p>${last?(last.from==='shop'?'Shop: ':'')+esc(last.text):'Chưa có tin nhắn'}</p></button>`}).join(''):'<div class="empty">Chưa có khách nào. Bấm “+ Khách mới” để thêm.</div>';
}
function quickReplies(c){
 const ps=S.products.filter(p=>(+p.stock||0)>0);
 const list=ps.map(p=>`${p.name}: ${vnd(p.price)}/${p.unit||'sp'}`).join('\n');
 return[
  ['Báo giá',`Dạ shop chào anh/chị ạ. Hàng Nga nhập khẩu chính hãng shop đang có:\n${list||'(chưa nhập hàng)'}\nAnh/chị cần loại nào, số lượng bao nhiêu để shop báo giá tốt nhất ạ?`],
  ['Hỏi địa chỉ','Dạ anh/chị cho shop xin tên, số điện thoại và địa chỉ nhận hàng để shop lên đơn và báo phí giao ạ.'],
  ['Hàng chính hãng','Dạ hàng bên shop nhập khẩu trực tiếp từ Nga, có tem nhãn phụ tiếng Việt và giấy tờ nhập khẩu đầy đủ, anh/chị yên tâm ạ.'],
  ['Cảm ơn','Dạ shop cảm ơn anh/chị đã ủng hộ. Hàng sẽ được giao sớm nhất, có gì anh/chị nhắn shop ngay nhé ạ.']
 ];
}
function renderDet(){
 const keep=document.getElementById('mtext');const kv=keep?keep.value:'',kf=keep?$('#mfrom').value:'',kid=S._detId;
 const c=S.convos.find(x=>x.id===S.sel);S._detId=c?.id;$('#inbox').classList.toggle('open',!!c);
 if(!c){$('#cdet').innerHTML='<div class="empty">Chọn một khách bên trái để xem tin nhắn.</div>';return}
 const opt=(arr,v)=>arr.map(([k,t])=>`<option value="${esc(k)}"${k===v?' selected':''}>${esc(t)}</option>`).join('');
 const orders=L(c.orders).map(o=>`${esc(P(o.product)?.name||'SP đã xóa')} × ${esc(o.qty)} = ${vnd(o.qty*o.price)}`).join(' · ');
 $('#cdet').innerHTML=`<div class="hd">
  <button class="back" id="bk">← Danh sách</button>
  <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:center"><h3 style="margin:0">${esc(c.name)} <span class="tag ${c.channel==='zalo'?'zalo':'fb'}">${c.channel==='zalo'?'Zalo':'Facebook'}</span></h3><span class="mut">${esc(c.phone||'')}</span></div>
  <div class="meta">
   <div><label for="dst">Trạng thái</label><select id="dst">${opt(Object.entries(ST),c.status)}</select></div>
   <div><label for="dcamp">Đến từ chiến dịch</label><select id="dcamp"><option value="">Không rõ / tự nhiên</option>${opt(S.campaigns.map(x=>[x.id,x.name]),c.campaign)}</select></div>
   <div><label for="dseg">Nhóm khách</label><input id="dseg" value="${esc(c.segment||'')}" placeholder="VD: quán nhậu, mua quà"></div>
   <div><label for="dph">SĐT</label><input id="dph" inputmode="tel" value="${esc(c.phone||'')}"></div>
  </div>
  ${orders?`<div class="mut" style="margin-top:8px">Đơn: ${orders}</div>`:''}
 </div>
 <div class="msgs" id="msgs">${L(c.msgs).map(m=>`<div class="m ${m.from==='shop'?'shop':''}"><small>${m.from==='shop'?'Shop':esc(c.name)} · ${esc(new Date(m.at).toLocaleString('vi-VN',{hour:'2-digit',minute:'2-digit',day:'2-digit',month:'2-digit'}))}</small>${esc(m.text)}</div>`).join('')||'<div class="empty">Chưa có tin nhắn.</div>'}</div>
 <div class="comp">
  <div class="r">${quickReplies(c).map(([t],i)=>`<button class="qr" data-q="${i}">${esc(t)}</button>`).join('')}</div>
  <textarea id="mtext" placeholder="Dán tin nhắn của khách, hoặc gõ câu trả lời của shop..."></textarea>
  <div class="r"><select id="mfrom" aria-label="Người gửi"><option value="kh">Tin của khách</option><option value="shop">Shop trả lời</option></select><button class="pri" id="madd">Thêm tin</button><button id="mcp">Chép để gửi</button><button id="mord" class="gold">Chốt đơn</button><button id="mdel">Xóa khách</button></div>
 </div>`;
 const box=$('#msgs');box.scrollTop=box.scrollHeight;
 if(kid===c.id&&kv){$('#mtext').value=kv;$('#mfrom').value=kf}
}
function renderInbox(){renderList();renderDet()}
$('#clist').addEventListener('click',e=>{const b=e.target.closest('.ci');if(b){S.sel=b.dataset.id;renderInbox()}});
$('#fch').addEventListener('change',renderList);$('#fst').addEventListener('change',renderList);
$('#cdet').addEventListener('change',e=>{const c=S.convos.find(x=>x.id===S.sel);if(!c)return;const k={dst:'status',dcamp:'campaign',dseg:'segment',dph:'phone'}[e.target.id];if(k)put('convos',{...c,[k]:e.target.value})});
$('#cdet').addEventListener('click',async e=>{
 const c=S.convos.find(x=>x.id===S.sel);if(!c)return;const id=e.target.id;
 if(e.target.dataset.q!=null){$('#mtext').value=quickReplies(c)[+e.target.dataset.q][1];$('#mfrom').value='shop';return}
 if(id==='bk'){S.sel=null;renderInbox()}
 if(id==='mcp')copy(val('mtext'),e.target);
 if(id==='madd'){const t=val('mtext').trim();if(!t)return;const from=val('mfrom');$('#mtext').value='';const st=from==='kh'?'moi':(c.status==='moi'?'dang':c.status);await put('convos',{...c,status:st,updated:Date.now(),msgs:[...L(c.msgs),{from,text:t,at:Date.now()}]})}
 if(id==='mdel')dialog(`<h3>Xóa khách “${esc(c.name)}”?</h3><p class="mut">Tin nhắn và đơn của khách này sẽ mất.</p>`,()=>{del('convos',c.id);S.sel=null},'Xóa');
 if(id==='mord')orderDlg(c);
});
function orderDlg(c){
 if(!S.products.length){dialog('<h3>Chưa có sản phẩm</h3><p class="mut">Thêm sản phẩm ở tab Kho hàng trước.</p>',()=>{},'Đóng');return}
 dialog(`<h3>Chốt đơn cho ${esc(c.name)}</h3><label for="op">Sản phẩm</label><select id="op">${S.products.map(p=>`<option value="${esc(p.id)}">${esc(p.name)} (còn ${esc(p.stock)})</option>`).join('')}</select><div class="two"><div><label for="oq">Số lượng</label><input id="oq" type="number" inputmode="numeric" value="1" min="1"></div><div><label for="opr">Giá bán (₫)</label><input id="opr" type="number" inputmode="numeric"></div></div><p class="mut">Tồn kho sẽ tự trừ.</p>`,()=>{
  const p=P(val('op')),q=Math.max(1,+val('oq')||1);const pr=+val('opr')||+p.price||0;
  put('products',{...p,stock:(+p.stock||0)-q});
  put('convos',{...c,status:'chot',updated:Date.now(),orders:[...L(c.orders),{product:p.id,qty:q,price:pr,at:Date.now()}]});
 },'Chốt đơn');
 const fill=()=>{const p=P(val('op'));$('#opr').value=p?.price||''};$('#op').addEventListener('change',fill);fill();
}
$('#newc').addEventListener('click',()=>{
 dialog(`<h3>Thêm khách mới</h3><label for="nn">Tên khách</label><input id="nn" required><div class="two"><div><label for="nch">Kênh</label><select id="nch"><option value="fb">Facebook</option><option value="zalo">Zalo</option></select></div><div><label for="nph">SĐT (tùy chọn)</label><input id="nph" inputmode="tel"></div></div><label for="ncamp">Đến từ chiến dịch</label><select id="ncamp"><option value="">Không rõ / tự nhiên</option>${S.campaigns.map(x=>`<option value="${esc(x.id)}">${esc(x.name)}</option>`).join('')}</select><label for="nmsg">Tin nhắn đầu tiên của khách</label><textarea id="nmsg" placeholder="Dán tin nhắn khách gửi..."></textarea>`,()=>{
  const name=val('nn').trim();if(!name)return false;const t=val('nmsg').trim();const o={id:uid(),name,channel:val('nch'),phone:val('nph').trim(),campaign:val('ncamp'),status:'moi',segment:'',msgs:t?[{from:'kh',text:t,at:Date.now()}]:[],orders:[],updated:Date.now()};S.sel=o.id;put('convos',o);
 },'Thêm');
});

/* ---------- kho ---------- */
function renderStock(){
 const arr=[...S.products].sort((a,b)=>flags(b).length-flags(a).length);
 $('#pbody').innerHTML=arr.length?arr.map(p=>`<tr><td><b>${esc(p.name)}</b><div>${flags(p).map(f=>`<span class="tag ${f[0]}">${esc(f[1])}</span>`).join(' ')}</div></td><td>${esc(CAT[p.cat]||'')}</td><td class="n">${esc(p.stock)} ${esc(p.unit||'')}</td><td class="n">${vnd(p.price)}</td><td>${esc(p.exp||'–')}</td><td class="n">${sold(p.id)}</td><td><div class="acts"><button data-a="in" data-id="${esc(p.id)}">+ Nhập</button><button data-a="ed" data-id="${esc(p.id)}">Sửa</button><button data-a="ad" data-id="${esc(p.id)}" class="gold">Chạy QC</button></div></td></tr>`).join(''):'<tr><td colspan="7"><div class="empty">Chưa có sản phẩm. Bấm “+ Thêm sản phẩm”.</div></td></tr>';
}
function prodDlg(p){
 p=p||{id:uid(),cat:'keo',unit:'hộp',min:10};
 dialog(`<h3>${p.name?'Sửa sản phẩm':'Thêm sản phẩm'}</h3><label for="pn">Tên sản phẩm</label><input id="pn" value="${esc(p.name||'')}" required><div class="two"><div><label for="pc">Loại</label><select id="pc">${Object.entries(CAT).map(([k,t])=>`<option value="${k}"${k===p.cat?' selected':''}>${t}</option>`).join('')}</select></div><div><label for="pu">Đơn vị</label><input id="pu" value="${esc(p.unit||'')}"></div></div><div class="two"><div><label for="ps">Tồn kho</label><input id="ps" type="number" inputmode="numeric" value="${esc(p.stock??'')}"></div><div><label for="pm">Báo sắp hết khi ≤</label><input id="pm" type="number" inputmode="numeric" value="${esc(p.min??10)}"></div></div><div class="two"><div><label for="pp">Giá bán (₫)</label><input id="pp" type="number" inputmode="numeric" value="${esc(p.price??'')}"></div><div><label for="pe">Hạn dùng</label><input id="pe" type="date" value="${esc(p.exp||'')}"></div></div><label for="pnt">Điểm nổi bật (1 câu, để soạn quảng cáo)</label><textarea id="pnt" placeholder="VD: Sô-cô-la sữa Nga nổi tiếng với bao bì em bé quen thuộc">${esc(p.note||'')}</textarea>
<details ${p.origin||p.size?'open':''} style="margin-top:10px"><summary style="cursor:pointer;font-weight:600">Thông tin để bài quảng cáo đầy đủ, chuẩn SEO</summary>
<div class="two"><div><label for="por">Xuất xứ / thương hiệu</label><input id="por" value="${esc(p.origin||'')}" placeholder="Nga – Krasny Oktyabr"></div><div><label for="psz">Quy cách</label><input id="psz" value="${esc(p.size||'')}" placeholder="Thanh 90g / thùng 24 lon"></div></div>
<label for="pig">Thành phần chính</label><input id="pig" value="${esc(p.ingr||'')}" placeholder="Sữa, ca cao, đường...">
<label for="pst">Bảo quản</label><input id="pst" value="${esc(p.store||'')}" placeholder="Nơi khô ráo, thoáng mát, tránh nắng">
<label for="pus">Cách dùng</label><input id="pus" value="${esc(p.usage||'')}" placeholder="Ăn liền / hâm nóng 3 phút...">
<label for="pkw">Từ khóa khách hay tìm (cách nhau dấu phẩy)</label><input id="pkw" value="${esc(p.kw||'')}" placeholder="kẹo Alenka, sô cô la Nga">
<label style="display:flex;gap:8px;align-items:center;color:var(--ink)"><input id="plg" type="checkbox" style="width:auto" ${p.legal?'checked':''}> Có tem nhãn phụ tiếng Việt và giấy tờ nhập khẩu</label>
</details>${p.name?'<div style="margin-top:10px"><button type="button" id="pdel">Xóa sản phẩm</button></div>':''}`,()=>{
  const name=val('pn').trim();if(!name)return false;
  put('products',{...p,name,cat:val('pc'),unit:val('pu'),stock:+val('ps')||0,min:+val('pm')||10,price:+val('pp')||0,exp:val('pe'),note:val('pnt'),origin:val('por').trim(),size:val('psz').trim(),ingr:val('pig').trim(),store:val('pst').trim(),usage:val('pus').trim(),kw:val('pkw').trim(),legal:!!document.getElementById('plg')?.checked});
 });
 $('#pdel')?.addEventListener('click',()=>{del('products',p.id);$('#dlg').close()});
}
$('#newp').addEventListener('click',()=>prodDlg());
$('#pbody').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const p=P(b.dataset.id);if(!p)return;
 if(b.dataset.a==='ed')prodDlg(p);
 if(b.dataset.a==='in')dialog(`<h3>Nhập thêm: ${esc(p.name)}</h3><label for="iq">Số lượng nhập</label><input id="iq" type="number" inputmode="numeric" value="10"><label for="ie">Hạn dùng lô mới (tùy chọn)</label><input id="ie" type="date">`,()=>{put('products',{...p,stock:(+p.stock||0)+(+val('iq')||0),exp:val('ie')||p.exp})},'Nhập kho');
 if(b.dataset.a==='ad'){S.pre=p.id;location.hash='chien-dich';renderCampForm()}
});

/* ---------- chiến dịch: form ---------- */
function renderCampForm(){
 const cur=S.pre||$('#cp').value;
 $('#cp').innerHTML=S.products.length?S.products.map(p=>`<option value="${esc(p.id)}"${p.id===cur?' selected':''}>${esc(p.name)}${flags(p).length?' · '+flags(p).map(f=>f[1]).join(', '):''}</option>`).join(''):'<option value="">Thêm sản phẩm ở tab Kho trước</option>';
 S.pre=null;
 const segs={};S.convos.filter(c=>L(c.orders).length&&c.segment).forEach(c=>segs[c.segment]=(segs[c.segment]||0)+1);
 const top=Object.entries(segs).sort((a,b)=>b[1]-a[1]).slice(0,4);
 $('#cwhohint').textContent=top.length?'Nhóm khách đã chốt đơn trong Hộp thư: '+top.map(([k,n])=>k+' ('+n+')').join(', ')+'. App sẽ đưa vào tệp gợi ý.':'Gắn “Nhóm khách” cho người đã chốt trong Hộp thư để app gợi ý tệp sát hơn.';
}
/* ---------- ảnh / video ---------- */
const seek=(v,t)=>new Promise(r=>{const to=setTimeout(r,2500);v.onseeked=()=>{clearTimeout(to);r()};v.currentTime=t});
function grab(src,max=480){const w=src.videoWidth||src.naturalWidth,h=src.videoHeight||src.naturalHeight;const k=Math.min(1,max/Math.max(w,h));const c=document.createElement('canvas');c.width=Math.max(1,Math.round(w*k));c.height=Math.max(1,Math.round(h*k));c.getContext('2d').drawImage(src,0,0,c.width,c.height);return new Promise(r=>c.toBlob(r,'image/jpeg',.8))}
function vidInfo(url){return new Promise((res,rej)=>{const v=document.createElement('video');v.muted=true;v.playsInline=true;v.preload='auto';v.onloadedmetadata=async()=>{try{const d=isFinite(v.duration)?v.duration:0;await seek(v,Math.min(1,d/2));const b=await grab(v);res({dur:d,thumb:b?URL.createObjectURL(b):''})}catch(e){rej(e)}};v.onerror=()=>rej(new Error('Không đọc được video'));v.src=url})}
async function addFiles(list){
 for(const f of list){
  const isV=f.type.startsWith('video/');if(!isV&&!f.type.startsWith('image/'))continue;
  const url=URL.createObjectURL(f);const m={key:uid(),file:f,type:isV?'video':'image',url,name:'',dur:0,thumb:isV?'':url,busy:isV};S.media.push(m);renderMedia();
  if(isV){try{const r=await vidInfo(url);m.dur=r.dur;m.thumb=r.thumb}catch(e){m.err=e.message}m.busy=false;renderMedia()}
 }
}
function nameMedia(){let a=0,v=0;S.media.forEach(m=>m.name=m.type==='video'?'Video '+(++v):'Ảnh '+(++a))}
function renderMedia(){
 nameMedia();
 $('#mprev').innerHTML=S.media.map(m=>`<div class="mi">${m.thumb?`<img src="${esc(m.thumb)}" alt="${esc(m.name)}">`:''}<span>${esc(m.name)}${m.type==='video'&&m.dur?' · '+Math.round(m.dur)+'s':''}${m.busy?' · đang đọc':''}${m.err?' · lỗi':''}</span><button type="button" data-k="${esc(m.key)}" aria-label="Bỏ ${esc(m.name)}">×</button></div>`).join('');
}
$('#cmedia').addEventListener('change',e=>{addFiles([...e.target.files]);e.target.value=''});
$('#mprev').addEventListener('click',e=>{const k=e.target.dataset.k;if(k){S.media=S.media.filter(m=>m.key!==k);renderMedia()}});
const drop=$('#drop');
['dragenter','dragover'].forEach(t=>drop.addEventListener(t,e=>{e.preventDefault();drop.classList.add('ov')}));
['dragleave','drop'].forEach(t=>drop.addEventListener(t,e=>{e.preventDefault();drop.classList.remove('ov')}));
drop.addEventListener('drop',e=>addFiles([...(e.dataTransfer?.files||[])]));

/* ---------- chiến dịch: soạn theo mẫu ---------- */
const AUD={
 keo:{age_min:24,age_max:45,gender:'Nữ',interests:['Bánh kẹo','Quà tặng','Làm cha mẹ','Sô-cô-la','Mua sắm trực tuyến'],why:'Người mua kẹo bánh nhập khẩu chủ yếu là phụ nữ đi làm, mẹ có con nhỏ và người mua quà biếu.'},
 thit:{age_min:25,age_max:50,gender:'Tất cả',interests:['Đồ hộp','Nấu ăn','Cắm trại','Du lịch bụi','Nhà hàng'],why:'Thịt hộp hợp người nấu ăn gia đình, đi phượt, cắm trại và quán ăn nhỏ cần nguyên liệu dự trữ.'},
 khac:{age_min:24,age_max:50,gender:'Tất cả',interests:['Hàng nhập khẩu','Thực phẩm','Mua sắm trực tuyến'],why:'Tệp chung cho thực phẩm nhập khẩu.'}
};
function lineSplit(dur,texts){
 dur=Math.max(4,Math.round(dur||15));const w=texts.map(t=>Math.max(1,t.split(/\s+/).length));const tot=w.reduce((a,b)=>a+b,0);
 let t=0;return texts.map((x,i)=>{const s=t;t=i===texts.length-1?dur:Math.min(dur,Math.round(t+dur*w[i]/tot));return{start:s,end:t,text:x}});
}
/* ---------- thông tin shop ---------- */
const shop=()=>(S.settings||[]).find(x=>x.id==='shop')||{};
function shopDlg(){
 const s=shop();
 dialog(`<h3>Thông tin shop</h3><p class="mut">Dùng để ghi cuối mỗi bài quảng cáo.</p><label for="sn">Tên shop / trang</label><input id="sn" value="${esc(s.name||'')}" placeholder="VD: Hàng Nga Chính Hãng"><div class="two"><div><label for="sph">Số điện thoại / Zalo</label><input id="sph" inputmode="tel" value="${esc(s.phone||'')}"></div><div><label for="sar">Khu vực bán</label><input id="sar" value="${esc(s.area||'')}" placeholder="TP.HCM"></div></div><label for="sad">Địa chỉ cửa hàng (tùy chọn)</label><input id="sad" value="${esc(s.address||'')}"><label for="ssh">Giao hàng</label><input id="ssh" value="${esc(s.ship||'')}" placeholder="VD: Giao toàn quốc, nội thành giao trong ngày, kiểm tra hàng trước khi nhận"><label for="spr">Ưu đãi đang chạy (để trống nếu không có)</label><input id="spr" value="${esc(s.promo||'')}" placeholder="VD: Mua 10 tặng 1 đến hết 31/1">`,()=>{
  put('settings',{id:'shop',name:val('sn').trim(),phone:val('sph').trim(),area:val('sar').trim(),address:val('sad').trim(),ship:val('ssh').trim(),promo:val('spr').trim()});
 });
}

/* ---------- soạn bài chuẩn SEO ---------- */
const KW={keo:['kẹo Nga','bánh kẹo Nga nhập khẩu','kẹo Nga chính hãng','quà Tết'],thit:['thịt hộp Nga','đồ hộp Nga nhập khẩu','thịt hầm đóng hộp','thực phẩm dự trữ'],khac:['hàng Nga nhập khẩu','thực phẩm Nga']};
const cap=s=>s?s[0].toUpperCase()+s.slice(1):'';
const noMark=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').replace(/Đ/g,'D');
const hashtag=s=>'#'+noMark(s).split(/[^a-zA-Z0-9]+/).filter(w=>w&&!/\d/.test(w)).map(w=>w[0].toUpperCase()+w.slice(1)).join('');
const fmtDate=s=>{const[y,m,d]=(s||'').split('-');return d?`${d}/${m}/${y}`:''};
function keywords(p,area){
 const own=(p.kw||'').split(',').map(s=>s.trim()).filter(Boolean);
 const base=KW[p.cat]||KW.khac;const k=[...own,p.name,...base];
 if(area)k.push(base[0]+' '+area.split(',')[0].trim());
 return[...new Set(k.map(s=>s.trim()).filter(Boolean))];
}
const ANG={
 keo:[
  {angle:'Quà tặng',short:'quà biếu Tết ý nghĩa',hook:(n,k)=>`🎁 Đang tìm quà biếu Tết khác biệt? ${n} – ${k} chính hãng, vị ngon chuẩn Nga, ai nhận cũng thích.`,intro:n=>`Không chỉ là món ngọt quen thuộc của nhiều thế hệ người Nga, ${n} còn là món quà tinh tế để biếu ông bà, đối tác, đồng nghiệp hay làm quà cho bé.`,ben:['Hương vị đặc trưng, khác hẳn bánh kẹo trong nước','Hợp làm quà biếu Tết, quà tặng sự kiện, quà cho bé']},
  {angle:'Chính hãng, rõ nguồn gốc',short:'hàng nhập khẩu rõ nguồn gốc',hook:(n,k)=>`🇷🇺 Mua ${k} sao cho đúng hàng thật? ${n} tại shop nhập khẩu từ Nga, xem được hạn dùng từng lô.`,intro:n=>`Thị trường có nhiều kẹo Nga trôi nổi, không rõ hạn dùng. Shop chỉ bán ${n} có nguồn gốc rõ ràng, chụp ảnh hàng thật và hạn dùng gửi anh/chị trước khi chốt đơn.`,ben:['Gửi ảnh hàng thật và hạn dùng từng lô trước khi mua','Hương vị đúng chuẩn Nga, không pha trộn hàng trôi nổi']},
  {angle:'Giá & tiện',short:'giá tốt, giao tận nhà',hook:(n,k,pr,ar)=>`💥 ${cap(k)} giá chỉ ${pr} – ${n} giao tận nhà${ar?' '+ar:''}.`,intro:n=>`Muốn ăn thử ${n} mà ngại ra cửa hàng? Chỉ cần nhắn tin, shop giao tận nơi, mua số lượng có giá sỉ cho đại lý, cửa hàng, công ty đặt quà.`,ben:['Mua lẻ hay mua sỉ đều có giá tốt','Đặt hàng nhanh qua tin nhắn, giao tận nơi']}
 ],
 thit:[
  {angle:'Bữa ăn tiện lợi',short:'bữa cơm nhanh đủ chất',hook:(n,k)=>`🍲 Bữa cơm nhanh mà vẫn đủ chất? ${n} – ${k} mở nắp là dùng ngay.`,intro:n=>`Những hôm bận rộn, chỉ cần một hộp ${n} là có ngay món mặn đậm đà cho cả nhà: ăn liền với cơm, bánh mì, hoặc nấu cùng rau củ, mì, khoai tây.`,ben:['Tiện lợi: mở nắp ăn liền, không cần sơ chế','Chế biến được nhiều món: kho, xào, nấu súp, kẹp bánh mì']},
  {angle:'Đi phượt, cắm trại, dự trữ',short:'đồ ăn mang theo, dự trữ',hook:(n,k)=>`🏕️ Đi phượt, cắm trại hay dự trữ trong nhà? ${n} – ${k} gọn nhẹ, để lâu, mở ra là ăn.`,intro:n=>`${n} là lựa chọn quen thuộc của dân đi phượt và các gia đình thích dự trữ đồ ăn: hộp kín, dễ mang theo, không cần tủ lạnh khi chưa mở nắp.`,ben:['Gọn nhẹ, dễ mang theo khi đi xa','Hợp dự trữ trong nhà cho những ngày bận rộn']},
  {angle:'Giá sỉ cho quán',short:'giá sỉ cho quán ăn',hook:(n,k,pr)=>`🍻 Quán nhậu, quán ăn cần món nhanh mà lạ miệng? ${cap(k)} ${n} giá chỉ ${pr}, lấy thùng có giá sỉ.`,intro:n=>`${n} chế biến nhanh thành nhiều món nhậu, món ăn kèm hấp dẫn. Shop có giá sỉ theo thùng cho quán ăn, quán nhậu và đại lý.`,ben:['Giá sỉ theo thùng cho quán và đại lý','Chế biến nhanh, đổi món cho thực đơn']}
 ],
 khac:[
  {angle:'Chính hãng',short:'hàng nhập khẩu',hook:(n,k)=>`🇷🇺 ${n} – ${k} chính hãng tại shop.`,intro:n=>`Shop chuyên ${n} nhập khẩu từ Nga, có nguồn gốc rõ ràng.`,ben:['Nguồn gốc rõ ràng']},
  {angle:'Quà tặng',short:'quà tặng',hook:(n,k)=>`🎁 Quà tặng độc đáo: ${n} – ${k}.`,intro:n=>`${n} là món quà lạ, ý nghĩa cho người thân.`,ben:['Hợp làm quà']},
  {angle:'Giá & tiện',short:'giá tốt',hook:(n,k,pr)=>`💥 ${cap(k)} giá chỉ ${pr}.`,intro:n=>`Đặt ${n} qua tin nhắn, giao tận nơi.`,ben:['Giao tận nơi']}
 ]
};
function buildPost(p,i,area){
 const s=shop(),kws=keywords(p,area),main=kws[0],a=(ANG[p.cat]||ANG.khac)[i];
 const pr=`${vnd(p.price)}/${p.unit||'sp'}`;const ar=area?area.split(',')[0].trim():'';
 const ben=[...a.ben];
 if(p.note)ben.unshift(p.note.replace(/\.$/,''));
 if(p.legal)ben.push('Hàng nhập khẩu có tem nhãn phụ tiếng Việt, giấy tờ đầy đủ');
 ben.push(`Giá ${pr}${i===2?'':', mua số lượng có giá sỉ'}`);
 const info=[['Xuất xứ',p.origin],['Quy cách',p.size],['Thành phần',p.ingr],['Hạn sử dụng',p.exp?fmtDate(p.exp):''],['Bảo quản',p.store],['Cách dùng',p.usage]].filter(r=>r[1]);
 const tags=[...new Set([...kws.slice(0,5).map(hashtag),hashtag(s.name||'HangNga'),'#HangNgaChinhHang'])].slice(0,7);
 const contact=[`👉 Nhắn tin ngay cho ${s.name||'shop'} để được tư vấn và giữ hàng!`,s.phone?`📞 Hotline/Zalo: ${s.phone}`:'',s.address?`📍 ${s.address}`:''].filter(Boolean);
 const text=[a.hook(p.name,main,pr,ar),'',a.intro(p.name),'',`✅ Vì sao nên chọn ${p.name}?`,...ben.map(b=>'• '+b),
  ...(info.length?['',`📦 Thông tin sản phẩm`,...info.map(([k,v])=>`• ${k}: ${v}`)]:[]),
  '',`💰 Giá: ${pr}`,...(s.promo?[`🎁 Ưu đãi: ${s.promo}`]:[]),`🚚 ${s.ship||'Giao hàng tận nơi'}${ar&&!(s.ship||'').includes(ar)?' – '+ar:''}`,
  '',...contact,'',tags.join(' ')].join('\n');
 let headline=`${cap(main)} chính hãng – ${a.short}`;if(headline.length>60)headline=`${cap(main)} – ${a.short}`;
 return{angle:a.angle,headline,text,cta:'Gửi tin nhắn',kw:main};
}
function seoCheck(d,p){
 const t=d.text||'',h=d.headline||'',k=(d.kw||'').toLowerCase();
 const words=t.replace(/#\S+/g,'').split(/\s+/).filter(Boolean).length;
 const tags=(t.match(/#[\p{L}\p{N}_]+/gu)||[]).length;
 const phone=/(\+?84|0)[\s.]?\d([\s.]?\d){7,9}/.test(t);
 const risky=/(tốt nhất|số 1|100%|chữa|trị bệnh|giảm cân)/i.exec(t);
 const c=[
  [words>=120&&words<=450,`Độ dài ${words} chữ (nên 120–450)`],
  [!!k&&h.toLowerCase().includes(k),'Tiêu đề có từ khóa chính'],
  [!!k&&t.slice(0,125).toLowerCase().includes(k),'Từ khóa nằm trong 125 ký tự đầu (trước “Xem thêm”)'],
  [h.length>0&&h.length<=60,`Tiêu đề ${h.length} ký tự (≤ 60)`],
  [/giá/i.test(t)&&/\d/.test(t),'Có giá rõ ràng'],
  [/xuất xứ|nhập khẩu/i.test(t),'Có nguồn gốc / xuất xứ'],
  [/(nhắn|inbox|gọi|liên hệ|đặt hàng)/i.test(t),'Có lời kêu gọi hành động'],
  [phone,'Có số điện thoại / Zalo'],
  [tags>=3&&tags<=8,`${tags} hashtag (nên 3–8)`],
  [!risky,risky?`Tránh cụm “${risky[0]}” (dễ bị Facebook từ chối)`:'Không có từ ngữ dễ bị từ chối']
 ];
 const miss=p?[['Xuất xứ',p.origin],['Quy cách',p.size],['Thành phần',p.ingr],['Bảo quản',p.store],['Cách dùng',p.usage]].filter(r=>!r[1]).map(r=>r[0]):[];
 return{c,score:c.filter(x=>x[0]).length,total:c.length,miss};
}
function seoHtml(d,p){
 const r=seoCheck(d,p);const good=r.score>=r.total-1;
 return `<div class="seo"><div class="row"><b>Điểm SEO: ${r.score}/${r.total}</b><span class="tag ${good?'ok':'warn'}">${good?'Đạt':'Cần bổ sung'}</span></div><ul>${r.c.map(([ok,t])=>`<li class="${ok?'y':'n'}">${ok?'✓':'✗'} ${esc(t)}</li>`).join('')}</ul>${r.miss.length?`<div class="mut">Sản phẩm còn thiếu: ${esc(r.miss.join(', '))}. Điền ở Kho hàng → Sửa để bài đầy đủ hơn.</div>`:''}${!shop().phone?'<div class="mut">Chưa có số điện thoại shop: bấm “Thông tin shop”.</div>':''}</div>`;
}
function makePlan(){
 const p=P($('#cp').value);if(!p){$('#genmsg').textContent='Chọn sản phẩm trước.';return}
 if(S.media.some(m=>m.busy)){$('#genmsg').textContent='Đợi đọc xong video đã chọn.';return}
 const A=AUD[p.cat]||AUD.khac;const segs=[...new Set(S.convos.filter(c=>L(c.orders).some(o=>o.product===p.id)&&c.segment).map(c=>c.segment))];
 const who=val('cwho').trim();const per=Math.max(50000,+val('cbud')||150000),days=Math.max(3,+val('cdays')||7);
 const price=+p.price||0;const note=p.note||`${p.name} nhập khẩu Nga chính hãng`;const d=daysTo(p.exp);
 const urgent=d!==null&&d<=60?` Số lượng có hạn, ưu tiên khách nhắn sớm.`:'';
 const media=S.media.filter(m=>!m.err);
 const imgs=media.filter(m=>m.type==='image').map(m=>m.name),vids=media.filter(m=>m.type==='video');
 const pick=i=>vids[i]?.name||imgs[i]||vids[0]?.name||imgs[0]||'';
 const area=val('carea').trim()||shop().area||'';
 const ads=[0,1,2].map(i=>({...buildPost(p,i,area),media:pick(i)}));
 const n=Math.max(1,Math.min(3,media.length||3));const each=Math.round(per/n/1000)*1000;
 const maxMsg=Math.max(8000,Math.round(price*0.12/1000)*1000),cpo=Math.max(20000,Math.round(price*0.3/1000)*1000);
 const split=Array.from({length:n},(_,i)=>({item:`Mẫu ${i+1} · ${ads[i].angle}${ads[i].media?' · '+ads[i].media:''}`,per_day:each,why:'Chia đều để so sánh công bằng trong giai đoạn thử.'}));
 const vo=vids.map((v,i)=>{const ad=ads[Math.min(i,2)];return{media:v.name,lines:lineSplit(v.dur,[`Bạn đã thử ${p.name} hàng Nga chính hãng chưa?`,note+'.',`Giá chỉ ${vnd(price).replace('₫',' đồng')} một ${p.unit||'sản phẩm'}, giao tận nhà.`,'Nhắn tin ngay cho shop để giữ hàng nhé!'])}});
 S.plan={product:p.id,name:`${p.name} · ${A.interests[0]} · ${today().slice(5)}`,objective:val('cobj'),budget_per_day:per,days,
  audience:{...A,interests:[...A.interests],locations:[val('carea')||'TP.HCM, bán kính 15km'],exclude:['Khách đã mua (tải danh sách SĐT từ Hộp thư lên làm Đối tượng tùy chỉnh rồi loại trừ)','Người đã nhắn tin trang trong 30 ngày'],why:A.why+(segs.length?` Khách đã chốt thuộc nhóm: ${segs.join(', ')}.`:'')+(who?` Ghi chú của anh: ${who}`:'')},
  diagnosis:'Tệp rộng (nhiều tỉnh, độ tuổi 18–65, Facebook tự mở rộng) khiến quảng cáo đến người chỉ tò mò. Thu hẹp theo khu vực giao được, độ tuổi người mua thật và tắt “Advantage+ đối tượng” giai đoạn đầu.',
  ads,voiceovers:vo,keywords:keywords(p,val('carea').trim()||shop().area||''),
  budget:{per_day:per,days,total:per*days,why:`Chạy ${n} mẫu song song, mỗi mẫu cần khoảng 3 ngày và 10–15 tin nhắn mới đủ để đánh giá.`,split,test:`3 ngày đầu chạy đều ${n} mẫu, không sửa quảng cáo.`,scale:`Mẫu nào có chi phí mỗi tin nhắn dưới ${vnd(maxMsg)} và ra đơn: tăng 20–30% ngân sách mỗi 2 ngày.`,stop:`Tắt mẫu có chi phí mỗi tin nhắn trên ${vnd(maxMsg)} sau 3 ngày, hoặc tiêu quá ${vnd(cpo*2)} mà chưa ra đơn.`},
  kpi:{max_cost_per_message:maxMsg,target_cost_per_order:cpo,notes:'Ngưỡng tính theo giá bán; sửa lại nếu biên lợi nhuận khác.'},
  tips:['Video dọc 9:16, 3 giây đầu cho thấy sản phẩm thật và giá.','Chữ trên ảnh ít, để thông tin ở phần nội dung.','Trả lời tin nhắn trong 5 phút đầu, tỉ lệ chốt cao hơn hẳn.','Gắn “Đến từ chiến dịch” cho mỗi khách để biết mẫu nào ra đơn.'],
  voice:'',rate:+val('crate')||1,
  media:media.map(m=>({name:m.name,type:m.type,dur:Math.round(m.dur),key:m.key}))};
 $('#genmsg').textContent='';renderPlan();$('#plan').scrollIntoView({block:'start',behavior:'smooth'});
}
$('#gen').addEventListener('click',makePlan);
$('#shopbtn').addEventListener('click',shopDlg);

/* ---------- chiến dịch: hiển thị & sửa ---------- */
const ts=s=>{const ms=Math.round((+s||0)*1000);const h=Math.floor(ms/36e5),m=Math.floor(ms/6e4)%60,se=Math.floor(ms/1e3)%60;return[h,m,se].map(n=>String(n).padStart(2,'0')).join(':')+','+String(ms%1000).padStart(3,'0')};
const mmss=s=>{s=Math.round(+s||0);return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')};
const srt=vo=>L(vo.lines).map((l,i)=>`${i+1}\n${ts(l.start)} --> ${ts(l.end)}\n${l.text}\n`).join('\n');
const voText=vo=>L(vo.lines).map(l=>l.text).join(' ');
const urlCache={};
async function mediaUrl(x,name){
 const m=L(x.media).find(m=>m.name===name);if(!m)return'';
 const loc=S.media.find(s=>s.key===m.key);if(loc)return loc.url;
 if(!m.path)return'';if(urlCache[m.path]&&urlCache[m.path].t>Date.now()-50*60e3)return urlCache[m.path].u;
 const{data}=await S.sb.storage.from('banhang').createSignedUrl(m.path,3600);if(data?.signedUrl)urlCache[m.path]={u:data.signedUrl,t:Date.now()};return data?.signedUrl||'';
}
function planText(x){
 const a=x.audience||{},bd=x.budget||{};
 return `CHIẾN DỊCH: ${x.name}\nMục tiêu: ${x.objective}\nNgân sách: ${vnd(x.budget_per_day)}/ngày × ${x.days} ngày${bd.total?' = '+vnd(bd.total):''}\n${L(bd.split).map(s=>`  - ${s.item}: ${vnd(s.per_day)}/ngày`).join('\n')}\n\nĐỐI TƯỢNG\nTuổi: ${a.age_min}-${a.age_max} · Giới tính: ${a.gender}\nVị trí: ${L(a.locations).join('; ')}\nSở thích: ${L(a.interests).join(', ')}\nLoại trừ: ${L(a.exclude).join('; ')}\n\n${L(x.ads).map((d,i)=>`QUẢNG CÁO ${i+1} (${d.angle})${d.media?' · dùng '+d.media:''}\nTiêu đề: ${d.headline}\nNội dung: ${d.text}\nNút: ${d.cta}`).join('\n\n')}${L(x.voiceovers).length?'\n\nTHUYẾT MINH\n'+L(x.voiceovers).map(v=>v.media+':\n'+L(v.lines).map(l=>`[${mmss(l.start)}-${mmss(l.end)}] ${l.text}`).join('\n')).join('\n\n'):''}\n\nNGƯỠNG: tắt nếu chi phí/tin nhắn > ${vnd(x.kpi?.max_cost_per_message)}; mục tiêu chi phí/đơn ${vnd(x.kpi?.target_cost_per_order)}${bd.scale?'\nTăng ngân sách: '+bd.scale:''}${bd.stop?'\nTắt khi: '+bd.stop:''}`;
}
const ed=(path,v,big)=>big?`<textarea data-p="${path}" rows="4">${esc(v)}</textarea>`:`<input data-p="${path}" value="${esc(v)}">`;
function renderPlan(){
 const x=S.plan;if(!x)return;const a=x.audience||{};const p=P(x.product);const bd=x.budget||{};
 const sp=L(bd.split);const mx=Math.max(1,...sp.map(s=>+s.per_day||0));
 $('#plan').innerHTML=`<label>Tên chiến dịch</label>${ed('name',x.name)}<div class="mut" style="margin-top:4px">${esc(p?.name||'')} · ${esc(x.objective||'')}</div>
 <div class="aud"><h3>Tệp khách</h3>
  <div class="two"><div><label>Tuổi từ</label>${ed('audience.age_min',a.age_min)}</div><div><label>đến</label>${ed('audience.age_max',a.age_max)}</div></div>
  <label>Giới tính</label>${ed('audience.gender',a.gender)}
  <label>Vị trí</label>${ed('audience.locations',L(a.locations).join('; '))}
  <label>Sở thích (cách nhau dấu phẩy)</label>${ed('audience.interests',L(a.interests).join(', '))}
  <label>Loại trừ</label>${ed('audience.exclude',L(a.exclude).join('; '),true)}
  <div class="mut" style="margin-top:6px">${esc(a.why||'')}</div>
  <div style="margin-top:8px"><button id="cpphone">Chép SĐT khách đã mua (để tạo đối tượng loại trừ / tương tự)</button></div>
 </div>
 <div class="mut">${esc(x.diagnosis||'')}</div>
 <h3 style="margin-top:16px">Ngân sách gợi ý</h3><div id="pbud"></div>
 ${L(x.voiceovers).length?'<h3 style="margin-top:16px">Thuyết minh video</h3><div class="hint" style="margin-top:0">Sửa lời từng câu, bấm “Nghe thử” để nghe giọng đọc tiếng Việt của máy chạy khớp với video. Để có file video kèm giọng: chép lời, dán vào CapCut (Văn bản → Chuyển văn bản thành giọng nói). Phụ đề SRT dán vào ô phụ đề khi tạo quảng cáo Facebook.</div><div id="pvo"></div>':''}
 <h3 style="margin-top:16px">3 mẫu bài quảng cáo</h3><div id="pads"></div>
 <h3 style="margin-top:14px">Theo dõi</h3><div id="pkpi"></div><ul id="ptips"></ul>
 <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px"><button class="pri" id="psave">${x.id?'Lưu thay đổi':'Lưu chiến dịch'}</button><button id="pcopy">Chép để dán vào Ads Manager</button></div><div class="hint" id="pmsg"></div>`;
 $('#pbud').innerHTML=`<div class="two"><div><label>Mỗi ngày (₫)</label>${ed('budget_per_day',x.budget_per_day)}</div><div><label>Số ngày</label>${ed('days',x.days)}</div></div>
  <p><b>Tổng: ${vnd((+x.budget_per_day||0)*(+x.days||0))}</b> · ${esc(bd.why||'')}</p>
  ${sp.map(s=>`<div class="bud"><div class="row"><span>${esc(s.item)}</span><b>${vnd(s.per_day)}/ngày</b></div><div class="tr"><i style="width:${Math.round((+s.per_day||0)/mx*100)}%"></i></div></div>`).join('')}
  ${[['Thử nghiệm',bd.test],['Tăng ngân sách khi',bd.scale],['Tắt khi',bd.stop]].filter(r=>r[1]).map(([k,v])=>`<div style="margin-top:6px"><b>${esc(k)}:</b> ${esc(v)}</div>`).join('')}`;
 if($('#pvo')){$('#pvo').innerHTML=L(x.voiceovers).map((v,vi)=>`<div class="vo" data-vi="${vi}"><b>${esc(v.media)}</b><video playsinline controls muted></video>
  ${L(v.lines).map((l,li)=>`<div class="vl" data-li="${li}"><time>${mmss(l.start)}–${mmss(l.end)}</time>${ed(`voiceovers.${vi}.lines.${li}.text`,l.text)}</div>`).join('')}
  <div class="acts" style="margin-top:8px">${'speechSynthesis' in window?'<button class="gold" data-a="play">Nghe thử cùng video</button><button data-a="stop">Dừng</button>':''}<button data-a="cptext">Chép lời thuyết minh</button><button data-a="cpsrt">Chép phụ đề SRT</button></div></div>`).join('');
  L(x.voiceovers).forEach(async(v,vi)=>{const u=await mediaUrl(x,v.media);const el=document.querySelector(`.vo[data-vi="${vi}"] video`);if(el){if(u)el.src=u;else el.replaceWith(Object.assign(document.createElement('div'),{className:'mut',textContent:'Không còn tệp video — vẫn chép được lời.'}))}});
 }
 $('#pads').innerHTML=(L(x.keywords).length?`<div class="mut" style="margin-bottom:6px">Từ khóa: ${esc(L(x.keywords).join(' · '))}</div>`:'')+L(x.ads).map((d,i)=>`<div class="ad"><span class="tag">${esc(d.angle)}</span>${d.media?` <span class="tag warn">${esc(d.media)}</span>`:''}<label>Tiêu đề</label>${ed(`ads.${i}.headline`,d.headline)}<label>Nội dung</label><textarea data-p="ads.${i}.text" rows="18">${esc(d.text)}</textarea><div data-seo="${i}">${seoHtml(d,p)}</div><div class="acts" style="margin-top:6px"><button data-copyad="${i}">Chép bài này</button></div></div>`).join('');
 $('#pkpi').textContent=`Tắt nhóm quảng cáo nếu chi phí mỗi tin nhắn vượt ${vnd(x.kpi?.max_cost_per_message)}. Mục tiêu chi phí mỗi đơn: ${vnd(x.kpi?.target_cost_per_order)}. ${x.kpi?.notes||''}`;
 $('#ptips').innerHTML=L(x.tips).map(t=>`<li>${esc(t)}</li>`).join('');
}
function setPath(o,path,v){const k=path.split('.');let t=o;for(let i=0;i<k.length-1;i++)t=t[k[i]];const last=k[k.length-1];
 if(['locations','exclude'].includes(last))v=v.split(';').map(s=>s.trim()).filter(Boolean);
 else if(last==='interests')v=v.split(',').map(s=>s.trim()).filter(Boolean);
 else if(['age_min','age_max','budget_per_day','days'].includes(last))v=+v||0;
 t[last]=v;
 if(last==='budget_per_day'||last==='days'){const bd=o.budget||(o.budget={});bd.per_day=o.budget_per_day;bd.days=o.days;bd.total=o.budget_per_day*o.days;const n=L(bd.split).length||1;bd.split.forEach(s=>s.per_day=Math.round(o.budget_per_day/n/1000)*1000)}}
$('#plan').addEventListener('input',e=>{const p=e.target.dataset.p;if(!p||!S.plan||!p.startsWith('ads.'))return;setPath(S.plan,p,e.target.value);const i=+p.split('.')[1];const box=document.querySelector(`[data-seo="${i}"]`);if(box)box.innerHTML=seoHtml(S.plan.ads[i],P(S.plan.product))});
$('#plan').addEventListener('change',e=>{const p=e.target.dataset.p;if(!p||!S.plan)return;setPath(S.plan,p,e.target.value);if(/budget_per_day|days/.test(p))renderPlan()});
let playing=null;
function stopVO(){if(playing){playing.v.pause();playing.stop=true;playing.box.querySelectorAll('.vl').forEach(r=>r.classList.remove('on'));playing=null}try{speechSynthesis.cancel()}catch{}}
let viVoice=null;function pickVoice(){try{viVoice=speechSynthesis.getVoices().find(v=>/^vi/i.test(v.lang))||null}catch{}}
if('speechSynthesis' in window){pickVoice();speechSynthesis.onvoiceschanged=pickVoice}
function say(text,rate){const u=new SpeechSynthesisUtterance(text);u.lang='vi-VN';if(viVoice)u.voice=viVoice;u.rate=rate||1;speechSynthesis.speak(u)}
$('#plan').addEventListener('click',async e=>{
 if(!S.plan)return;const x=S.plan;
 if(e.target.id==='psave')return savePlan();
 if(e.target.id==='pcopy')return copy(planText(x),e.target);
 if(e.target.id==='cpphone'){const ph=[...new Set(S.convos.filter(c=>L(c.orders).length&&c.phone).map(c=>c.phone.replace(/\D/g,'').replace(/^0/,'84')))];return copy(ph.join('\n')||'(chưa có SĐT khách đã mua)',e.target)}
 if(e.target.dataset.copyad!=null){const d=x.ads[+e.target.dataset.copyad];return copy(d.headline+'\n\n'+d.text,e.target)}
 const b=e.target.closest('button[data-a]');const box=e.target.closest('.vo');if(!b||!box)return;
 const vo=L(x.voiceovers)[+box.dataset.vi];if(!vo)return;const a=b.dataset.a;
 if(a==='cptext')copy(voText(vo),b);
 if(a==='cpsrt')copy(srt(vo),b);
 if(a==='stop')stopVO();
 if(a==='play'){
  stopVO();const v=box.querySelector('video');if(!v){$('#pmsg').textContent='Không có video để chạy cùng.';return}
  if(!viVoice)$('#pmsg').textContent='Máy này chưa có giọng tiếng Việt, sẽ đọc bằng giọng mặc định. Trên iPhone: Cài đặt → Trợ năng → Nội dung được đọc → Giọng nói → Tiếng Việt.';
  const st={v,box,stop:false};playing=st;const lines=L(vo.lines);let i=0;const rate=x.rate||1;
  v.muted=true;v.currentTime=0;try{await v.play()}catch{}
  const tick=()=>{if(st.stop)return;if(v.ended){box.querySelectorAll('.vl').forEach(r=>r.classList.remove('on'));return}
   while(i<lines.length&&v.currentTime>=(+lines[i].start||0)){box.querySelectorAll('.vl').forEach((r,k)=>r.classList.toggle('on',k===i));say(lines[i].text,rate);i++}
   requestAnimationFrame(tick)};
  tick();
 }
});
async function savePlan(){
 const x=S.plan;if(!x)return;const btn=$('#psave');btn.disabled=true;btn.textContent='Đang lưu...';
 const media=[];
 for(const m of L(x.media)){
  const loc=S.media.find(s=>s.key===m.key);const o={name:m.name,type:m.type,dur:m.dur||0,path:m.path||''};
  if(!o.path&&loc){const ext=(loc.file.name.split('.').pop()||'bin').replace(/[^a-z0-9]/gi,'').slice(0,5);const path=`${uid()}.${ext}`;
   const{error}=await S.sb.storage.from('banhang').upload(path,loc.file,{contentType:loc.file.type});
   if(error)$('#pmsg').textContent=`Không lưu được ${m.name}: ${error.message}`;else o.path=path}
  o.key=m.key;media.push(o);
 }
 const clean={...x,media,id:x.id||uid(),status:x.status||'nhap',spend:x.spend||0,created:x.created||Date.now()};
 await put('campaigns',clean);
 if(x.id){S.plan=clean;renderPlan();$('#pmsg').textContent='Đã lưu thay đổi.'}
 else{S.plan=null;S.media=[];renderMedia();$('#plan').innerHTML='<div class="empty">Đã lưu. Xem ở “Chiến dịch đã lưu” bên dưới.</div>'}
}
const CS={nhap:'Bản nháp',chay:'Đang chạy',dung:'Đã dừng'};
function renderCamps(){
 const arr=[...S.campaigns].sort((a,b)=>(b.created||0)-(a.created||0));
 $('#clist2').innerHTML=arr.length?arr.map(c=>{const m=campConvos(c.id).length,o=campOrders(c.id),sp=+c.spend||0;const cpm=m?sp/m:0,cpo=o?sp/o:0;const over=c.kpi?.max_cost_per_message&&m&&cpm>c.kpi.max_cost_per_message;
  return `<div class="cc" data-id="${esc(c.id)}"><div class="t"><div><h3 style="margin:0">${esc(c.name)}</h3><div class="mut">${esc(P(c.product)?.name||'')} · ${vnd(c.budget_per_day)}/ngày · tuổi ${esc(c.audience?.age_min)}–${esc(c.audience?.age_max)} · ${esc(L(c.audience?.interests).slice(0,3).join(', '))}</div></div><select data-k="status" aria-label="Trạng thái" style="width:auto">${Object.entries(CS).map(([k,t])=>`<option value="${k}"${k===c.status?' selected':''}>${t}</option>`).join('')}</select></div>
  <div class="cst"><div><span class="mut">Đã tiêu (₫)</span><input data-k="spend" type="number" inputmode="numeric" value="${esc(sp)}" aria-label="Đã tiêu"></div><div><span class="mut">Khách nhắn</span><b>${m}</b></div><div><span class="mut">Đơn chốt</span><b>${o}</b></div><div><span class="mut">₫ / tin nhắn</span><b style="${over?'color:var(--redt)':''}">${m?vnd(cpm):'–'}</b></div><div><span class="mut">₫ / đơn</span><b>${o?vnd(cpo):'–'}</b></div></div>
  ${over?`<div class="hint" style="color:var(--redt)">Chi phí mỗi tin nhắn đã vượt ngưỡng ${vnd(c.kpi.max_cost_per_message)}: nên thu hẹp tệp hoặc đổi bài.</div>`:''}
  <div class="acts" style="margin-top:10px"><button data-a="view">Xem / sửa</button><button data-a="copy">Chép cho Ads Manager</button><button data-a="del">Xóa</button></div></div>`}).join(''):'<div class="empty">Chưa có chiến dịch nào.</div>';
}
$('#clist2').addEventListener('change',e=>{const card=e.target.closest('.cc');const c=card&&C(card.dataset.id);const k=e.target.dataset.k;if(c&&k)put('campaigns',{...c,[k]:k==='spend'?(+e.target.value||0):e.target.value})});
$('#clist2').addEventListener('click',async e=>{const b=e.target.closest('button');const card=e.target.closest('.cc');const c=card&&C(card.dataset.id);if(!b||!c)return;
 if(b.dataset.a==='view'){stopVO();S.plan=JSON.parse(JSON.stringify(c));renderPlan();$('#plan').scrollIntoView({block:'start'})}
 if(b.dataset.a==='copy')copy(planText(c),b);
 if(b.dataset.a==='del')dialog(`<h3>Xóa chiến dịch “${esc(c.name)}”?</h3>`,()=>{del('campaigns',c.id);L(c.media).filter(m=>m.path).forEach(m=>S.sb.storage.from('banhang').remove([m.path]))},'Xóa');
});

/* ---------- vẽ ---------- */
function render(){renderHead();renderInbox();renderStock();renderCampForm();renderCamps()}
route();boot();
}
