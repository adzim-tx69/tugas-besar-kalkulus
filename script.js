// Evaluator fungsi aman (mendukung sin, cos, tan, exp, log, sqrt, abs, min, max, pow, ^)
function compileExpr(expr){
  let e = String(expr || '').trim().replace(/\^/g, '**'); // pangkat
  const allowed = ['sin','cos','tan','exp','log','sqrt','abs','min','max','pow'];
  allowed.forEach(fn=>{
    e = e.replace(new RegExp('(?<![\\w.])'+fn+'\\s*\\$','g'), 'Math.'+fn+'(');
  });
  e = e.replace(/(?<![\\w.])pi(?![\\w])/gi, 'Math.PI');
  e = e.replace(/(?<![\\w.])e(?![\\w])/g, 'Math.E');

  try{
    // eslint-disable-next-line no-new-func
    const f = new Function('x', 'with (Math) { return '+e+' }');
    void f(0);
    return f;
  }catch(err){
    throw new Error('Ekspresi tidak valid: '+err.message);
  }
}

// Turunan numerik: selisih tengah
function derivativeAt(f, x, h=1e-4){
  const y1 = f(x + h);
  const y0 = f(x - h);
  return (y1 - y0) / (2*h);
}

// Limit kiri/kanan dengan penurunan epsilon
function limitOneSided(f, a, side='left', eps=0.1){
  let e = Math.abs(eps);
  let last = null;
  for(let i=0;i<20;i++){
    const x = side==='left' ? a - e : a + e;
    const y = f(x);
    if(!isFinite(y)) { e /= 2; continue; }
    if(last!==null && Math.abs(y-last) < 1e-6) return y;
    last = y;
    e /= 2;
  }
  return last;
}

// Integral tentu (Simpson rule)
function simpson(f, a, b, n){
  n = Math.max(2, n|0);
  if(n%2===1) n += 1; // harus genap
  const h = (b - a)/n;
  let s = f(a) + f(b);
  let s1 = 0, s2 = 0;
  for(let i=1;i<n;i++){
    const x = a + i*h;
    if(i%2===0) s2 += f(x); else s1 += f(x);
  }
  return (h/3) * (s + 4*s1 + 2*s2);
}

// Canvas setup
const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');

function sizeCanvas(){
  const rect = canvas.getBoundingClientRect();
  canvas.width = rect.width * window.devicePixelRatio;
  canvas.height = rect.height * window.devicePixelRatio;
  ctx.setTransform(window.devicePixelRatio,0,0,window.devicePixelRatio,0,0);
}
sizeCanvas();
window.addEventListener('resize', sizeCanvas);

function niceStep(range){
  const raw = range/5;
  const pow10 = Math.pow(10, Math.floor(Math.log10(raw)));
  const n = raw / pow10;
  let step;
  if(n<1.5) step = 1*pow10;
  else if(n<3) step = 2*pow10;
  else if(n<7) step = 5*pow10;
  else step = 10*pow10;
  return step;
}

function drawAxes(xmin, xmax, ymin, ymax, grid='yes'){
  ctx.clearRect(0,0,canvas.width,canvas.height);
  const w = canvas.clientWidth, h = canvas.clientHeight;
  const sx = w/(xmax-xmin), sy = h/(ymax-ymin);
  const ox = -xmin*sx, oy = ymax*sy;

  if(grid==='yes'){
    ctx.strokeStyle = '#1c2340';
    ctx.lineWidth = 1;
    const step = niceStep((xmax-xmin)/10);
    for(let x = Math.ceil(xmin/step)*step; x<=xmax; x+=step){
      const X = ox + x*sx;
      ctx.beginPath(); ctx.moveTo(X,0); ctx.lineTo(X,h); ctx.stroke();
    }
    const ystep = niceStep((ymax-ymin)/10);
    for(let y = Math.ceil(ymin/ystep)*ystep; y<=ymax; y+=ystep){
      const Y = oy - y*sy;
      ctx.beginPath(); ctx.moveTo(0,Y); ctx.lineTo(w,Y); ctx.stroke();
    }
  }

  ctx.strokeStyle = '#3a4a7a';
  ctx.lineWidth = 1.5;
  const X0 = oy; // y=0
  ctx.beginPath(); ctx.moveTo(0,X0); ctx.lineTo(w,X0); ctx.stroke();
  const Y0 = ox; // x=0
  ctx.beginPath(); ctx.moveTo(Y0,0); ctx.lineTo(Y0,h); ctx.stroke();

  return {sx,sy,ox,oy,w,h};
}

function plotFunction(f, color, view){
  const {sx,sy,ox,oy} = view;
  ctx.strokeStyle = color; ctx.lineWidth = 2;
  const samples = +document.getElementById('samples').value || 600;
  const xmin = (+document.getElementById('xmin').value)||-6;
  const xmax = (+document.getElementById('xmax').value)||6;
  const step = (xmax - xmin)/samples;
  let first = true;
  ctx.beginPath();
  for(let i=0;i<=samples;i++){
    const x = xmin + i*step;
    let y = f(x);
    if(!isFinite(y)) { first = true; continue; }
    const X = ox + x*sx;
    const Y = oy - y*sy;
    if(first){ ctx.moveTo(X,Y); first=false; } else { ctx.lineTo(X,Y); }
  }
  ctx.stroke();
}

function shadeIntegral(f, a, b, view, color='rgba(255,122,0,0.25)'){
  const {sx,sy,ox,oy} = view;
  const n = 400;
  const xmin = Math.min(a,b), xmax = Math.max(a,b);
  const step = (xmax - xmin)/n;
  ctx.fillStyle = color;
  ctx.beginPath();
  for(let i=0;i<=n;i++){
    const x = xmin + i*step;
    const y = f(x);
    const X = ox + x*sx;
    const Y = oy - y*sy;
    if(i===0) ctx.moveTo(X, oy);
    ctx.lineTo(X, Y);
  }
  ctx.lineTo(ox + xmax*sx, oy);
  ctx.closePath();
  ctx.fill();
}

// UI helpers
function show(id, msg){
  const el = document.getElementById(id);
  el.innerHTML = msg;
}

// Event handlers for all buttons
document.getElementById('btn-deriv').addEventListener('click', ()=>{
  try{
    const f = compileExpr(document.getElementById('f-input').value.trim());
    const x = parseFloat(document.getElementById('x-input').value);
    const h = Math.abs(parseFloat(document.getElementById('h-input').value)) || 1e-4;
    const d = derivativeAt(f, x, h);
    show('res-deriv', `<span class="tag ok">OK</span> f'( ${x} ) ≈ ${d.toPrecision(8)} (h=${h})`);
  }catch(err){
    show('res-deriv', `<span class="tag warn">ERR</span> ${err.message}`);
  }
});

document.getElementById('btn-plot-deriv').addEventListener('click', ()=>{
  try{
    const f = compileExpr(document.getElementById('f-input').value.trim());
    const h = Math.abs(parseFloat(document.getElementById('h-input').value)) || 1e-4;
    const xmin = (+document.getElementById('xmin').value)||-6;
    const xmax = (+document.getElementById('xmax').value)||6;

    let ymin=Infinity, ymax=-Infinity;
    const samples = +document.getElementById('samples').value || 600;
    const step = (xmax - xmin)/samples;
    for(let i=0;i<=samples;i++){
      const x = xmin + i*step;
      const y = f(x);
      const yd = derivativeAt(f, x, h);
      if(isFinite(y)){ ymin = Math.min(ymin, y); ymax = Math.max(ymax, y); }
      if(isFinite(yd)){ ymin = Math.min(ymin, yd); ymax = Math.max(ymax, yd); }
    }
    if(!isFinite(ymin) || !isFinite(ymax)) { ymin=-1; ymax=1; }
    const pad = 0.2*Math.max(1, Math.abs(ymax-ymin));
    const view = drawAxes(xmin, xmax, ymin-pad, ymax+pad, document.getElementById('grid').value);
    plotFunction(f, '#4cc9f0', view);
    plotFunction(x=>derivativeAt(f,x,h), '#ff7a00', view);
  }catch(err){
    show('res-deriv', `<span class="tag warn">ERR</span> ${err.message}`);
  }
});

document.getElementById('btn-limit').addEventListener('click', ()=>{
  try{
    const f = compileExpr(document.getElementById('f-limit').value.trim());
    const a = parseFloat(document.getElementById('a-limit').value);
    const eps = Math.abs(parseFloat(document.getElementById('eps-limit').value)) || 0.1;
    const left = limitOneSided(f, a, 'left', eps);
    const right = limitOneSided(f, a, 'right', eps);
    let msg = `<span class="tag ok">OK</span> lim x→${a}⁻ ≈ ${left?.toPrecision ? left.toPrecision(8) : left}, `
            + `lim x→${a}⁺ ≈ ${right?.toPrecision ? right.toPrecision(8) : right}`;
    if(isFinite(left) && isFinite(right)){
      if(Math.abs(left-right) < 1e-5) msg += ` → limit dua sisi ≈ ${((left+right)/2).toPrecision(8)}`
      else msg += ` → limit dua sisi tidak sama (diskontinuitas atau singularitas)`;
    }else{
      msg += ` → nilai tidak stabil di sekitar a`;
    }
    show('res-limit', msg);
  }catch(err){
    show('res-limit', `<span class="tag warn">ERR</span> ${err.message}`);
  }
});

document.getElementById('btn-int').addEventListener('click', ()=>{
  try{
    const f = compileExpr(document.getElementById('f-int').value.trim());
    const a = parseFloat(document.getElementById('a-int').value);
    const b = parseFloat(document.getElementById('b-int').value);
    const n = parseInt(document.getElementById('n-int').value,10) || 200;
    const val = simpson(f, a, b, n);
    show('res-int', `<span class="tag ok">OK</span> ∫ ${a} → ${b} f(x) dx ≈ ${val.toPrecision(10)} (n=${n})`);
  }catch(err){
    show('res-int', `<span class="tag warn">ERR</span> ${err.message}`);
  }
});

document.getElementById('btn-plot-int').addEventListener('click', ()=>{
  try{
    const f = compileExpr(document.getElementById('f-int').value.trim());
    const a = parseFloat(document.getElementById('a-int').value);
    const b = parseFloat(document.getElementById('b-int').value);
    const xmin = (+document.getElementById('xmin').value)||-6;
    const xmax = (+document.getElementById('xmax').value)||6;

    let ymin=Infinity, ymax=-Infinity;
    const samples = +document.getElementById('samples').value || 600;
    const step = (xmax - xmin)/samples;
    for(let i=0;i<=samples;i++){
      const x = xmin + i*step;
      const y = f(x);
      if(isFinite(y)){ ymin = Math.min(ymin, y); ymax = Math.max(ymax, y); }
    }
    if(!isFinite(ymin) || !isFinite(ymax)) { ymin=-1; ymax=1; }
    const pad = 0.2*Math.max(1, Math.abs(ymax-ymin));
    const view = drawAxes(xmin, xmax, ymin-pad, ymax+pad, document.getElementById('grid').value);
    plotFunction(f, '#4cc9f0', view);
    if(document.getElementById('plot-area').value==='yes'){
      shadeIntegral(f, a, b, view);
    }
  }catch(err){
    show('res-int', `<span class="tag warn">ERR</span> ${err.message}`);
  }
});

function plotVisualisasi(){
  try {
    const xmin = parseFloat(document.getElementById('xmin').value);
    const xmax = parseFloat(document.getElementById('xmax').value);
    if(isNaN(xmin) || isNaN(xmax) || xmin >= xmax){
      alert('Rentang x tidak valid!');
      return;
    }
    const grid = document.getElementById('grid').value;
    let samples = parseInt(document.getElementById('samples').value, 10);
    if(isNaN(samples) || samples < 100) samples = 600; // default dan minimal

    // Ambil fungsi dari kalkulator, misal f-int sebagai contoh (atau buat input khusus di visualisasi)
    const funcStr = document.getElementById('f-int').value.trim();
    if(!funcStr){
      alert('Masukkan fungsi terlebih dahulu di Kalkulator > Integral!');
      return;
    }

    const f = compileExpr(funcStr);

    // Cari range y untuk skala
    let ymin = Infinity;
    let ymax = -Infinity;
    const step = (xmax - xmin) / samples;
    for(let i=0; i<=samples; i++){
      const x = xmin + i*step;
      let y = f(x);
      if(isFinite(y)){
        ymin = Math.min(ymin, y);
        ymax = Math.max(ymax, y);
      }
    }
    if (ymin === Infinity || ymax === -Infinity){
      ymin = -1; ymax = 1;
    }

    // kasih padding
    const pad = 0.2 * Math.max(1, ymax - ymin);
    ymin -= pad; ymax += pad;

    // Sesuaikan ukuran canvas
    if(canvas.clientWidth === 0){
      canvas.style.width = "100%";
    }

    const view = drawAxes(xmin, xmax, ymin, ymax, grid);
    plotFunction(f, '#4cc9f0', view);

  } catch(e) {
    alert('Error saat plotting visualisasi: ' + e.message);
  }
}

document.getElementById('btn-plot-visual').addEventListener('click', plotVisualisasi);

document.getElementById('btn-clear-visual').addEventListener('click', ()=>{
  ctx.clearRect(0,0,canvas.width,canvas.height);
});
window.onload = function(){
  plotVisualisasi();
};