const screens = document.querySelectorAll('main > section');
const navButtons = document.querySelectorAll('nav [data-screen]');

document.querySelectorAll('[data-screen]').forEach((button) => {
  button.addEventListener('click', (event) => {
    if (button.tagName === 'A') event.preventDefault();
    const target = button.dataset.screen;
    screens.forEach((screen) => { screen.hidden = screen.id !== target; });
    if (target === 'game') requestAnimationFrame(() => { topicDie.render(); actionDie.render(); });
    navButtons.forEach((navButton) => {
      if (navButton.dataset.screen === target) navButton.setAttribute('aria-current', 'page');
      else navButton.removeAttribute('aria-current');
    });
  });
});

// Each die uses the same HTML list as the rules screen.
function faceText(face) {
  const title = face.querySelector('strong');
  return title ? `${title.textContent}: ${face.querySelector('p').textContent}` : face.textContent.trim();
}

// Canvas rendering keeps the dice visible when WebGL is unavailable.
function createCanvasDie(container, sides, color) {
  const canvas = document.createElement('canvas');
  canvas.width = 600; canvas.height = 330;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    const text = document.createElement('span'); text.className = 'die-fallback'; text.textContent = `D${sides}`;
    container.replaceChildren(text);
    return { roll(i, done) { text.textContent = String(i + 1); done(); }, reset() { text.textContent = `D${sides}`; }, render() {} };
  }
  container.replaceChildren(canvas);
  const phi = (1 + Math.sqrt(5)) / 2;
  const vertices = sides === 8 ? [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]] : [
    [-1,phi,0],[1,phi,0],[-1,-phi,0],[1,-phi,0], [0,-1,phi],[0,1,phi],[0,-1,-phi],[0,1,-phi], [phi,0,-1],[phi,0,1],[-phi,0,-1],[-phi,0,1]
  ];
  const sub = (a,b) => a.map((x,i) => x-b[i]);
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const dot = (a,b) => a.reduce((v,x,i) => v+x*b[i],0);
  const norm = a => { const n=Math.hypot(...a); return a.map(x=>x/n); };
  const faces = [];
  for (let a=0;a<vertices.length;a++) for (let b=a+1;b<vertices.length;b++) for (let c=b+1;c<vertices.length;c++) {
    let normal = cross(sub(vertices[b],vertices[a]),sub(vertices[c],vertices[a]));
    if (Math.hypot(...normal)<1e-6) continue;
    const distances=vertices.map(v=>dot(normal,sub(v,vertices[a])));
    if (distances.some(x=>x>1e-6) && distances.some(x=>x< -1e-6)) continue;
    const center=vertices[a].map((x,i)=>(x+vertices[b][i]+vertices[c][i])/3);
    if (dot(normal,center)<0) normal=normal.map(x=>-x);
    faces.push({points:[vertices[a],vertices[b],vertices[c]],normal:norm(normal),number:faces.length+1});
  }
  const baseColor = '#'+color.toString(16).padStart(6,'0');
  function draw(index, spin=0) {
    const normal=faces[index].normal;
    const helper=Math.abs(normal[1])<.9 ? [0,1,0] : [1,0,0];
    const right=norm(cross(helper,normal)), up=cross(normal,right);
    const rotate=v=>{ const x=dot(v,right),y=dot(v,up),z=dot(v,normal); const ca=Math.cos(spin),sa=Math.sin(spin),cb=Math.cos(spin*.73),sb=Math.sin(spin*.73); return [x*ca-z*sa,y*cb-(x*sa+z*ca)*sb,y*sb+(x*sa+z*ca)*cb]; };
    const rendered=faces.map(f=>({ ...f, points:f.points.map(rotate), facing:rotate(f.normal)[2] })).filter(f=>f.facing>0).sort((a,b)=>a.facing-b.facing);
    ctx.clearRect(0,0,canvas.width,canvas.height);
    rendered.forEach(face=>{
      const scale = sides === 20 ? 72 : 110;
      const pts=face.points.map(v=>[300+v[0]*scale,165-v[1]*scale]);
      ctx.beginPath();ctx.moveTo(...pts[0]);pts.slice(1).forEach(p=>ctx.lineTo(...p));ctx.closePath();
      ctx.fillStyle=baseColor;ctx.fill();ctx.fillStyle=`rgba(0,0,0,${Math.max(0,(1-face.facing)*.33)})`;ctx.fill();ctx.strokeStyle='#fff9eb';ctx.lineWidth=3;ctx.stroke();
      const x=pts.reduce((n,p)=>n+p[0],0)/3,y=pts.reduce((n,p)=>n+p[1],0)/3;
      ctx.fillStyle='#fff';ctx.textAlign='center';ctx.textBaseline='middle';ctx.font=`bold ${sides===20?27:42}px sans-serif`;ctx.fillText(face.number,x,y);
    });
  }
  let currentIndex = 0;
  draw(currentIndex);
  return { render() { draw(currentIndex); }, roll(index,done) {
    currentIndex = index;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { draw(index);done();return; }
    const start=performance.now();
    function frame(now) { const t=Math.min((now-start)/2000,1); draw(index,Math.PI*6*Math.pow(1-t,3)); if(t<1) requestAnimationFrame(frame); else done(); }
    requestAnimationFrame(frame);
  }, reset() { currentIndex = 0; draw(currentIndex); } };
}

function createDie(container, sides, color) {
  const fallback = document.createElement('span');
  fallback.className = 'die-fallback';
  fallback.textContent = `D${sides}`;
  try {
    if (!window.THREE) throw new Error('3D library unavailable');
    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(400, 220, false);
    container.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(35, 400 / 220, 0.1, 100);
    camera.position.set(0, 0, 7);
    scene.add(new THREE.HemisphereLight(0xffffff, 0x382d3b, 1.2));
    const light = new THREE.DirectionalLight(0xffffff, 1.4);
    light.position.set(3, 5, 6);
    scene.add(light);
    const die = new THREE.Group();
    scene.add(die);
    const geometry = sides === 20 ? new THREE.IcosahedronGeometry(1.25, 0) : new THREE.OctahedronGeometry(1.25, 0);
    const positions = geometry.getAttribute('position');
    const orientations = [];
    const material = new THREE.MeshStandardMaterial({ color, roughness: 0.35, metalness: 0.25, flatShading: true });
    const mesh = new THREE.Mesh(geometry, material);
    die.add(mesh);
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geometry), new THREE.LineBasicMaterial({color: 0xfff9eb}));
    die.add(edges);
    for (let i = 0; i < sides; i++) {
      const a = new THREE.Vector3().fromBufferAttribute(positions, i * 3);
      const b = new THREE.Vector3().fromBufferAttribute(positions, i * 3 + 1);
      const c = new THREE.Vector3().fromBufferAttribute(positions, i * 3 + 2);
      const center = a.clone().add(b).add(c).divideScalar(3);
      const normal = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
      if (normal.dot(center) < 0) normal.negate();
      // Align the number with a triangle edge and keep its plane on the face.
      const up = a.clone().sub(center).normalize();
      const right = new THREE.Vector3().crossVectors(up, normal).normalize();
      const faceRotation = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, up, normal));
      orientations.push(faceRotation);
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 128;
      const ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, 128, 128);
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = 'bold 76px sans-serif';
      ctx.fillText(String(i + 1), 64, 66);
      const texture = new THREE.CanvasTexture(canvas);
      const label = new THREE.Mesh(new THREE.PlaneGeometry(sides === 20 ? 0.34 : 0.52, sides === 20 ? 0.34 : 0.52), new THREE.MeshBasicMaterial({map: texture, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1}));
      label.position.copy(center).addScaledVector(normal, 0.003);
      label.quaternion.copy(faceRotation);
      die.add(label);
    }
    function orient(index) { return orientations[index].clone().invert(); }
    die.quaternion.copy(orient(0));
    renderer.render(scene, camera);
    return {
      roll(index, done) {
        const start = die.quaternion.clone();
        const end = orient(index);
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
          die.quaternion.copy(end); renderer.render(scene, camera); done(); return;
        }
        const begin = performance.now();
        function frame(now) {
          const t = Math.min((now - begin) / 2000, 1);
          const eased = 1 - Math.pow(1 - t, 3);
          die.quaternion.slerpQuaternions(start, end, eased);
          const spin = new THREE.Quaternion().setFromEuler(new THREE.Euler(4 * Math.PI * (1 - eased), 6 * Math.PI * (1 - eased), 0));
          die.quaternion.premultiply(spin);
          renderer.render(scene, camera);
          if (t < 1) requestAnimationFrame(frame); else done();
        }
        requestAnimationFrame(frame);
      },
      reset() { die.quaternion.copy(orient(0)); renderer.render(scene, camera); },
      render() { renderer.render(scene, camera); }
    };
  } catch (error) {
    return createCanvasDie(container, sides, color);
  }
}

const topicButton = document.querySelector('#roll-topic');
const actionButton = document.querySelector('#roll-action');
const resetButton = document.querySelector('#reset-dice');
const topicResult = document.querySelector('#topic-result');
const actionResult = document.querySelector('#action-result');
const topicDie = createDie(document.querySelector('#topic-die'), 20, 0x008a70);
const actionDie = createDie(document.querySelector('#action-die'), 8, 0xcb3564);
let topicRolled = false;
let actionRolled = false;

function updateControls(rolling = false) {
  topicButton.disabled = rolling;
  actionButton.disabled = rolling || !topicRolled;
  resetButton.disabled = rolling;
  topicButton.textContent = `${topicRolled ? 'Перекинуть' : 'Бросить'} тему · D20`;
  actionButton.textContent = `${actionRolled ? 'Перекинуть' : 'Бросить'} задание · D8`;
}

function roll(listId, die, result, done) {
  const faces = document.querySelectorAll(`#${listId} li`);
  const index = Math.floor(Math.random() * faces.length);
  result.textContent = 'Бросаем…';
  die.roll(index, () => { result.textContent = faceText(faces[index]); done(); });
}

topicButton.addEventListener('click', () => {
  updateControls(true);
  roll('topics', topicDie, topicResult, () => { topicRolled = true; updateControls(); });
});

actionButton.addEventListener('click', () => {
  updateControls(true);
  roll('actions', actionDie, actionResult, () => { actionRolled = true; updateControls(); });
});

resetButton.addEventListener('click', () => {
  topicRolled = false; actionRolled = false;
  topicResult.textContent = 'Ждёт броска'; actionResult.textContent = 'Ждёт броска';
  topicDie.reset(); actionDie.reset();
  updateControls();
});
