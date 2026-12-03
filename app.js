const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
let photos=[], generation=0, recentSignatures=new Set(), saved=[], projects=[], aiPlans=[], lastAIInstruction='';
const pages={home:"Overview",studio:"AI Design Studio",explore:"Explore designs",playground:"Design playground",projects:"My projects",saved:"Favourites",exports:"Export centre",settings:"Settings",help:"Help"};
function go(page){$$('.page').forEach(p=>p.classList.toggle('active',p.id==='page-'+page));$$('.nav').forEach(n=>n.classList.toggle('active',n.dataset.page===page));$('#crumb').innerHTML=(page==='home'?'Home': 'Workspace')+' <span>/</span> '+pages[page];$('#sidebar').classList.remove('open');window.scrollTo(0,0)}
$$('[data-page]').forEach(b=>b.addEventListener('click',()=>go(b.dataset.page)));
$('#menuBtn').onclick=()=>$('#sidebar').classList.toggle('open');
const input=$('#photoInput');
input.addEventListener('change',e=>{const files=[...e.target.files].filter(f=>f.type.startsWith('image/'));const room=20-photos.length;files.slice(0,room).forEach(f=>{const url=URL.createObjectURL(f);photos.push({url,name:f.name});});renderThumbs();input.value='';});
function renderThumbs(){$('#photoCount').textContent=`${photos.length} / 20 photos added`;$('#thumbs').innerHTML=photos.map(p=>`<img src="${p.url}" title="${p.name}">`).join('')}
$('#clearPhotos').onclick=()=>{photos.forEach(p=>URL.revokeObjectURL(p.url));photos=[];renderThumbs()};
const palettes=[['#eee2d6','#d7b7a6','#6b5448'],['#e8e4ef','#b9afcf','#514b65'],['#e7ece4','#b6c4b0','#485748'],['#f2e5e1','#d5aaa3','#694f4a'],['#e6e4dc','#a7a99d','#41443d'],['#efe4c9','#c5a36d','#63513b'],['#e3ebee','#a9c1c8','#465d65'],['#eee0d2','#c48c70','#674a3d']];
const names=['The Sunday Edit','Collected Moments','A Little Daydream','The Memory Page','Soft Focus','Postcards to Nowhere','Little Things Club','The Keepsake Issue'];
const deco=['✿','✳','♡','✧','☼','❀','✦','〰','❋','☾'];
function escapeHTML(value){return String(value).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]))}
function rand(n){return Math.floor(Math.random()*n)}
function choose(a){return a[rand(a.length)]}
function signature(){return Array.from({length:5},()=>rand(100)).join('-')}

async function imageForAI(photo){
  return new Promise((resolve)=>{
    const img=new Image();
    img.onload=()=>{
      const max=640, scale=Math.min(1,max/Math.max(img.width,img.height));
      const c=document.createElement('canvas');c.width=Math.max(1,Math.round(img.width*scale));c.height=Math.max(1,Math.round(img.height*scale));
      c.getContext('2d').drawImage(img,0,0,c.width,c.height);
      resolve(c.toDataURL('image/jpeg',0.58));
    };
    img.onerror=()=>resolve(null);img.src=photo.url;
  });
}
async function requestAI(mode='design', instruction=''){
  const imageData=mode==='design'? (await Promise.all(photos.map(imageForAI))).filter(Boolean):[];
  const payload={
    mode, images:imageData, title:$('#projectTitle').value||'', note:$('#projectNote').value||'',
    direction:$('#direction').value||'surprise', instruction,
    currentDesigns:mode==='edit'?aiPlans:[]
  };
  const response=await fetch('/.netlify/functions/creative',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
  const data=await response.json().catch(()=>({}));
  if(!response.ok) throw new Error(data.error||'The AI request failed. Check your AI Gateway key and try again.');
  if(!Array.isArray(data.designs)||!data.designs.length) throw new Error('The AI returned no design plans. Please try again.');
  return data.designs;
}
async function generate(){
  if(!photos.length){alert('Add at least one photo first.');return}
  const btn=$('#generateBtn'),more=$('#moreBtn'),old=btn.textContent;
  btn.disabled=true;more.disabled=true;btn.textContent='✧ AI is studying your photos…';
  $('#resultSub').textContent='Analysing your photographs and inventing eight different scrapbook directions…';
  try{
    aiPlans=await requestAI('design');
    generation++;
    const host=$('#designResults');host.innerHTML='';
    aiPlans.slice(0,8).forEach((plan,i)=>host.appendChild(makeCard(i,signature())));
    $('#resultSub').textContent=`AI generation ${generation} · ${aiPlans.length} original design directions · ${photos.length} photographs`;
    more.disabled=false;
    saveProjectSnapshot();
  }catch(err){
    console.error(err);alert(err.message);
    $('#resultSub').textContent='AI is not connected yet. Add your AI Gateway key in Netlify settings, then try again.';
  }finally{btn.disabled=false;btn.textContent=old;more.disabled=false}
}
function addScrapbookDecorations(board,plan,palette){
  const choices=Array.isArray(plan.decorations)?plan.decorations:[];
  const symbols={flower:'✿',doodle:'〰',stars:'✦',heart:'♡',sun:'☼',leaf:'❧',sparkle:'✧',ticket:'ADMIT ONE',stamp:'POST',label:'little note',tape:'',paper:'',ribbon:'♡'};
  choices.slice(0,9).forEach((kind,i)=>{
    const el=document.createElement('span');
    el.className='ai-deco ai-'+String(kind).toLowerCase().replace(/[^a-z]/g,'');
    el.textContent=symbols[kind]||'✧';
    const positions=[[5,18],[76,12],[8,72],[80,76],[44,10],[52,84],[20,88],[87,42],[5,45]];
    const pos=positions[i%positions.length];
    el.style.left=pos[0]+'%';el.style.top=pos[1]+'%';el.style.setProperty('--deco-ink',palette[2]||'#57483e');
    board.appendChild(el);
  });
  (plan.paperLayers||[]).slice(0,4).forEach((kind,i)=>{
    const el=document.createElement('span');el.className='ai-paper-layer layer-'+(i+1);
    el.textContent=kind==='grid'?'':kind==='ledger'?'':kind==='note'?'':kind==='ticket'?'✂':'';
    el.style.left=[3,69,18,75][i]+'%';el.style.top=[34,28,78,58][i]+'%';
    board.appendChild(el);
  });
  if(plan.tape){
    const tape=document.createElement('span');tape.className='ai-tape';tape.style.left='39%';tape.style.top='17%';tape.style.transform=`rotate(${plan.tapeAngle||-12}deg)`;board.appendChild(tape);
  }
}
function makeCard(index,sig){const card=document.createElement('article');card.className='design-card';const plan=aiPlans[index]||{};const name=plan.name||choose(names),palette=Array.isArray(plan.palette)&&plan.palette.length>=3?plan.palette:choose(palettes),layout=Number.isInteger(plan.layoutIndex)?Math.max(0,Math.min(7,plan.layoutIndex)):rand(8),picked=[...photos].sort(()=>Math.random()-.5);if(Array.isArray(plan.photoOrder)&&plan.photoOrder.length){picked.sort((a,b)=>{const ai=plan.photoOrder.indexOf(a.name),bi=plan.photoOrder.indexOf(b.name);return (ai<0?999:ai)-(bi<0?999:bi)});}const count=Math.min(picked.length,choose([picked.length,Math.max(1,Math.ceil(picked.length*.65)),Math.max(1,Math.ceil(picked.length*.4))]));const used=picked.slice(0,count);card.innerHTML=`<div class="design-card-head"><div><b>${escapeHTML(name)}</b><br><small>${escapeHTML(plan.concept||`AI direction ${generation}.${index+1}`)} · ${['Editorial','Layered','Freeform','Diary','Gallery','Film','Playful','Minimal'][layout]}</small></div><button class="save-btn" title="Save favourite">♡</button></div><div class="artboard"></div><div class="design-actions"><button class="refresh-one">↻ Remix</button><button class="export-one">↓ Export PNG</button><button class="save-one">♡ Save</button></div>`;const board=card.querySelector('.artboard');board.style.background=palette[0];const title=document.createElement('div');title.className='paper-title';title.textContent=plan.headline||$('#projectTitle').value||choose(['little moments','the days we keep','a story in pictures','collected memories']);const titlePositions=[['8%','7%'],['8%','82%'],['50%','7%'],['8%','48%']];const tp=choose(titlePositions);title.style.left=tp[0];title.style.top=tp[1];title.style.color=palette[2];board.appendChild(title);
used.forEach((p,i)=>{const im=document.createElement('img');im.src=p.url;im.className='art-photo';const n=used.length;let x,y,w,h,rot=0;if(layout===0){w= n===1?78:choose([38,43,48]);h=choose([23,28,32]);x=8+(i%2)*47;y=22+Math.floor(i/2)*31;rot=choose([-2,0,2])}else if(layout===1){w=choose([43,50,58]);h=choose([26,34,40]);x=choose([5,12,35,42,48]);y=choose([18,28,44,56]);rot=choose([-8,-4,5,8])}else if(layout===2){w= n===1?85:choose([26,30,34]);h=choose([20,24,30]);x=choose([5,36,60]);y=choose([18,43,65]);rot=choose([-3,0,4])}else if(layout===3){w=choose([65,72,78]);h=choose([18,22,26]);x=choose([8,15]);y=15+i* (n>3?18:25)}else if(layout===4){w=choose([32,38,44]);h=choose([22,28,32]);x=8+(i%2)*45;y=20+Math.floor(i/2)*35}else if(layout===5){w=choose([25,29,33]);h=choose([29,34,39]);x=7+i*(n>4?17:23);y=choose([28,35,43]);rot=choose([-5,3,7])}else if(layout===6){w=choose([42,48,54]);h=choose([23,30,36]);x=choose([5,25,48]);y=choose([18,38,58]);rot=choose([-9,6,3])}else{w= n===1?84:choose([38,43]);h=choose([25,31]);x=8+(i%2)*46;y=23+Math.floor(i/2)*33}im.style.cssText=`left:${x}%;top:${y}%;width:${w}%;height:${h}%;transform:rotate(${rot}deg);z-index:${i+1};border-color:${layout===3?'#fffdf7':'#fff'};`;board.appendChild(im)});
addScrapbookDecorations(board,plan,palette);if(Math.random()>.2){const d=document.createElement('span');d.className='art-deco';d.textContent=choose(deco);d.style.cssText=`left:${choose([8,78,85])}%;top:${choose([8,75,85])}%;color:${palette[2]}`;board.appendChild(d)}
if(Math.random()>.45){const note=document.createElement('div');note.className='paper-note';note.textContent=plan.caption||$('#projectNote').value||choose(['remember this day','the little things','wish we could stay','a moment to keep']);note.style.cssText=`left:8%;bottom:5%;`;board.appendChild(note)}
card.querySelector('.save-btn').onclick=()=>{saved.push(card.outerHTML);card.querySelector('.save-btn').textContent='♥';};card.querySelector('.save-one').onclick=()=>{saved.push(card.outerHTML);card.querySelector('.save-btn').textContent='♥';alert('Saved to favourites for this session.')};card.querySelector('.refresh-one').onclick=()=>{const replacement=makeCard(rand(8),signature());card.replaceWith(replacement)};card.querySelector('.export-one').onclick=()=>exportCard(board);return card}
function exportCard(board){const w=1240,h=1754,c=document.createElement('canvas');c.width=w;c.height=h;const ctx=c.getContext('2d');const bg=getComputedStyle(board).backgroundColor;ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);const imgs=[...board.querySelectorAll('img')];let pending=imgs.length;function draw(){imgs.forEach(im=>{const r=im.getBoundingClientRect(),b=board.getBoundingClientRect(),x=(r.left-b.left)/b.width*w,y=(r.top-b.top)/b.height*h,iw=r.width/b.width*w,ih=r.height/b.height*h;ctx.save();ctx.translate(x+iw/2,y+ih/2);const m=im.style.transform.match(/rotate\\((-?[\\d.]+)deg\\)/);if(m)ctx.rotate(parseFloat(m[1])*Math.PI/180);ctx.fillStyle='#fff';ctx.fillRect(-iw/2-7,-ih/2-7,iw+14,ih+14);try{ctx.drawImage(im,-iw/2,-ih/2,iw,ih)}catch(e){}ctx.restore()});const a=document.createElement('a');a.download='little-keepsake.png';a.href=c.toDataURL('image/png');a.click()}if(!pending)draw();else{imgs.forEach(im=>{if(im.complete){pending--;if(!pending)draw()}else{im.onload=()=>{pending--;if(!pending)draw()};im.onerror=()=>{pending--;if(!pending)draw()}}})}}
function saveProjectSnapshot(){const title=$('#projectTitle').value||`Untitled keepsake ${generation}`;projects.unshift({title,when:new Date().toLocaleDateString(),count:photos.length});renderProjects()}
function renderProjects(){const html=projects.map(p=>`<div class="panel"><b>${p.title}</b><p style="font-size:10px;color:#999">${p.count} photos · ${p.when}</p><button class="text-link" data-page="studio">Open studio →</button></div>`).join('');$('#projectGrid').innerHTML=html||'<div class="empty-state"><span>▤</span><b>No projects yet</b><small>Your saved designs will live here.</small></div>';$('#recentProjects').innerHTML=projects.length?`<b>${projects[0].title}</b><small>${projects[0].count} photos · ${projects[0].when}</small>`:'<span>♡</span><b>Your next favourite project starts here.</b><small>Created designs will appear here.</small>'}
$('#generateBtn').onclick=generate;$('#moreBtn').onclick=generate;
const exploreNames=['Dreamy days','The Sunday Edit','Vintage diary','Film memories','Soft focus','Travel notes','Little moments','Colour study','Memory lane'];const exploreColors=['#eadde6','#e9e0d3','#dce5dc','#e7e4d9','#e9d6cc','#dce5e8','#f0e8d2','#e4dff0','#e8ded7'];$('#exploreGrid').innerHTML=exploreNames.map((n,i)=>`<div class="explore-tile" style="background:${exploreColors[i]}"><small>COLLECTION 0${i+1}</small><b>${n}</b><small>Explore a creative direction ↗</small></div>`).join('');
$$('.filter').forEach(f=>f.onclick=()=>{$$('.filter').forEach(x=>x.classList.remove('active'));f.classList.add('active')});

// AI editing chat: asks the model to revise the current design directions.
const aiEditBar=document.createElement('div');
aiEditBar.className='ai-edit-bar';
aiEditBar.innerHTML='<div><b>✧ Ask the AI to change your designs</b><small>Try “make it look like a messy vintage journal with pressed flowers”.</small></div><div class="ai-edit-row"><input id="aiEditInput" placeholder="Describe what you want to change…"><button id="aiEditBtn" class="primary">Apply</button></div>';
const resultsArea=document.querySelector('.results-area');if(resultsArea)resultsArea.appendChild(aiEditBar);
document.addEventListener('click',async e=>{
  if(e.target&&e.target.id==='aiEditBtn'){
    const field=document.querySelector('#aiEditInput');const instruction=field.value.trim();
    if(!instruction||!aiPlans.length)return;
    const b=e.target;b.disabled=true;b.textContent='Thinking…';
    try{
      aiPlans=await requestAI('edit',instruction);
      const host=$('#designResults');host.innerHTML='';aiPlans.slice(0,8).forEach((plan,i)=>host.appendChild(makeCard(i,signature())));
      $('#resultSub').textContent='AI updated your scrapbook directions: '+instruction;
      field.value='';
    }catch(err){alert(err.message)}finally{b.disabled=false;b.textContent='Apply'}
  }
});