// ---------- Ilustración aérea del login (costa caribeña vista desde el aire) ----------
function aerialCoast(){const r=rng(31);let s=`<svg viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Costa caribeña vista desde el aire"><defs>
  <linearGradient id="acDeep" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#00214F"/><stop offset=".55" stop-color="#0A4F8F"/><stop offset="1" stop-color="#1F86B8"/></linearGradient>
  <linearGradient id="acShal" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1C9DC4" stop-opacity="0"/><stop offset=".5" stop-color="#3CC6D2"/><stop offset="1" stop-color="#8FE3DE"/></linearGradient>
  <linearGradient id="acSand" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F3E9D2"/><stop offset="1" stop-color="#E4D3AE"/></linearGradient>
  <radialGradient id="acTree" cx=".4" cy=".35" r=".7"><stop offset="0" stop-color="#5FAE4E"/><stop offset="1" stop-color="#1E5B2C"/></radialGradient></defs>
  <rect width="1600" height="1000" fill="url(#acDeep)"/>`;
  for(let k=0;k<26;k++){const y=80+k*36,x=-200+k*30;s+=`<path d="M${x},${y} q120,-18 240,0 t240,0" stroke="#fff" stroke-opacity="${.04+r()*.05}" stroke-width="2" fill="none"/>`}
  s+=`<path d="M760,0 C900,180 980,320 1080,470 C1180,620 1320,760 1600,860 L1600,0Z" fill="url(#acShal)"/>`;
  s+=`<path d="M930,0 C1040,170 1110,300 1190,430 C1270,560 1400,670 1600,740 L1600,0Z" fill="url(#acSand)"/>`;
  for(let k=0;k<5;k++)s+=`<path d="M${905+k*6},0 C${1012+k*6},170 ${1082+k*6},300 ${1162+k*6},430 C${1242+k*6},560 ${1372+k*6},672 1600,${745+k*5}" stroke="#fff" stroke-opacity="${.55-k*.1}" stroke-width="${5-k}" fill="none"/>`;
  s+=`<path d="M1060,0 C1150,150 1210,260 1280,370 C1350,480 1460,570 1600,620 L1600,0Z" fill="#2E6B33"/>`;
  const frond=(cx,cy,R)=>{let o='';const n=7+Math.floor(r()*3),a0=r()*6.28;for(let i=0;i<n;i++){const a=a0+i*6.283/n,x2=cx+Math.cos(a)*R,y2=cy+Math.sin(a)*R;o+=`<path d="M${cx},${cy} Q${(cx+x2)/2+Math.sin(a)*R*.18},${(cy+y2)/2-Math.cos(a)*R*.18} ${x2},${y2}" stroke="${i%2?'#3E8F3E':'#2C7434'}" stroke-width="${R*.22}" stroke-linecap="round" fill="none"/>`}return o+`<circle cx="${cx}" cy="${cy}" r="${R*.14}" fill="#6B4B2A"/>`};
  for(let k=0;k<70;k++){const t=r();const x=1080+t*520+r()*60,y=t*600+r()*120-40;if(y<-20||y>720)continue;const R=16+r()*20;s+=`<circle cx="${x+4}" cy="${y+6}" r="${R*.9}" fill="#0E2F17" opacity=".35"/>`+frond(x,y,R)}
  for(let k=0;k<14;k++){const t=r();const x=1000+t*420,y=t*560+40;s+=`<rect x="${x}" y="${y}" width="${18+r()*10}" height="9" rx="2" fill="#fff" opacity=".85" transform="rotate(${30+r()*20} ${x} ${y})"/>`}
  s+=`<g opacity=".9"><path d="M520,640 l60,-8 l14,6 l-60,9z" fill="#fff"/><path d="M470,652 q-80,14 -170,4" stroke="#fff" stroke-opacity=".35" stroke-width="3" fill="none"/></g>`;
  return s+'</svg>'}

function rampCol(v){return v>=70?'var(--ok)':v>=50?'var(--c3)':v>=35?'var(--warn)':'var(--bad)'}
function heatCol(v){const t=Math.max(0,Math.min(1,(v-25)/70));return `color-mix(in srgb,var(--navy) ${Math.round(18+t*72)}%,var(--surface))`}
