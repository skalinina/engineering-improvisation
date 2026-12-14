const screens = document.querySelectorAll('main > section');
const navButtons = document.querySelectorAll('nav [data-screen]');
let dice = [];
document.querySelectorAll('[data-screen]').forEach((button) => {
  button.addEventListener('click', (event) => {
    if (button.tagName === 'A') event.preventDefault();
    const target = button.dataset.screen;
    screens.forEach((screen) => { screen.hidden = screen.id !== target; });
    navButtons.forEach((navButton) => {
      if (navButton.dataset.screen === target) navButton.setAttribute('aria-current', 'page');
      else navButton.removeAttribute('aria-current');
    });
    if (target === 'game') { initializeDice(); requestAnimationFrame(() => dice.forEach(die => die.refresh())); }
  });
});

// The rules lists are the single source for the random results.
function showFace(result, face) {
  const title = face.querySelector('strong');
  if (!title) { result.textContent = face.textContent.trim(); return; }
  const heading = document.createElement('strong');
  const description = document.createElement('span');
  heading.className = 'result-title';
  description.className = 'result-description';
  heading.textContent = title.textContent;
  description.textContent = face.querySelector('p').textContent;
  result.replaceChildren(heading, description);
}
const topicButton = document.querySelector('#roll-topic');
const actionButton = document.querySelector('#roll-action');
const resetButton = document.querySelector('#reset-dice');
const topicResult = document.querySelector('#topic-result');
const actionResult = document.querySelector('#action-result');
let topicRolled = false, actionRolled = false, rolling = false, ready = 0;
function updateControls() {
  topicButton.disabled = rolling || ready < 2;
  actionButton.disabled = rolling || ready < 2 || !topicRolled;
  topicButton.textContent = topicRolled ? tr("Перекинуть тему","Reroll topic") : tr("Бросить тему","Roll topic");
  actionButton.textContent = actionRolled ? tr("Перекинуть задание","Reroll task") : tr("Бросить задание","Roll task");
  byId("example").disabled = rolling || !topicRolled || !actionRolled;
  resetButton.disabled = rolling || ready < 2;
}

// Compute real triangular faces; face index always matches the result list.
function polyhedron(sides) {
  const phi = (1 + Math.sqrt(5)) / 2;
  const v = sides === 8 ? [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]] : [
    [-1,phi,0],[1,phi,0],[-1,-phi,0],[1,-phi,0],[0,-1,phi],[0,1,phi],[0,-1,-phi],[0,1,-phi],[phi,0,-1],[phi,0,1],[-phi,0,-1],[-phi,0,1]
  ];
  const sub = (a,b) => a.map((x,i) => x-b[i]);
  const dot = (a,b) => a.reduce((n,x,i) => n+x*b[i],0);
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const norm = a => { const length=Math.hypot(...a); return a.map(x=>x/length); };
  const faces=[];
  for(let a=0;a<v.length;a++) for(let b=a+1;b<v.length;b++) for(let c=b+1;c<v.length;c++) {
    let normal=cross(sub(v[b],v[a]),sub(v[c],v[a]));
    if(Math.hypot(...normal)<1e-6) continue;
    const d=v.map(p=>dot(normal,sub(p,v[a])));
    if(d.some(x=>x>1e-6)&&d.some(x=>x< -1e-6)) continue;
    const center=v[a].map((x,i)=>(x+v[b][i]+v[c][i])/3);
    if(dot(normal,center)<0) normal=normal.map(x=>-x);
    normal=norm(normal);
    const up=norm(sub(v[a],center)), right=norm(cross(up,normal));
    faces.push({points:[v[a],v[b],v[c]],normal,up,right,number:faces.length+1});
  }
  return {faces,dot,cross,norm};
}

function makeDie(parent, sides, colors, onReady) {
  const model=polyhedron(sides), reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
  let scene, gfx, labels, bob, idleTween, rollTween, face=0, angle=0;
  const motion={y:0}, rollState={value:0};
  const fallback=document.createElement('span'); fallback.className='die-fallback'; fallback.textContent=`D${sides}`;
  function draw() {
    if (!gfx) return;
    const selected=model.faces[face], n=selected.normal;
    const right=selected.right, up=selected.up;
    const rotate=v=>{ const x=model.dot(v,right),y=model.dot(v,up),z=model.dot(v,n), ca=Math.cos(angle),sa=Math.sin(angle),cb=Math.cos(angle*.73),sb=Math.sin(angle*.73); return [x*ca-z*sa,y*cb-(x*sa+z*ca)*sb,y*sb+(x*sa+z*ca)*cb]; };
    const visible=model.faces.map(f=>({...f,points:f.points.map(rotate),facing:rotate(f.normal)[2]})).filter(f=>f.facing>.01).sort((a,b)=>a.facing-b.facing);
    gfx.clear(); labels.forEach(label=>label.setVisible(false));
    const scale=sides===20?75:130, cx=260,cy=195+motion.y;
    visible.forEach((f,i)=>{
      const points=f.points.map(v=>({x:Math.round(cx+v[0]*scale),y:Math.round(cy-v[1]*scale)}));
      gfx.fillStyle(f.facing>.8?colors.front:f.facing>.45?colors.mid:colors.side,1);
      gfx.lineStyle(5,0x102c47,1); gfx.lineJoin('bevel'); gfx.fillPoints(points,true); gfx.strokePoints(points,true);
      const x=points.reduce((a,p)=>a+p.x,0)/3,y=points.reduce((a,p)=>a+p.y,0)/3;
      const r=rotate(f.right), projected=Math.hypot(r[0],r[1]);
      const squish=Math.min(1,Math.max(.18,f.facing/Math.max(.1,projected)));
      labels[i].setText(String(f.number)).setPosition(x,y).setRotation(Math.atan2(-r[1],r[0])).setScale(Math.max(.35,projected),squish).setColor(f.number===face+1 && angle===0?'#ffe451':'#ffffff').setVisible(true);
    });
  }
  function startIdle() {
    if (!scene || reduced.matches) return;
    motion.y=0;
    idleTween=scene.tweens.add({targets:motion,y:-6,duration:900,ease:'Sine.easeInOut',yoyo:true,repeat:-1,onUpdate:draw});
  }
  try {
    if (!window.Phaser) throw new Error('Phaser unavailable');
    const game=new Phaser.Game({type:Phaser.CANVAS, transparent:true, pixelArt:true, parent, width:520,height:390,
      scale:{mode:Phaser.Scale.FIT,autoCenter:Phaser.Scale.NO_CENTER,width:520,height:390},
      audio:{noAudio:true},banner:false,
      scene:{create(){ scene=this; gfx=this.add.graphics(); labels=Array.from({length:sides},()=>this.add.text(0,0,'',{fontFamily:'monospace',fontSize:sides===20?'32px':'34px',fontStyle:'bold',color:'#ffffff',stroke:'#102c47',strokeThickness:3}).setOrigin(.5)); draw(); startIdle(); onReady(); }}
    });
    return {
      refresh(){ if(game.scale) game.scale.refresh(); draw(); },
      reset(){ if(rollTween)rollTween.stop(); if(idleTween)idleTween.stop(); face=0;angle=0;motion.y=0;draw();startIdle(); },
      roll(index,done){
        if(idleTween)idleTween.stop(); face=index; motion.y=0;
        if(reduced.matches){angle=0;draw();done();return;}
        rollState.value=0;
        rollTween=scene.tweens.add({targets:rollState,value:1,duration:1700,ease:'Linear',onUpdate(){
          const t=rollState.value; angle=6*Math.PI*Math.pow(1-t,2); motion.y=-42*Math.abs(Math.sin(t*Math.PI*3))*Math.pow(1-t,1.3);draw();
        },onComplete(){angle=0;motion.y=0;draw();startIdle();done();}});
      }
    };
  } catch(error) {
    parent.replaceChildren(fallback); onReady();
    return {refresh(){},reset(){fallback.textContent=`D${sides}`;},roll(index,done){fallback.textContent=String(index+1);done();}};
  }
}
function onDieReady(){ ready++; updateControls(); }
let topicDie, actionDie;
function initializeDice() {
  if (dice.length) return;
  topicDie=makeDie(document.querySelector('#topic-die'),20,{front:0x00a89d,mid:0x007e86,side:0x075065},onDieReady);
  actionDie=makeDie(document.querySelector('#action-die'),8,{front:0xf35c4f,mid:0xc83842,side:0x772d43},onDieReady);
  dice=[topicDie,actionDie];
}
const byId = id => document.getElementById(id);
let lang = 0;
try { lang = Number(localStorage.getItem('ei-lang') === 'en'); } catch {}
const tr = (ru,en) => lang ? en : ru;
const selected = {topics:null, actions:null};
let pendingList = null;
const modal = byId('sample');
let pool = [], current = null;
const labels = [
  ['nav [data-screen=rules]', 'Rules'], ['nav [data-screen=game]', 'Play'], ['nav [data-screen=about]', 'About me'],
  ['.home-topic','Familiar topics'], ['h1 span:last-child','Unexpected answers'],
  ['.home-intro','Engineering concepts, a little imagination and answers worth hearing.'],
  ['.home-actions [data-screen=rules]','How to play'], ['#rules-title','How to play'],
  ['.actions-heading b','Tasks'], ['.topics-heading b','Topics'], ['#game-title','Roll the dice'],
  ['.topic-card h3','Topic'], ['.action-card h3','Task'], ['#example','Show example'],
  ['#next','Another example'], ['#close','Close'], ['#start','Start'], ['#restart','Reset'],
  ['#reset-dice','Reset dice'], ['#about-title','Sofya Kalinina'],
  ['.about-bio p:nth-child(1)','Lead Systems Analyst'], ['.about-bio p:nth-child(2)','Tech Analyst Club co-organizer'],
  ['.about-bio p:nth-child(3)','Speaker and podcast guest'], ['.about-bio p:nth-child(4)','Women in Tech mentor and volunteer'],
  ['.about-bio p:nth-child(5)','Volunteer for an international organization and conferences']
].map(([selector,en]) => {
  const node=document.querySelector(selector);
  return [node,node.textContent,en];
});
const steps = [
  ['Бросаем D20 и узнаём тему', 'Roll the D20 to get a topic.'],
  ['Бросаем D8 и узнаём задание', 'Roll the D8 to get a task.'],
  ['Команды получают 60 секунд на обсуждение', 'Teams have 60 seconds to discuss their answers.'],
  ['Представители команд озвучивают ответы', 'One person from each team shares the answer.']
];
function renderResult(list,result) {
  if (pendingList === list) result.textContent = tr('Бросаем…','Rolling…');
  else if (selected[list] === null) result.textContent = tr('Ждёт броска','Ready to roll');
  else showFace(result,byId(list).children[selected[list]]);
}
function translate() {
  document.documentElement.lang = tr('ru','en');
  document.title=tr('Инженерная импровизация','Engineering Improvisation');
  const brand=document.querySelector('.site-title');
  brand.firstChild.textContent=tr('Инженерная','Engineering');
  brand.childNodes[2].textContent=tr('импровизация','Improvisation');
  brand.ariaLabel=document.title + tr(' — на главную',' — home');
  document.querySelector('nav').ariaLabel=tr('Навигация','Navigation');
  byId('language').textContent=tr('EN','RU');
  byId('language').ariaLabel=tr('Switch to English','Переключить на русский');
  labels.forEach(([node,ru,en])=>node.textContent=tr(ru,en));
  document.querySelectorAll('main [data-screen=game]').forEach(b=>b.textContent=tr('Начать игру','Start game'));
  document.querySelectorAll('.qr-frame img').forEach(img=>img.alt=tr('QR-код для ','QR code for ')+img.closest('a').lastElementChild.textContent);
  byId('intro').textContent=tr('Говорят, если ты хорошо разбираешься в теме, то можешь объяснить её кому угодно. А сможешь ли ты на эту тему импровизировать?', 'They say if you really know a subject, you can explain it to anyone. But can you improvise on it?');
  for (const [id,items] of Object.entries({steps,topics,actions})) {
    byId(id).replaceChildren(...items.map(pair=>{
      const li=document.createElement('li');
      if(id==='actions') {
        const [title,desc]=pair[lang];
        const strong=document.createElement('strong'), p=document.createElement('p');
        strong.textContent=title; p.textContent=desc; li.append(strong,p);
      } else li.textContent=pair[lang];
      return li;
    }));
  }
  renderResult('topics',topicResult);
  renderResult('actions',actionResult);
  updateControls();
  if(modal.open) renderSample();
}
byId('language').onclick=()=>{
  lang=1-lang;
  translate();
  try { localStorage.setItem('ei-lang',document.documentElement.lang); } catch {}
};
function clearSamples() {
  modal.close(); pool=[]; current=null;
}
function roll(list,die,result) {
  clearSamples();
  const index=Math.floor(Math.random()*byId(list).children.length);
  pendingList=list; rolling=true;
  updateControls();
  result.classList.remove('result-active');
  renderResult(list,result);
  die.roll(index,()=>{
    selected[list]=index;
    pendingList=null; rolling=false;
    topicRolled=selected.topics!==null;
    actionRolled=selected.actions!==null;
    renderResult(list,result);
    result.classList.add('result-active');
    updateControls();
  });
}
topicButton.onclick=()=>roll('topics',topicDie,topicResult);
actionButton.onclick=()=>roll('actions',actionDie,actionResult);
resetButton.onclick=()=>{
  clearSamples();
  selected.topics=selected.actions=null;
  topicRolled=actionRolled=false;
  for(const node of [topicResult,actionResult]) node.classList.remove('result-active');
  topicDie.reset(); actionDie.reset();
  renderResult('topics',topicResult); renderResult('actions',actionResult);
  updateControls();
};
function renderSample() {
  byId('sample-title').textContent=topics[selected.topics][lang]+' · '+actions[selected.actions][lang][0];
  byId('answer').textContent=examples[selected.topics][selected.actions][current][lang];
}
function nextSample() {
  if(!pool.length) pool=[0,1,2,3,4];
  const choices=pool.filter(i=>i!==current);
  current=choices[Math.floor(Math.random()*choices.length)];
  pool.splice(pool.indexOf(current),1);
  renderSample();
}
byId('example').onclick=()=>{nextSample(); modal.showModal();};
byId('next').onclick=nextSample;
byId('close').onclick=()=>modal.close();

let ticker;
function displayTime(seconds) {
  byId('clock').textContent=seconds===60?'01:00':'00:'+String(seconds).padStart(2,'0');
  byId('meter').style.width=seconds/60*100+'%';
  byId('clock').parentElement.classList.toggle('urgent',seconds<=10);
}
function stopTimer(seconds) {
  clearInterval(ticker);
  byId('start').disabled=false;
  displayTime(seconds);
}
byId('start').onclick=()=>{
  const end=Date.now()+60000;
  byId('start').disabled=true;
  displayTime(60);
  ticker=setInterval(()=>{
    const left=Math.ceil((end-Date.now())/1000);
    if(left<=0) stopTimer(0);
    else displayTime(left);
  },150);
};
byId('restart').onclick=()=>stopTimer(60);
translate();
