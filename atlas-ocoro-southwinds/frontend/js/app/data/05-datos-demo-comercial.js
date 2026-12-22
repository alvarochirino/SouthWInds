// ======================= Datos de ejemplo =======================
const PROYECTOS=[
  {id:'sart',nombre:'Paraíso Escondido',lugar:'Sarteneja, Corozal · Belice',m2:30,seed:7,fv:1.8,bess:4,plantas:[{n:'Planta OI-1',cap:600,sec:3.4,rec:.42},{n:'Planta OI-2',cap:400,sec:3.6,rec:.40}],hab:24,cmin:12,cmax:120},
  {id:'prucia',nombre:'Punta Rucia',lugar:'Puerto Plata · R. Dominicana',m2:45,seed:23,fv:1.2,bess:2.5,plantas:[{n:'Planta OI-1',cap:450,sec:3.5,rec:.41}],hab:16,cmin:12,cmax:96}
];
const NOMBRES=['James Carter','Lucía Paz','Robert Young','Ana Gutiérrez','Kevin Moss','Sofía Ríos','Daniel Ortiz','Emily Hart','Carlos Vaca','Laura Méndez','Thomas Reed','Patricia Soto','Mark Evans','Gabriela Lima','Steven Cole','Rosa Aguilar','Brian Lee','Valeria Cruz','Camila Rojas','Peter Hall','Andrea Suárez','John Baker','Nora Fields','Diego Arce','Helen Wright','Iván Torrico','Grace Kim','Marco Salvatierra'];
const VENDEDORES=['Luis Pedrazas','Carla Justiniano','Mike Gordon','Sandra Flores'];
const ST={disponible:{l:'Disponible',c:'var(--st-disp)'},reservado:{l:'Reservado',c:'var(--st-res)'},vendido:{l:'Vendido',c:'var(--st-vend)'},mora:{l:'En mora',c:'var(--st-mora)'}};
const TIPO_MZ=['lote','lote','casa','casa','depto','lote'];
const CANALES={
  booking:{n:'Booking.com',tipo:'Agencia en línea (OTA)',com:.15,c:'var(--c3)'},
  airbnb:{n:'Airbnb',tipo:'OTA · tarifa al anfitrión',com:.15,c:'var(--c4)'},
  expedia:{n:'Expedia / Vrbo',tipo:'OTA',com:.18,c:'var(--c6)'},
  directo:{n:'Web Atlas (directo)',tipo:'Venta directa · pasarela',com:.03,c:'var(--c5)'},
  trivago:{n:'Trivago → web Atlas',tipo:'Metabuscador (redirige a la web)',com:.10,c:'var(--c2)'},
  google:{n:'Google Hotel Ads → web',tipo:'Metabuscador (redirige a la web)',com:.08,c:'var(--c1)'}
};
const GESTION=.20,LIMPIEZA=55;
const SERV_CONDO=[['Limpieza de terreno',25],['Limpieza o aseo de casas',40],['Catering o comida para dieta',35],['Enfermería o supervisión',90],['Fisioterapia o masajes',60],['Paseo de animales y aseo de cachorros',20],['Lavado de vehículo a domicilio',18],['Reparación preventiva y mantenimiento de casas',75],['Limpieza de piscinas',30],['Conductor o chofer',80],['Lavado de prendas de vestir y planchado',22],['Alquiler de vehículo todo terreno',100],['Internet satelital (mes)',65],['Almacenamiento de información empresarial (mes)',25]];
const TARIFA_KWH=.28,TARIFA_M3=4.5;

const D={};// estado del proyecto activo
function seed(p){const r=rng(p.seed);const units=[];let bi=0;
  const mods=['villa','pilotes','criolla'];
  for(let mz=1;mz<=6;mz++)for(let n=1;n<=14;n++){const tipo=TIPO_MZ[mz-1];const sup=[240,245,260,280,300,320,340,360,400,450][Math.floor(r()*10)];const esq=(n===1||n===7||n===8||n===14);
    let modelo=null,precio=Math.round(sup*p.m2*(esq?1.12:1)/50)*50;
    if(tipo==='casa'){modelo=mods[Math.floor(r()*3)];precio+=MODELOS[modelo].precio}
    if(tipo==='depto'){modelo='deptos';precio=MODELOS.deptos.precio+(n>7?14000:0)+Math.round(r()*8)*1000}
    const x=r();const estado=x<.36?'disponible':x<.48?'reservado':x<.9?'vendido':'mora';
    const u={id:`M${mz}-${String(n).padStart(2,'0')}`,mz,n,tipo:tipo==='lote'?'lote':tipo,modelo,sup,precio,esq,estado,owner:null,modo:null,pag:0,pool:false,vendedor:VENDEDORES[Math.floor(r()*4)],kwh:0,m3:0};
    if(estado!=='disponible'){u.owner=NOMBRES[bi%NOMBRES.length];bi++;u.modo=(estado==='vendido'&&r()<.22)?'contado':'credito';
      const pl=planDe(u);u.pag=estado==='reservado'?0:Math.min(pl.n-1,Math.floor(3+r()*(u.tipo==='lote'?40:55)));
      if(u.tipo!=='lote'&&estado!=='reservado'){u.pool=r()<.55;u.kwh=Math.round((u.tipo==='depto'?260:340)+r()*220);u.m3=Math.round((u.tipo==='depto'?7:10)+r()*8)}}
    units.push(u)}
  // Propietaria de demostración
  const own=units.find(u=>u.mz===3&&u.modelo==='villa')||units.find(u=>u.mz===3);
  Object.assign(own,{owner:'María Delgado',estado:'vendido',modo:'credito',pag:31,pool:true,kwh:412,m3:13,vendedor:VENDEDORES[0]});
  D.units=units;D.ownerUnit=own.id;D.p=p;
  // Alquileres: octubre 2026
  D.dias=31;D.bookings=[];let k=0;
  units.filter(u=>u.pool).forEach(u=>{const adr=u.tipo==='depto'?165+Math.round(r()*55):(u.modelo==='criolla'?290:u.modelo==='villa'?240:195)+Math.round(r()*40);u.adr=adr;let d=Math.floor(r()*4);
    while(d<D.dias){const len=2+Math.floor(r()*6);const ch=r();const canal=ch<.33?'booking':ch<.6?'airbnb':ch<.7?'expedia':ch<.84?'directo':ch<.94?'trivago':'google';
      const end=Math.min(D.dias,d+len);D.bookings.push({id:'R'+(++k),unit:u.id,ini:d,fin:end,canal,noches:end-d,tarifa:adr,huesped:NOMBRES[(k*7)%NOMBRES.length].split(' ')[1]});d=end+Math.floor(r()*5)}});
  // Contabilidad del mes
  D.cargos=[];let c=0;const medios=['Wire','Zelle','Stripe','PayPal','Transferencia'];
  units.filter(u=>u.owner&&u.estado!=='reservado').forEach(u=>{const add=(con,monto,est)=>D.cargos.push({id:'F'+(++c),unit:u.id,owner:u.owner,con,monto:Math.round(monto*100)/100,est:est||(r()<.72?'Pagado':'Pendiente'),medio:medios[Math.floor(r()*5)]});
    if(u.modo==='credito')add(u.tipo==='lote'?'Cuota de lote a crédito':'Cuota de casa a crédito',planDe(u).total,u.estado==='mora'?'Vencido':null);
    add('Expensas',u.tipo==='lote'?20:u.tipo==='depto'?60:45,u.estado==='mora'?'Vencido':null);
    if(u.kwh){add('Energía solar',u.kwh*TARIFA_KWH);add('Agua potable',u.m3*TARIFA_M3)}
    if(r()<.25)add('Alimentación (catering)',35*Math.ceil(r()*8));
    if(u.tipo!=='lote'&&r()<.4)add('Limpieza',40*Math.ceil(r()*4));
    if(r()<.15)add('Alquiler de vehículo',100*Math.ceil(r()*3));
    if(u.tipo!=='lote'&&r()<.5)add('Internet satelital',65);
    if(r()<.12)add('Almacenamiento de información empresarial',25);
    if(r()<.1)add('Otros servicios',[30,60,75,90][Math.floor(r()*4)])});
  D.cargos.filter(c=>c.unit===own.id&&/Cuota|Energía|Agua/.test(c.con)).forEach(c=>{c.est='Pendiente';c.medio='—'});
  // Energía (perfil de hoy)
  const cap=p.fv*1000;D.gen=[];D.load=[];D.soc=[];D.imp=[];D.exp=[];let soc=.45;const bess=p.bess*1000;
  const occ=units.filter(u=>u.kwh).length;
  for(let h=0;h<24;h++){const sun=Math.max(0,Math.sin(Math.PI*(h-6)/12));const g=cap*.82*sun*(h===13||h===14?.78:1);
    const res=occ*(.35+.9*(h>=18&&h<=22?1:h>=7&&h<=9?.6:.25));const hotel=p.hab*1.6*(h>=7&&h<=23?1:.55);const eq=p.plantas.reduce((s2,pl)=>s2+pl.cap*.8*pl.sec/24,0)+40+(h>=18||h<6?35:0);
    const l=res+hotel+eq;let bal=g-l,imp=0,ex=0;if(bal>=0){const room=(.95-soc)*bess;const ch=Math.min(bal*.92,room);soc+=ch/bess;ex=bal-ch/.92}else{const need=-bal;const avail=(soc-.1)*bess;const use=Math.min(need,avail);soc-=use/bess;imp=need-use}
    D.gen.push(Math.round(g));D.load.push(Math.round(l));D.soc.push(soc);D.imp.push(Math.round(imp));D.exp.push(Math.round(ex))}
  // Agua (14 días)
  D.agua=p.plantas.map((pl,j)=>({...pl,prod:Array.from({length:14},(_,d)=>Math.round(pl.cap*(.78+r()*.15)*(j===1&&d>=10?.86:1))),cond:Array.from({length:14},()=>Math.round(300+r()*120+(j===1?60:0)))}));
  D.demanda=Array.from({length:14},()=>Math.round(sum(p.plantas.map(x=>x.cap))*.74+r()*60));
  D.presion=[{z:'Red domiciliaria · Mz 1–3',p:2.7,lo:2.0,hi:3.5},{z:'Red domiciliaria · Mz 4–6',p:1.7,lo:2.0,hi:3.5},{z:'Red hotelera',p:3.6,lo:3.0,hi:4.5},{z:'Club y equipamiento',p:2.9,lo:2.0,hi:4.0}];
  D.tanques=[{n:'Reservorio elevado R-1',v:.78,cap:500},{n:'Reservorio R-2 (hotel)',v:.52,cap:300},{n:'Cisterna incendio',v:.96,cap:150}];
  // MRV
  D.mrv=[
    {id:'fv',pe:18,c:'Solar',f:'Energía solar fotovoltaica',dato:p.fv*1000*1.55*.75,u:'MWh/año',fe:.55,feu:'tCO₂/MWh evitado de red',met:'CDM AMS-I.D (renovable conectada a red)',et:2},
    {id:'agua',pe:0,c:'Agua',f:'Gestión del agua urbana (reúso y eficiencia)',dato:420,u:'MWh/año ahorrados',fe:.55,feu:'tCO₂/MWh',met:'Balance energético de bombeo y tratamiento',et:1},
    {id:'rec',pe:25,c:'Reciclaje',f:'Reciclaje y compostaje',dato:310,u:'t/año desviadas',fe:.9,feu:'tCO₂e/t evitada en relleno',met:'Herramienta CDM de rellenos sanitarios',et:1},
    {id:'h2',pe:12,c:'H₂',f:'Hidrógeno verde para vehículos',dato:52000,u:'L diésel evitados/año',fe:.00268,feu:'tCO₂/L diésel',met:'Sustitución de combustible (con H₂ de origen solar)',et:0},
    {id:'agro',pe:6,c:'Agrovolt.',f:'Producción agrovoltaica',dato:640,u:'MWh/año',fe:.55,feu:'tCO₂/MWh',met:'CDM AMS-I.D',et:1},
    {id:'bio',pe:0,c:'Bosque',f:'Conservación de biodiversidad (bosque costero)',dato:38,u:'ha restauradas',fe:5.2,feu:'tCO₂e/ha·año',met:'Remociones por restauración (VCS)',et:1},
    {id:'man',pe:0,c:'Manglar',f:'Preservación de manglares (carbono azul)',dato:24,u:'ha conservadas',fe:7.0,feu:'tCO₂e/ha·año',met:'Verra VM0033 (humedales de marea)',et:2},
    {id:'mar',pe:0,c:'Pastos m.',f:'Vida marina · pastos marinos',dato:15,u:'ha protegidas',fe:1.5,feu:'tCO₂e/ha·año',met:'Verra VM0033',et:0}];
  D.mrvLog=[{f:'2026-09-30',s:'Energía solar fotovoltaica',d:'Lectura medidor bidireccional: 196 MWh (sep)',r:'Unidad de Energía'},{f:'2026-09-22',s:'Preservación de manglares (carbono azul)',d:'Parcelas permanentes P1–P6 medidas; biomasa y suelo',r:'Unidad Ambiental'},{f:'2026-09-15',s:'Reciclaje y compostaje',d:'Pesaje de 27 t en báscula del centro de acopio',r:'Mantenimiento'},{f:'2026-08-31',s:'Gestión del agua urbana (reúso y eficiencia)',d:'Balance kWh/m³ de bombeo agosto',r:'Unidad de Agua'}];
  // Agenda de visitas (interfaz del comprador · fase agenda)
  const disp=units.filter(u=>u.estado==='disponible');const hrs=['09:00','10:30','15:00','16:30'];const est=['Agendada','Agendada','Realizada','No asistió'];
  D.visitas=Array.from({length:12},(_,i)=>{const dd=new Date(HOY);dd.setDate(dd.getDate()+i-4);const pr=NOMBRES[(i*5+3)%NOMBRES.length];return{id:'V'+(i+1),nombre:pr,correo:pr.toLowerCase().replace(/[^a-z]+/g,'.')+'@correo.com',fecha:dd.toISOString().slice(0,10),hora:hrs[i%4],unit:disp[(i*3)%disp.length].id,vendedor:VENDEDORES[i%4],canal:['Web Atlas','Booking (huésped)','Referido','Feria inmobiliaria'][i%4],estado:i<4?est[2+(i%2)]:'Agendada'}});
  D.importados=[];
  // Obras
  D.obras=[
    {id:'O1',n:'Ampliación planta desalinizadora OI-2',monto:1240000,ct:'AquaCaribe Ltd.',fis:.62,fin:.71,et:4,inf:'2026-09-18',gar:'2026-10-20',u:'Agua'},
    {id:'O2',n:'Parque solar fase 2 + almacenamiento',monto:2150000,ct:'SolCaribe Energy',fis:.48,fin:.45,et:4,inf:'2026-09-28',gar:'2027-03-15',u:'Energía'},
    {id:'O3',n:'Vía principal, drenaje pluvial y alumbrado',monto:980000,ct:'Constructora Corozal',fis:.85,fin:.83,et:4,inf:'2026-08-20',gar:'2026-12-01',u:'Mantenimiento'},
    {id:'O4',n:'Red de agua potable y estación de presurización Mz 4–6',monto:420000,ct:'Hidroservicios BZ',fis:.30,fin:.52,et:4,inf:'2026-09-05',gar:'2027-01-10',u:'Agua'},
    {id:'O5',n:'Hotel boutique 24 habitaciones',monto:3800000,ct:'ARQPLAN Internacional',fis:.22,fin:.24,et:4,inf:'2026-09-30',gar:'2027-06-30',u:'Comercial'},
    {id:'O6',n:'Viviendas Mz 3 (12 casas)',monto:1150000,ct:'Constructora Corozal',fis:1,fin:.98,et:5,inf:'2026-09-25',gar:'2027-02-01',u:'Comercial'},
    {id:'O7',n:'Muelle ecológico y restauración de manglar',monto:310000,ct:'Blue Coast Works',fis:0,fin:0,et:2,inf:'',gar:'',u:'Ambiente'},
    {id:'O8',n:'Planta piloto de hidrógeno verde',monto:560000,ct:'—',fis:0,fin:0,et:1,inf:'',gar:'',u:'Energía'}];
  D.obras.forEach(o=>{o.docs={};ETAPAS.forEach((e,i)=>DOCS[i].forEach(dn=>{o.docs[i+'|'+dn]=i<o.et||(i===o.et&&r()<.5)}));o.coord={};UNIDADES.forEach(un=>{o.coord[un]=o.et>=4?(r()<.7?'Conforme':r()<.5?'En curso':'Observado'):o.et>=2?(r()<.5?'En curso':'Pendiente'):'Pendiente'})});
  D.factorCO2=null}
const ETAPAS=['Preinversión','Diseño','Contratación','Orden de proceder','Ejecución','Recepción provisional','Recepción definitiva'];
const DOCS=[['Estudio de factibilidad','Evaluación ambiental'],['Planos aprobados','Presupuesto y cómputos'],['Contrato firmado','Boleta de garantía'],['Orden de proceder','Acta de inicio'],['Informe de avance mensual','Libro de órdenes'],['Acta de recepción provisional','Planos as-built'],['Acta de recepción definitiva','Devolución de garantía']];
const UNIDADES=['Comercial','Finanzas','Energía','Agua','Ambiente','Mantenimiento'];
const EST_COORD=['Pendiente','En curso','Conforme','Observado','No aplica'];
function alertasObra(o){const a=[];const dias=d=>Math.round((HOY-new Date(d))/864e5);
  if(o.et>=4&&o.et<6){if(!o.inf||dias(o.inf)>30)a.push(['bad','Informe de avance desactualizado'+(o.inf?` (${dias(o.inf)} días)`:'')]);
    if(o.fin-o.fis>.1)a.push(['warn',`Avance financiero supera al físico en ${Math.round((o.fin-o.fis)*100)} pts`])}
  if(o.gar){const dg=-dias(o.gar);if(dg<0)a.push(['bad','Garantía vencida']);else if(dg<=30)a.push(['warn',`Garantía vence en ${dg} días`])}
  if(o.et>=2&&!o.docs['2|Contrato firmado'])a.push(['bad','Sin contrato firmado registrado']);
  Object.entries(o.coord).forEach(([un,st])=>{if(st==='Observado')a.push(['warn',`Observación de la unidad ${un}`])});return a}
