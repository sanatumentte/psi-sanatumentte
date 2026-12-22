// Lee en la pagina de pago de Hotmart lo que cobra el regalo de Refugio Diario en cada pais.
// Escribe precios.json. Si falta un solo dato termina con error y no escribe nada: la pagina vuelve a USD.
import {chromium} from 'playwright';
import {writeFileSync} from 'node:fs';
const PAISES={CO:['Colombia','COP'],PE:['Peru','PEN'],MX:['Mexico','MXN'],CL:['Chile','CLP'],BO:['Bolivia','BOB'],GT:['Guatemala','GTQ']};
const OFERTAS={normal:'ahgk8fj3'};
if(Date.now()<=Date.parse('2026-12-25T23:59:59-05:00'))OFERTAS.promo='nx96w09g';
const b=await chromium.launch(process.env.CANAL?{channel:process.env.CANAL}:{});
const lee=async off=>{
 const p=await b.newPage({locale:'es-CO',viewport:{width:1100,height:900}}),r={};
 // La revision no cuenta como visita en los pixeles de anuncios
 await p.route(/facebook|tiktok|google-analytics|googletagmanager|doubleclick|launcher-pixel/i,x=>x.abort());
 await p.goto('https://pay.hotmart.com/J109006651O?off='+off+'&src=revision_precios',{waitUntil:'domcontentloaded',timeout:45000});
 await p.waitForSelector('.country-select--selectable',{timeout:20000});await p.waitForTimeout(3000);
 const elige=async(iso,nombre)=>{
  const w=p.waitForResponse(async x=>/\/api\/next\/load/.test(x.url())&&x.ok()&&(await x.json().catch(()=>({}))).data?.countryIsoCode===iso,{timeout:20000});
  w.catch(()=>{});
  await p.click('.country-select--selectable');
  await p.locator('.country-select-options').filter({hasText:nombre}).first().click();
  return (await (await w).json()).data;};
 await elige('EC','Ecuador');
 for(const [iso,[nombre,moneda]] of Object.entries(PAISES)){
  const o=(await elige(iso,nombre)).products[0].offer,a=o.paymentMethods.find(m=>m.type==='CREDIT_CARD')?.amount;
  if(o.key!==off||a?.currency!==moneda||!(a.value>0))throw Error('Precio no valido '+iso+' '+JSON.stringify(a));
  r[iso]=a.value;await p.waitForTimeout(800);}
 await p.close();return r;};
try{
 const claves=Object.keys(OFERTAS),v=await Promise.all(claves.map(k=>lee(OFERTAS[k]))),regalo=Object.fromEntries(claves.map((k,i)=>[k,v[i]]));
 if(regalo.promo)for(const c in PAISES)if(regalo.promo[c]>=regalo.normal[c])throw Error('La oferta no es menor en '+c);
 const s=JSON.stringify({leido:new Date().toISOString(),regalo});writeFileSync('precios.json',s);console.log(s);
}finally{await b.close();}
