// ======================= Imágenes: arquitectura caribeña (SVG vectorial) =======================
let _sid=0;
function leaf(cx,cy,ang,len,droop,w,col){const ex=cx+Math.cos(ang)*len,ey=cy+Math.sin(ang)*len+droop;const mx=(cx+ex)/2,my=(cy+ey)/2-droop*.35;const nx=-Math.sin(ang)*w,ny=Math.cos(ang)*w;
  return `<path d="M${cx},${cy} Q${mx+nx},${my+ny} ${ex},${ey} Q${mx-nx},${my-ny} ${cx},${cy}Z" fill="${col}"/>`}
function palm(x,y,h,lean,s=1,dark=false){const tx=x+lean,ty=y-h;const tc=dark?'#3b2c20':'#8A6A48',fc=dark?'#16301f':'#2F7A3E',fc2=dark?'#1d3d28':'#3E9150';
  let o=`<path d="M${x},${y} Q${x+lean*.2},${y-h*.55} ${tx},${ty}" stroke="${tc}" stroke-width="${16*s}" fill="none" stroke-linecap="round"/>`;
  for(let k=1;k<6;k++){const t=k/6;const px=x+(tx-x)*t+lean*.1*(1-t),py=y+(ty-y)*t;o+=`<line x1="${px-7*s}" y1="${py}" x2="${px+7*s}" y2="${py-3*s}" stroke="${dark?'#2a2018':'#6E5236'}" stroke-width="${2*s}"/>`}
  const angs=[-2.9,-2.4,-1.9,-1.35,-.8,-.25,.25,2.6];angs.forEach((a,k)=>{o+=leaf(tx,ty,a,(150+(k%3)*25)*s,(50+(k%2)*30)*s,16*s,k%2?fc:fc2)});
  o+=`<circle cx="${tx-6*s}" cy="${ty+10*s}" r="${8*s}" fill="#6B4B2A"/><circle cx="${tx+8*s}" cy="${ty+12*s}" r="${7*s}" fill="#6B4B2A"/>`;return o}
function shutterWin(x,y,w,h,o){const sw=w*.42;let s=`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${o.glass}" stroke="${o.trim}" stroke-width="6"/><line x1="${x+w/2}" y1="${y}" x2="${x+w/2}" y2="${y+h}" stroke="${o.trim}" stroke-width="3"/>`;
  [[x-sw-4,0],[x+w+4,0]].forEach(([sx])=>{s+=`<rect x="${sx}" y="${y}" width="${sw}" height="${h}" fill="${o.shutter}"/>`;for(let ly=y+8;ly<y+h-4;ly+=9)s+=`<line x1="${sx+3}" y1="${ly}" x2="${sx+sw-3}" y2="${ly}" stroke="rgba(0,0,0,.22)" stroke-width="2"/>`});return s}
function solarOnRoof(xl1,xr1,y1,xl2,xr2,y2,cols,rows){let s='';for(let r=0;r<rows;r++){const ta=r/rows,tb=(r+1)/rows;const ya=y1+(y2-y1)*ta+3,yb=y1+(y2-y1)*tb-3;
  const la=xl1+(xl2-xl1)*ta,ra=xr1+(xr2-xr1)*ta,lb=xl1+(xl2-xl1)*tb,rb=xr1+(xr2-xr1)*tb;
  for(let c=0;c<cols;c++){const a1=la+(ra-la)*c/cols+3,a2=la+(ra-la)*(c+1)/cols-3,b1=lb+(rb-lb)*c/cols+3,b2=lb+(rb-lb)*(c+1)/cols-3;
    s+=`<polygon points="${a1},${ya} ${a2},${ya} ${b2},${yb} ${b1},${yb}" fill="#1E3550" stroke="#5B7FA6" stroke-width="1.5"/>`}}return s}
const MODELOS={
  villa:{nombre:'Villa Galería',tipo:'villa',dorm:3,banos:2,m2:168,precio:96000,meses:8,o:{wall:'#F3B7A6',roof:'#2F5D73',shutter:'#1F8A8A',trim:'#FFFFFF',glass:'#2D5568',door:'#1F8A8A'},desc:'Una planta con galería perimetral, techo a cuatro aguas y persianas de lamas para ventilación cruzada.'},
  pilotes:{nombre:'Casa Pilotes Laguna',tipo:'pilotes',dorm:2,banos:2,m2:118,precio:78000,meses:7,o:{wall:'#8FD3CB',roof:'#B5523B',shutter:'#F2C14E',trim:'#FFFFFF',glass:'#2D5568',door:'#B5523B'},desc:'Elevada sobre pilotes de madera tratada, protegida de marejadas, con terraza y escalera exterior.'},
  criolla:{nombre:'Casa Criolla',tipo:'criolla',dorm:4,banos:3,m2:226,precio:128000,meses:10,o:{wall:'#F4D27A',roof:'#9C4A34',shutter:'#2C7D7A',trim:'#FFFFFF',glass:'#2D5568',door:'#2C7D7A'},desc:'Dos plantas con balcón corrido, calados de madera bajo el alero y puertas-ventana altas.'},
  deptos:{nombre:'Residencias Bahía',tipo:'deptos',dorm:2,banos:2,m2:96,precio:152000,meses:16,o:{wall:'#F2EFE8',roof:'#B9C6C8',shutter:'#7CC9C2',trim:'#FFFFFF',glass:'#3B6E86',door:'#2C7D7A'},desc:'Edificio de tres niveles con balcones al mar, cubierta solar y vestíbulo con pérgola.'},
  hotel:{nombre:'Hotel Boutique Ocoro',tipo:'hotel',dorm:24,banos:24,m2:2400,precio:0,meses:18,o:{wall:'#F7E7D2',roof:'#2F5D73',shutter:'#1F8A8A',trim:'#FFFFFF',glass:'#2D5568',door:'#1F8A8A'},desc:'Pabellón central con techo alto y dos alas de habitaciones alrededor de la piscina.'}
};
function scene(tipo,opt={}){const id='s'+(++_sid);const m=MODELOS[tipo]||MODELOS.villa;const o={...m.o,...(opt.o||{})};const tarde=opt.time==='tarde';const G=700;
  const sky=tarde?['#27507F','#E9906A','#F9D3A0']:['#5DB7DA','#A8DDEB','#E6F6F6'];
  let s=`<svg viewBox="0 0 1600 900" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${esc(opt.label||m.nombre)}" preserveAspectRatio="xMidYMid slice"><defs>
  <linearGradient id="${id}sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sky[0]}"/><stop offset=".65" stop-color="${sky[1]}"/><stop offset="1" stop-color="${sky[2]}"/></linearGradient>
  <linearGradient id="${id}sea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${tarde?'#3D7E9A':'#2BB0BF'}"/><stop offset="1" stop-color="${tarde?'#1C4E66':'#0E7C8A'}"/></linearGradient>
  <linearGradient id="${id}sand" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${tarde?'#D9B98E':'#F1E2C0'}"/><stop offset="1" stop-color="${tarde?'#B8946A':'#E3CC9E'}"/></linearGradient>
  <linearGradient id="${id}pool" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7FDCE6"/><stop offset="1" stop-color="#2AA5BC"/></linearGradient>
  </defs><rect width="1600" height="900" fill="url(#${id}sky)"/>`;
  s+=tarde?`<circle cx="1260" cy="470" r="70" fill="#FCE3A6" opacity=".95"/>`:`<circle cx="1330" cy="150" r="58" fill="#FFF4C9"/><circle cx="1330" cy="150" r="90" fill="#FFF4C9" opacity=".25"/>`;
  s+=`<path d="M0,250 Q200,230 330,255 T620,250" stroke="#fff" stroke-width="22" stroke-linecap="round" fill="none" opacity="${tarde?.12:.55}"/><path d="M880,180 Q1000,165 1110,182" stroke="#fff" stroke-width="16" stroke-linecap="round" fill="none" opacity="${tarde?.1:.5}"/>`;
  s+=`<path d="M0,540 Q160,505 300,530 L380,540 Z" fill="${tarde?'#3A5A55':'#4E8C78'}" opacity=".7"/><rect y="540" width="1600" height="110" fill="url(#${id}sea)"/>`;
  for(let k=0;k<7;k++){const y=560+k*13,x=(k*237)%1400;s+=`<path d="M${x},${y} q30,-6 60,0 t60,0" stroke="#fff" stroke-width="2.5" fill="none" opacity=".35"/>`}
  s+=`<path d="M0,630 Q400,612 800,628 T1600,624 L1600,900 L0,900Z" fill="url(#${id}sand)"/><path d="M0,690 Q500,676 1600,690 L1600,705 L0,705Z" fill="${tarde?'#5E7F4C':'#7DB46C'}" opacity=".85"/>`;
  s+=palm(150,760,330,-60,.95,tarde)+palm(1450,770,300,55,.9,tarde);
  const t=m.tipo;
  if(t==='villa'){
    s+=`<rect x="470" y="${G-16}" width="660" height="22" fill="#E6DFD2"/><rect x="500" y="500" width="600" height="${G-500}" fill="${o.wall}"/>`;
    [560,680,930,1050].forEach((x,k)=>{s+=shutterWin(x-35,560,70,100,o)});
    s+=`<rect x="768" y="555" width="64" height="${G-16-555}" fill="${o.door}"/><rect x="768" y="555" width="64" height="20" fill="${o.glass}"/><circle cx="820" cy="630" r="4" fill="#F2C14E"/>`;
    s+=`<polygon points="440,520 1160,520 1010,380 590,380" fill="${o.roof}"/><polygon points="1010,380 1160,520 1060,520" fill="rgba(0,0,0,.18)"/><polygon points="590,380 440,520 540,520" fill="rgba(255,255,255,.08)"/>`;
    if(opt.solar!==false)s+=solarOnRoof(640,960,392,560,1040,500,6,2);
    s+=`<rect x="436" y="516" width="728" height="14" fill="${o.trim}"/>`;
    for(let x=480;x<=1120;x+=80)s+=`<rect x="${x-6}" y="530" width="12" height="${G-16-530}" fill="${o.trim}"/>`;
    s+=`<line x1="470" y1="${G-62}" x2="740" y2="${G-62}" stroke="${o.trim}" stroke-width="6"/><line x1="860" y1="${G-62}" x2="1130" y2="${G-62}" stroke="${o.trim}" stroke-width="6"/>`;
    for(let x=480;x<1130;x+=16){if(x>740&&x<860)continue;s+=`<line x1="${x}" y1="${G-62}" x2="${x}" y2="${G-16}" stroke="${o.trim}" stroke-width="3"/>`}
    s+=`<rect x="750" y="${G+6}" width="100" height="10" fill="#D8CFBF"/><rect x="740" y="${G+16}" width="120" height="10" fill="#CFC5B3"/>`;
    [[470,G-10],[1120,G-12],[1135,G-30],[455,G-28]].forEach(([x,y],k)=>{s+=`<circle cx="${x}" cy="${y}" r="${22-k*2}" fill="${k%2?'#C2306E':'#E04F8C'}"/><circle cx="${x+18}" cy="${y+6}" r="14" fill="#2F7A3E"/>`});
  }
  if(t==='pilotes'){
    [600,700,800,900,1000].forEach(x=>{s+=`<rect x="${x-8}" y="600" width="16" height="${G+10-600}" fill="#7A5A3C"/>`});
    s+=`<line x1="600" y1="${G}" x2="700" y2="615" stroke="#7A5A3C" stroke-width="6"/><line x1="900" y1="615" x2="1000" y2="${G}" stroke="#7A5A3C" stroke-width="6"/>`;
    s+=`<rect x="560" y="590" width="520" height="16" fill="#9C7A55"/><rect x="600" y="430" width="400" height="160" fill="${o.wall}"/>`;
    s+=shutterWin(655,465,70,90,o)+shutterWin(875,465,70,90,o);
    s+=`<rect x="772" y="470" width="56" height="120" fill="${o.door}"/><rect x="772" y="470" width="56" height="16" fill="${o.glass}"/>`;
    s+=`<polygon points="600,430 1000,430 800,320" fill="${o.wall}"/><circle cx="800" cy="385" r="20" fill="${o.glass}" stroke="${o.trim}" stroke-width="5"/>`;
    s+=`<polyline points="570,442 800,300 1030,442" fill="none" stroke="${o.roof}" stroke-width="34" stroke-linejoin="round"/><polyline points="560,452 800,306 1040,452" fill="none" stroke="rgba(0,0,0,.15)" stroke-width="6"/>`;
    s+=`<line x1="560" y1="548" x2="1080" y2="548" stroke="${o.trim}" stroke-width="5"/>`;for(let x=566;x<1080;x+=18){if(x>600&&x<1000)continue;s+=`<line x1="${x}" y1="548" x2="${x}" y2="590" stroke="${o.trim}" stroke-width="3"/>`}
    s+=`<line x1="1080" y1="598" x2="1210" y2="${G+8}" stroke="#9C7A55" stroke-width="12"/>`;for(let k=1;k<7;k++){const x=1080+k*18.5,y=598+k*15.7;s+=`<line x1="${x-14}" y1="${y}" x2="${x+10}" y2="${y}" stroke="#7A5A3C" stroke-width="5"/>`}
    s+=`<line x1="1080" y1="560" x2="1210" y2="${G-30}" stroke="${o.trim}" stroke-width="4"/>`;
    s+=`<ellipse cx="800" cy="${G+12}" rx="300" ry="14" fill="rgba(0,0,0,.12)"/>`;
  }
  if(t==='criolla'){
    s+=`<rect x="560" y="370" width="480" height="${G-370}" fill="${o.wall}"/><rect x="520" y="530" width="560" height="14" fill="${o.trim}"/>`;
    [600,700,860,960].forEach(x=>{s+=`<rect x="${x}" y="398" width="44" height="122" fill="${o.glass}" stroke="${o.trim}" stroke-width="5"/><rect x="${x-24}" y="398" width="20" height="122" fill="${o.shutter}"/><rect x="${x+48}" y="398" width="20" height="122" fill="${o.shutter}"/>`});
    s+=`<line x1="520" y1="482" x2="1080" y2="482" stroke="${o.trim}" stroke-width="5"/>`;for(let x=526;x<1080;x+=14)s+=`<line x1="${x}" y1="482" x2="${x}" y2="530" stroke="${o.trim}" stroke-width="3"/>`;
    s+=shutterWin(610,580,70,96,o)+shutterWin(920,580,70,96,o);
    s+=`<path d="M765,${G} L765,600 Q800,560 835,600 L835,${G}Z" fill="${o.door}"/><path d="M765,600 Q800,560 835,600" fill="none" stroke="${o.trim}" stroke-width="6"/>`;
    s+=`<polygon points="510,384 1090,384 960,256 640,256" fill="${o.roof}"/><polygon points="960,256 1090,384 1000,384" fill="rgba(0,0,0,.18)"/>`;
    if(opt.solar!==false)s+=solarOnRoof(680,920,268,600,1000,370,5,2);
    s+=`<rect x="506" y="380" width="588" height="12" fill="${o.trim}"/>`;for(let x=516;x<1090;x+=20)s+=`<path d="M${x},392 a10,10 0 0 0 20,0" fill="none" stroke="${o.trim}" stroke-width="3"/>`;
    s+=`<rect x="760" y="${G}" width="80" height="12" fill="#D8CFBF"/>`;
    [[540,G-14],[1060,G-14]].forEach(([x,y])=>{s+=`<circle cx="${x}" cy="${y}" r="22" fill="#E04F8C"/><circle cx="${x+16}" cy="${y+4}" r="15" fill="#2F7A3E"/>`});
  }
  if(t==='deptos'){
    s+=`<rect x="390" y="${G-8}" width="820" height="16" fill="#E2DACB"/>`;
    s+=solarOnRoof(430,1170,232,410,1190,268,10,1);
    s+=`<rect x="400" y="268" width="800" height="${G-268}" fill="${o.wall}"/><rect x="392" y="262" width="816" height="14" fill="#DCD6CB"/>`;
    for(let f=0;f<3;f++){const y=290+f*140;for(let b=0;b<5;b++){const x=420+b*156;
      s+=`<rect x="${x}" y="${y}" width="${b%2?60:14}" height="110" fill="${o.shutter}" opacity="${b%2?.45:.9}"/><rect x="${x+24}" y="${y+6}" width="108" height="98" fill="${o.glass}" stroke="${o.trim}" stroke-width="4"/><line x1="${x+78}" y1="${y+6}" x2="${x+78}" y2="${y+104}" stroke="${o.trim}" stroke-width="3"/>`;
      if(f<2||b!==2){s+=`<rect x="${x+12}" y="${y+108}" width="132" height="10" fill="#D5CEC2"/><rect x="${x+14}" y="${y+72}" width="128" height="36" fill="#BFE7EE" opacity=".55" stroke="#fff" stroke-width="2"/>`}}}
    s+=`<rect x="742" y="${G-120}" width="116" height="112" fill="${o.door}"/><rect x="700" y="${G-132}" width="200" height="12" fill="#8A6A48"/>`;for(let x=706;x<900;x+=16)s+=`<line x1="${x}" y1="${G-132}" x2="${x}" y2="${G-120}" stroke="#6E5236" stroke-width="2"/>`;
  }
  if(t==='hotel'){
    const wing=(x0,x1)=>{let w=`<rect x="${x0}" y="470" width="${x1-x0}" height="${G-470}" fill="${o.wall}"/>`;for(let f=0;f<2;f++)for(let x=x0+28;x<x1-40;x+=78)w+=shutterWin(x+12,490+f*110,40,74,o);
      w+=`<polygon points="${x0-26},482 ${x1+26},482 ${x1-30},420 ${x0+30},420" fill="${o.roof}"/><rect x="${x0-28}" y="478" width="${x1-x0+56}" height="10" fill="${o.trim}"/><line x1="${x0}" y1="584" x2="${x1}" y2="584" stroke="${o.trim}" stroke-width="5"/>`;return w};
    s+=wing(250,640)+wing(960,1350);
    s+=`<rect x="640" y="400" width="320" height="${G-400}" fill="${o.wall}"/><path d="M730,${G} L730,540 Q800,480 870,540 L870,${G}Z" fill="${o.glass}" stroke="${o.trim}" stroke-width="6"/>`;
    s+=`<polygon points="600,412 1000,412 880,240 720,240" fill="${o.roof}"/><polygon points="880,240 1000,412 920,412" fill="rgba(0,0,0,.18)"/><rect x="596" y="408" width="408" height="12" fill="${o.trim}"/>`;
    if(opt.solar!==false)s+=solarOnRoof(300,600,428,270,620,474,6,1)+solarOnRoof(1000,1300,428,980,1330,474,6,1);
    s+=`<polygon points="520,760 1080,760 1180,850 420,850" fill="url(#${id}pool)" stroke="#fff" stroke-width="6"/>`;for(let k=0;k<4;k++)s+=`<path d="M${540+k*150},${790+(k%2)*22} q30,-8 60,0 t60,0" stroke="#fff" stroke-width="3" fill="none" opacity=".6"/>`;
    [[300,770],[380,800],[1200,770],[1270,800]].forEach(([x,y])=>{s+=`<rect x="${x}" y="${y}" width="70" height="16" rx="4" fill="#fff"/><rect x="${x+50}" y="${y-14}" width="22" height="18" rx="3" fill="#fff"/><path d="M${x+30},${y-60} l-40,25 h80z" fill="${o.shutter}"/><line x1="${x+30}" y1="${y-60}" x2="${x+30}" y2="${y}" stroke="#8A6A48" stroke-width="3"/>`});
  }
  s+=palm(330,800,380,-35,1.05,tarde)+palm(1290,815,350,40,1,tarde);
  if(t!=='hotel')s+=`<path d="M0,820 Q400,800 800,830 T1600,815 L1600,900 L0,900Z" fill="${tarde?'#A9875F':'#E8D3A6'}" opacity=".8"/>`;
  return s+'</svg>'}
