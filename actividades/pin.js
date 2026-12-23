/* pin.js — Sana tu Mentte (2026-12-21). Clave del paciente: lo guardado en su celular queda CIFRADO con su clave.
   Se carga ANTES de «Sesión segura» en cada recurso compartido. Sin la clave el recurso abre bloqueado.
   - Sesión (.p), vista previa (#vista) y versión de venta: sin clave (no cambia nada).
   - (2026-12-23) La clave es SOLO del paciente. Nunca se le pide a Camila (.p, .pm «Mostrar al paciente», #vt. vista previa de cartas,
     recurso sin token) ni a los familiares que escriben cartas (#c.). El equipo donde ella abre sesiones queda recordado
     (sana_pin_psi): ahí tampoco se pide al abrir el enlace del paciente.
   - La primera vez el paciente crea su clave de 4 números (una sola para todos sus recursos en ese celular).
   - Abierto: se ve y se usa igual que siempre (respuestas, historial, estadísticas). Se bloquea solo tras 15 min sin uso.
   - «Olvidé mi clave»: borra lo de este celular y lo vuelve a traer del buzón y del enlace (nada se pierde).
   Cifrado síncrono (las páginas leen localStorage al cargar): flujo SHA-256 + sello, llave estirada 40.000 veces. */
(function(){
  if(window.__pinSana) return; window.__pinSana = 1;
  var H = ''; try{ H = decodeURIComponent((location.hash||'').slice(1)); }catch(e){ H = (location.hash||'').slice(1); }
  function sinClave(){
    if(/^vista/i.test(H) || /regalo|venta/i.test(location.pathname)) return true;
    var ls; try{ ls = window.localStorage; if(!ls) return false; }catch(e){ return /\.pm?$|^vt\./.test(H); }
    var ks = [], i; for(i=0;i<ls.length;i++) ks.push(ls.key(i));
    var psi = /\.pm?$/.test(H) || /^vt\./.test(H);                       /* enlaces que solo abre la app de Camila */
    try{ if(psi) ls.setItem('sana_pin_psi','1'); else psi = ls.getItem('sana_pin_psi') === '1'; }catch(e){}
    if(psi){ var mt = H.match(/^(?:vt\.)?([A-Za-z0-9]{4,16})(?:\.|$)/), tk = mt && mt[1], habia = false;
      /* si en este equipo quedó algo cifrado de ese enlace, se aparta (no se borra) y el buzón vuelve a traer lo último */
      if(tk) try{ ks.forEach(function(k){ var v = ls.getItem(k); if(k.slice(-tk.length-1) === ':'+tk && v && v.slice(0,5) === 'SPN1.'){ ls.setItem('pin_aparte:'+k, v); ls.removeItem(k); habia = true; } });
        if(habia){ ls.removeItem('sana_buzon_t:'+tk); ls.removeItem('sana_buzon_cambio:'+tk); } }catch(e){}
      return true; }
    var fam = H.match(/^c\.([0-9a-f]{16})\./);                          /* familiar: solo escribe su carta */
    if(fam) return (ls.getItem('lqe_carta:'+fam[1])||'').slice(0,5) !== 'SPN1.';   /* si ya la había cifrado con una clave, la sigue abriendo con ella */
    /* sin token (👁 Ver del catálogo) y sin nada de un paciente en este equipo */
    return !/^[A-Za-z0-9]{4,16}(\.|$)/.test(H) && !ls.getItem('sana_pin_ver') && !ks.some(function(k){ return /_enlace$/.test(k); });
  }
  if(sinClave()) { window.__pinSana = 'libre';
    /* sin clave: lo cifrado de otro uso en este equipo se ignora (no se muestra texto raro) */
    try{ var oG = Storage.prototype.getItem; Storage.prototype.getItem = function(k){ var v = oG.apply(this, arguments); return (this === window.localStorage && v && v.slice(0,5) === 'SPN1.') ? null : v; }; }catch(e){}
    return; }
  var LS; try{ LS = window.localStorage; if(!LS) return; }catch(e){ return; }
  var SS = window.sessionStorage;
  var P = Storage.prototype, oGet = P.getItem, oSet = P.setItem, oRem = P.removeItem, oKey = P.key;
  var PRE = 'SPN1.', K_SAL = 'sana_pin_sal', K_VER = 'sana_pin_ver', K_INT = 'sana_pin_intentos', S_LL = 'sana_pin_llave', S_US = 'sana_pin_uso';
  var LIBRES = /^sana_pin_|^sana_buzon_|_enlace$|_sonido$|_tour_v1$|^stm-mute$|^sana_ingreso_/;
  var MIN15 = 15*60*1000;
  function protegida(k){ return typeof k === 'string' && !LIBRES.test(k); }
  var g = function(k){ return oGet.call(LS, k); }, s = function(k, v){ return oSet.call(LS, k, v); };

  /* ---------- SHA-256 síncrono ---------- */
  var KK = [0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];
  var W = new Int32Array(64);
  function sha(b){ /* b: Uint8Array → Uint8Array(32) */
    var l = b.length, n = ((l + 9 + 63) >> 6) << 6, m = new Uint8Array(n); m.set(b); m[l] = 0x80;
    var bits = l * 8; m[n-4] = bits >>> 24; m[n-3] = bits >>> 16; m[n-2] = bits >>> 8; m[n-1] = bits; m[n-5] = (l / 0x20000000) | 0;
    var h0=0x6a09e667,h1=0xbb67ae85,h2=0x3c6ef372,h3=0xa54ff53a,h4=0x510e527f,h5=0x9b05688c,h6=0x1f83d9ab,h7=0x5be0cd19;
    for(var o = 0; o < n; o += 64){
      for(var i = 0; i < 16; i++) W[i] = (m[o+4*i]<<24)|(m[o+4*i+1]<<16)|(m[o+4*i+2]<<8)|m[o+4*i+3];
      for(i = 16; i < 64; i++){ var x = W[i-15], y = W[i-2];
        W[i] = (((x>>>7)|(x<<25))^((x>>>18)|(x<<14))^(x>>>3)) + W[i-16] + (((y>>>17)|(y<<15))^((y>>>19)|(y<<13))^(y>>>10)) + W[i-7] | 0; }
      var a=h0,bb=h1,c=h2,d=h3,e=h4,f=h5,gg=h6,hh=h7;
      for(i = 0; i < 64; i++){
        var t1 = hh + (((e>>>6)|(e<<26))^((e>>>11)|(e<<21))^((e>>>25)|(e<<7))) + ((e&f)^(~e&gg)) + KK[i] + W[i] | 0;
        var t2 = (((a>>>2)|(a<<30))^((a>>>13)|(a<<19))^((a>>>22)|(a<<10))) + ((a&bb)^(a&c)^(bb&c)) | 0;
        hh=gg; gg=f; f=e; e=d+t1|0; d=c; c=bb; bb=a; a=t1+t2|0; }
      h0=h0+a|0; h1=h1+bb|0; h2=h2+c|0; h3=h3+d|0; h4=h4+e|0; h5=h5+f|0; h6=h6+gg|0; h7=h7+hh|0; }
    var r = new Uint8Array(32), hs = [h0,h1,h2,h3,h4,h5,h6,h7];
    for(i = 0; i < 8; i++){ r[4*i]=hs[i]>>>24; r[4*i+1]=hs[i]>>>16; r[4*i+2]=hs[i]>>>8; r[4*i+3]=hs[i]; } return r; }
  function cat(){ var L=0,i; for(i=0;i<arguments.length;i++) L+=arguments[i].length; var r=new Uint8Array(L),o=0; for(i=0;i<arguments.length;i++){ r.set(arguments[i],o); o+=arguments[i].length; } return r; }
  var te = new TextEncoder(), td = new TextDecoder();
  function hex(u){ var s=''; for(var i=0;i<u.length;i++) s+=('0'+u[i].toString(16)).slice(-2); return s; }
  function unhex(s){ var u=new Uint8Array(s.length/2); for(var i=0;i<u.length;i++) u[i]=parseInt(s.substr(2*i,2),16); return u; }
  function b64(u){ var s=''; for(var i=0;i<u.length;i+=0x8000) s+=String.fromCharCode.apply(null,u.subarray(i,i+0x8000)); return btoa(s); }
  function unb64(s){ var b=atob(s), u=new Uint8Array(b.length); for(var i=0;i<b.length;i++) u[i]=b.charCodeAt(i); return u; }
  function derivar(pin, sal){ var h = sha(cat(sal, te.encode('sana-pin:'+pin))); for(var i=0;i<40000;i++) h = sha(cat(h, sal)); return h; }
  function flujo(k, iv, u){ var out = new Uint8Array(u.length), ctr = new Uint8Array(4), blk;
    for(var i=0, j=0; i<u.length; i+=32, j++){ ctr[0]=j>>>24; ctr[1]=j>>>16; ctr[2]=j>>>8; ctr[3]=j; blk = sha(cat(k, iv, ctr));
      for(var q=0; q<32 && i+q<u.length; q++) out[i+q] = u[i+q] ^ blk[q]; } return out; }
  function sello(k, iv, ct){ return hex(sha(cat(k, te.encode('sello'), iv, ct))).slice(0,32); }
  function cifra(k, txt){ var iv = crypto.getRandomValues(new Uint8Array(16)), ct = flujo(k, iv, te.encode(String(txt)));
    return PRE + hex(iv) + '.' + b64(ct) + '.' + sello(k, iv, ct); }
  function descifra(k, v){ var p = v.split('.'); if(p.length !== 4) return null; var iv = unhex(p[1]), ct = unb64(p[2]);
    if(sello(k, iv, ct) !== p[3]) return null; return td.decode(flujo(k, iv, ct)); }

  /* ---------- Estado ---------- */
  var sal = g(K_SAL), ver = g(K_VER), LL = null;
  try{ var gu = SS.getItem(S_LL), us = +SS.getItem(S_US) || 0;
    if(gu && sal && ver && Date.now() - us < MIN15 && hex(sha(cat(unhex(gu), te.encode('ver')))) === ver) LL = unhex(gu); else SS.removeItem(S_LL); }catch(e){}
  var CREAR = !sal || !ver, BLOQ = !CREAR && !LL;
  function tocar(){ try{ SS.setItem(S_US, String(Date.now())); }catch(e){} }
  if(LL) tocar();

  /* ---------- Envolver localStorage ---------- */
  var CACHE = {};
  P.getItem = function(k){ var v = oGet.apply(this, arguments);
    if(this !== LS || v == null || !protegida(k) || v.slice(0,5) !== PRE) return v;
    if(!LL) return null; if(CACHE[k] && CACHE[k][0] === v) return CACHE[k][1];
    var t = descifra(LL, v); if(t != null) CACHE[k] = [v, t]; return t; };
  P.removeItem = function(k){ if(this === LS && BLOQ && protegida(k)) return; return oRem.apply(this, arguments); };
  P.setItem = function(k, v){
    if(this !== LS || !protegida(k)) return oSet.apply(this, arguments);
    if(BLOQ) return;                                   /* bloqueado: no se escribe nada (no se pisa lo guardado) */
    if(LL) return oSet.call(this, k, cifra(LL, v));
    return oSet.call(this, k, v); };                   /* aún sin clave: igual que antes; al crearla se cifra todo */
  if(BLOQ){ window.__buzon = 1; }                      /* el buzón espera a que se abra con la clave */

  function cifrarTodo(k){ var ks = []; for(var i=0;i<LS.length;i++){ var c = oKey.call(LS, i); if(protegida(c)) ks.push(c); }
    ks.forEach(function(c){ var v = g(c); if(v != null && v.slice(0,5) !== PRE) s(c, cifra(k, v)); }); }
  if(LL) cifrarTodo(LL);                               /* lo que otra página escribió sin cifrar */

  /* Se bloquea sola tras 15 min sin uso */
  if(LL){ ['click','keydown','touchstart','input'].forEach(function(ev){ document.addEventListener(ev, tocar, true); });
    setInterval(function(){ var u = +SS.getItem(S_US) || 0; if(Date.now() - u > MIN15){ SS.removeItem(S_LL); location.reload(); } }, 30000); }

  if(!CREAR && !BLOQ) return;

  /* ---------- Pantalla de la clave ---------- */
  function pantalla(){
    if(document.getElementById('pinSana')) return;
    var css = document.createElement('style');
    css.textContent = '#pinSana{position:fixed;inset:0;z-index:2147483000;background:linear-gradient(160deg,#eef6f3,#fbf3ec);display:flex;align-items:center;justify-content:center;font-family:Nunito,Quicksand,system-ui,sans-serif;color:#1f3d45;padding:20px}'
      + '#pinSana *{box-sizing:border-box}#pinSana .pinC{margin:0;position:static;float:none;transform:none;background:#fff;border-radius:24px;box-shadow:0 10px 40px rgba(31,61,69,.14);padding:28px 24px;max-width:340px;width:100%;text-align:center}'
      + '#pinSana h2{font-size:1.25rem;margin:.3em 0 .2em}#pinSana p{font-size:.92rem;margin:.3em 0 1em;color:#4a6670;line-height:1.4}'
      + '#pinSana .pinPts{display:flex;gap:12px;justify-content:center;margin:14px 0}#pinSana .pinPts i{width:16px;height:16px;border-radius:50%;border:2px solid #155e6b;display:block}#pinSana .pinPts i.on{background:#155e6b}'
      + '#pinSana .pinTec{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-top:8px}#pinSana .pinTec button{font-size:1.3rem;font-weight:700;font-family:inherit;padding:14px 0;border:0;border-radius:16px;background:#eef6f3;color:#1f3d45;cursor:pointer}'
      + '#pinSana .pinTec button:active{background:#d5ebe4}#pinSana .pinMsg{min-height:1.3em;font-size:.88rem;color:#b5654a;font-weight:700}'
      + '#pinSana .pinOlv{margin-top:14px;background:none;border:0;color:#155e6b;text-decoration:underline;font-size:.85rem;font-weight:600;font-family:inherit;cursor:pointer}';
    document.head.appendChild(css);
    var d = document.createElement('div'); d.id = 'pinSana';
    d.innerHTML = '<div class="pinC"><div style="font-size:2rem">🔒</div><h2></h2><p class="pinSub"></p><div class="pinPts"><i></i><i></i><i></i><i></i></div><div class="pinMsg"></div>'
      + '<div class="pinTec">' + [1,2,3,4,5,6,7,8,9,'',0,'⌫'].map(function(x){ return x === '' ? '<span></span>' : '<button type="button" data-k="'+x+'">'+x+'</button>'; }).join('') + '</div>'
      + (BLOQ ? '<button type="button" class="pinOlv">Olvidé mi clave</button>' : '') + '</div>';
    document.body.appendChild(d); document.documentElement.style.overflow = 'hidden';
    var h2 = d.querySelector('h2'), sub = d.querySelector('.pinSub'), pts = d.querySelectorAll('.pinPts i'), msg = d.querySelector('.pinMsg');
    var pin = '', primero = '', fase = CREAR ? 'crear' : 'abrir';
    function textos(){
      if(fase === 'crear'){ h2.textContent = 'Crea tu clave'; sub.textContent = 'Elige 4 números. Con ellos se abren tus respuestas en este celular y nadie más puede verlas.'; }
      else if(fase === 'repetir'){ h2.textContent = 'Repite tu clave'; sub.textContent = 'Escríbela otra vez para confirmar.'; }
      else { h2.textContent = 'Escribe tu clave'; sub.textContent = 'Tus respuestas están protegidas. Escribe tus 4 números para verlas.'; } }
    function pintar(){ for(var i=0;i<4;i++) pts[i].className = i < pin.length ? 'on' : ''; }
    function espera(){ var n = +g(K_INT) || 0; return n < 5 ? 0 : Math.min(300, 30 * Math.pow(2, n - 5)); }
    function listo(){
      if(fase === 'crear'){ primero = pin; pin = ''; fase = 'repetir'; msg.textContent = ''; textos(); return pintar(); }
      if(fase === 'repetir'){
        if(pin !== primero){ pin = ''; primero = ''; fase = 'crear'; msg.textContent = 'No coinciden. Vuelve a elegirla.'; textos(); return pintar(); }
        msg.textContent = 'Guardando…'; setTimeout(function(){
          var sl = crypto.getRandomValues(new Uint8Array(16)), k = derivar(pin, sl);
          s(K_SAL, hex(sl)); s(K_VER, hex(sha(cat(k, te.encode('ver'))))); cifrarTodo(k);
          SS.setItem(S_LL, hex(k)); tocar(); location.reload(); }, 30); return; }
      /* abrir */
      var w = espera(), ult = +g('sana_pin_ultimo') || 0;
      if(w && Date.now() - ult < w*1000){ pin = ''; pintar(); msg.textContent = 'Espera ' + Math.ceil((w*1000 - (Date.now()-ult))/1000) + ' s para intentar de nuevo.'; return; }
      msg.textContent = 'Abriendo…'; setTimeout(function(){
        var k = derivar(pin, unhex(sal));
        if(hex(sha(cat(k, te.encode('ver')))) === ver){ oRem.call(LS, K_INT); SS.setItem(S_LL, hex(k)); tocar(); location.reload(); return; }
        s(K_INT, String((+g(K_INT) || 0) + 1)); s('sana_pin_ultimo', String(Date.now()));
        pin = ''; pintar(); var w2 = espera(); msg.textContent = 'Clave incorrecta.' + (w2 ? ' Espera ' + w2 + ' s.' : ''); }, 30); }
    d.querySelector('.pinTec').addEventListener('click', function(e){ var b = e.target.closest('button'); if(!b) return; var k = b.getAttribute('data-k');
      if(k === '⌫'){ pin = pin.slice(0, -1); return pintar(); } if(pin.length >= 4) return; pin += k; pintar(); if(pin.length === 4) setTimeout(listo, 120); });
    var olv = d.querySelector('.pinOlv');
    if(olv) olv.onclick = function(){
      if(!confirm('Se borrará lo guardado en este celular y se volverá a traer lo que tu psicóloga tiene guardado de tus recursos. Luego crearás una clave nueva. ¿Continuar?')) return;
      var ks = []; for(var i=0;i<LS.length;i++){ var c = oKey.call(LS, i); if(protegida(c) || /^sana_pin_|^sana_buzon_/.test(c)) ks.push(c); }
      ks.forEach(function(c){ oRem.call(LS, c); }); try{ SS.clear(); }catch(e){} location.reload(); };
    textos();
  }
  if(document.body) pantalla(); else document.addEventListener('DOMContentLoaded', pantalla);
  /* tapa la página desde el primer momento */
  if(BLOQ){ var tapa = document.createElement('style'); tapa.textContent = 'body>*:not(#pinSana){visibility:hidden!important}'; (document.head||document.documentElement).appendChild(tapa); }
})();
