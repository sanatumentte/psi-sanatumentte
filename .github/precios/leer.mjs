// Lee en la pagina de pago de Hotmart lo que cobra el regalo de Refugio Diario en cada pais.
// Tambien lee el plan anual (pago unico) y el mensual para la pagina corta (refugio/corta/).
// Escribe precios.json. Si falta un solo dato del regalo termina con error y no escribe nada: la pagina vuelve a USD.
import {chromium} from 'playwright';
import {writeFileSync} from 'node:fs';
const PAISES={CO:['Colombia','COP'],PE:['Peru','PEN'],MX:['Mexico','MXN'],CL:['Chile','CLP'],BO:['Bolivia','BOB'],GT:['Guatemala','GTQ']};
const OFERTAS={normal:'ahgk8fj3'};
if(Date.now()<=Date.parse('2026-12-25T23:59:59-05:00'))OFERTAS.promo='nx96w09g';
const MAS={ES:['España','EUR'],AR:['Argentina','ARS'],CR:['Costa Rica','CRC'],PY:['Paraguay','PYG'],UY:['Uruguay','UYU'],DO:[/Dominican/,'DOP'],HN:['Honduras','HNL']};
const ANUAL={normal:'f0kstmfh'};if(OFERTAS.promo)ANUAL.promo='ba7xafnr';
// De 2 a 5 regalos en un pago, y «Mi ano + regalos» con 1 a 5 (conmes = «Mi mes + regalos»). Si alguno no se lee, ese pais ve USD en la pagina
// oferta7: precio especial de 1 hora al terminar los 7 dias (pago unico, 9 USD)
// anualauto: año automático; unmes: un mes en un solo pago (la pagina solo lo usa en Colombia)
const VARIOS={unmes:['jaixotxu','M109249312P'],anualauto:['p7oats02','D108909123T'],oferta7:['dq4tkvxt','W109115729T'],regalo2:['mqy5ye5w'],regalo3:['zog477io'],regalo4:['yiyyrubz'],regalo5:['7h3vmdll'],juntos1:['d05h454z','G109230094S'],juntos2:['70szu8ua','G109230094S'],juntos3:['g9zc2r81','G109230094S'],juntos4:['qdzqpshz','G109230094S'],juntos5:['5p8pp4zl','G109230094S'],conmes1:['4gr14lwn','G109230094S'],conmes2:['4lx4u4gl','G109230094S'],conmes3:['poiyewds','G109230094S'],conmes4:['mmmb90zt','G109230094S'],conmes5:['lgn7qpxz','G109230094S']};
const b=await chromium.launch(process.env.CANAL?{channel:process.env.CANAL}:{});
// tolera=true: si un pais falla, se omite (la pagina corta lo muestra en USD)
const lee=async(off,producto='J109006651O',paises=PAISES,tolera=false)=>{
 const p=await b.newPage({locale:'es-CO',viewport:{width:1100,height:900}}),r={};
 // La revision no cuenta como visita en los pixeles de anuncios
 await p.route(/facebook|tiktok|google-analytics|googletagmanager|doubleclick|launcher-pixel/i,x=>x.abort());
 await p.goto('https://pay.hotmart.com/'+producto+'?off='+off+'&src=revision_precios',{waitUntil:'domcontentloaded',timeout:45000});
 await p.waitForSelector('.country-select--selectable',{timeout:20000});await p.waitForTimeout(3000);
 const elige=async(iso,nombre)=>{
  const w=p.waitForResponse(async x=>/\/api\/next\/load/.test(x.url())&&x.ok()&&(await x.json().catch(()=>({}))).data?.countryIsoCode===iso,{timeout:20000});
  w.catch(()=>{});
  await p.click('.country-select--selectable');
  await p.locator('.country-select-options').filter({hasText:nombre}).first().click();
  return (await (await w).json()).data;};
 await elige('EC','Ecuador');
 for(const [iso,[nombre,moneda]] of Object.entries(paises)){
  try{
  const o=(await elige(iso,nombre)).products[0].offer,a=o.paymentMethods.find(m=>m.type==='CREDIT_CARD')?.amount;
  if(o.key!==off||a?.currency!==moneda||!(a.value>0))throw Error('Precio no valido '+iso+' '+JSON.stringify(a));
  r[iso]=a.value;await p.waitForTimeout(800);
  }catch(e){if(!tolera)throw e;console.log('Omitido',off,iso,e.message.split('\n')[0]);await p.keyboard.press('Escape');}}
 await p.close();return r;};
try{
 const todos={...PAISES,...MAS},seguro=(...x)=>lee(...x,todos,true).catch(e=>(console.log('Sin leer',x[0],e.message.split('\n')[0]),{}));
 // El regalo en los demas paises: si alguno falla, se omite y ese pais queda en USD
 const masRegalo=lee(OFERTAS.normal,'J109006651O',MAS,true).catch(e=>(console.log('Sin leer regalo',e.message.split('\n')[0]),{}));
 const extra=Promise.all([seguro(ANUAL.normal,'W109115729T'),ANUAL.promo?seguro(ANUAL.promo,'W109115729T'):null,seguro('kfp26jlx','D108909123T')]);
 const ultima=fetch('https://raw.githubusercontent.com/sanatumentte/psi-sanatumentte/precios/precios.json').then(r=>r.json()).catch(()=>({}));
 const cola=Object.entries(VARIOS),vs={},carril=async()=>{for(let x;x=cola.shift();){
  // Dos intentos; lo que aun falte sale de la ultima lectura (si tiene menos de 24 horas)
  let v=await seguro(x[1][0],x[1][1]);if(Object.keys(v).length<Object.keys(todos).length)v={...v,...await seguro(x[1][0],x[1][1])};
  const u=await ultima;vs[x[0]]={normal:{...(Date.now()-Date.parse(u.leido)<864e5?u[x[0]]?.normal:{}),...v}};}};
 const varios=Promise.all([carril(),carril(),carril()]);
 const claves=Object.keys(OFERTAS),v=await Promise.all(claves.map(k=>lee(OFERTAS[k]))),regalo=Object.fromEntries(claves.map((k,i)=>[k,v[i]]));
 if(regalo.promo)for(const c in PAISES)if(regalo.promo[c]>=regalo.normal[c])throw Error('La oferta no es menor en '+c);
 Object.assign(regalo.normal,await masRegalo);
 const [an,ap,me]=await extra;await varios;
 if(ap)for(const c in ap)if(!(ap[c]<an[c]))delete ap[c];
 const s=JSON.stringify({leido:new Date().toISOString(),regalo,anual:{normal:an,...(ap&&{promo:ap})},mes:{normal:me},...vs});writeFileSync('precios.json',s);console.log(s);
}finally{await b.close();}
