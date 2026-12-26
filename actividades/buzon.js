/* buzon.js — Sana tu Mentte (2026-11-25; 2026-12-21: enlace desactivable; 2026-12-26: «✅ Terminé» y envío confirmado). Lo carga sesion-segura en cada recurso compartido.
   Lo que se escribe (en sesión o en el celular) se guarda CIFRADO en el buzón a los pocos segundos.
   Al abrir el mismo enlace en otro equipo se baja lo más reciente. La app de Camila lo lee y lo pasa al caso sola.
   La llave sale del token del enlace: el buzón (Google) solo ve texto cifrado. */
(function(){ function iniciar(){
  var URL_BUZON = 'https://script.google.com/macros/s/AKfycbxSe9W1iauLBNlA7BZIOuLlm8vrZOjEmAVPY16sx1YMiu_RtFT4UVVLVzufufBURMFE/exec';
  if(/__BUZON__/.test(URL_BUZON) || window.__buzon) return; window.__buzon = 1;
  if(/regalo|venta/i.test(location.pathname)) return;               // recursos de venta: nunca salen del dispositivo
  var H = decodeURIComponent((location.hash||'').slice(1));
  if(/^vista/i.test(H)) return;                                      // vista previa: solo lectura
  var tok = window.SANA_TOK || ''; try{ if(!tok) tok = (typeof TOKEN!=='undefined' && TOKEN) || ''; }catch(e){}
  if(!tok){ var m = H.match(/^([A-Za-z0-9]{4,16})\./); if(m) tok = m[1]; }
  if(!tok || !window.crypto || !crypto.subtle) return;
  var te = new TextEncoder(), td = new TextDecoder();
  var LT = 'sana_buzon_t:'+tok, LC = 'sana_buzon_cambio:'+tok, LF = 'sana_buzon_fin:'+tok, ls = window.localStorage;
  var b64 = function(u){ var s=''; for(var i=0;i<u.length;i+=0x8000) s+=String.fromCharCode.apply(null,u.subarray(i,i+0x8000)); return btoa(s); };
  var unb64 = function(s){ return Uint8Array.from(atob(s), function(c){ return c.charCodeAt(0); }); };
  var hex = function(b){ return Array.from(new Uint8Array(b)).map(function(x){ return ('0'+x.toString(16)).slice(-2); }).join(''); };
  var ID, LLAVE;
  var listo = crypto.subtle.digest('SHA-256', te.encode('sana-buzon:'+tok)).then(function(h){ ID = hex(h).slice(0,32);
    return crypto.subtle.digest('SHA-256', te.encode('sana-llave:'+tok)); }).then(function(k){
    return crypto.subtle.importKey('raw', k, 'AES-GCM', false, ['encrypt','decrypt']); }).then(function(k){ LLAVE = k; });
  function cifrar(obj){ var iv = crypto.getRandomValues(new Uint8Array(12));
    return crypto.subtle.encrypt({name:'AES-GCM', iv:iv}, LLAVE, te.encode(JSON.stringify(obj))).then(function(ct){ return b64(iv)+'.'+b64(new Uint8Array(ct)); }); }
  function descifrar(s){ var p = String(s).split('.');
    return crypto.subtle.decrypt({name:'AES-GCM', iv:unb64(p[0])}, LLAVE, unb64(p[1])).then(function(pt){ return JSON.parse(td.decode(pt)); }); }
  /* Claves de este enlace en este equipo (sana_*:<token>, sin respaldos) */
  function misClaves(){ var o={}; for(var i=0;i<ls.length;i++){ var k=ls.key(i); if(/^sana_/.test(k)&&k.slice(-tok.length-1)===':'+tok&&!/^sana_buzon_/.test(k)) o[k]=ls.getItem(k); } return o; }

  /* Sesión = enlace .p / .pm, o el equipo donde Camila abre sesiones: se guarda igual, pero la app no lo anuncia como tarea hecha */
  var SES = /\.pm?$/.test(H); try{ if(ls.getItem('sana_pin_psi')==='1') SES = true; }catch(e){}

  /* ---- Subir (unos segundos después de cada cambio, y al salir) ---- */
  var tSub=null, subiendo=false;
  function subir(salida){
    return listo.then(function(){
      var t = +ls.getItem(LC) || Date.now(), msg = '';
      try{ msg = window.SANA_MSG || (typeof mensajeSana==='function' ? mensajeSana() : ''); }catch(e){}
      return Promise.all([cifrar({t:t, m:msg, fin:+ls.getItem(LF)||0, ses:SES?1:0}), cifrar({t:t, k:misClaves()})]).then(function(c){
        var body = JSON.stringify({id:ID, t:t, app:'SBA1.'+ID+'.'+t+'.'+c[0], eq:'SBD1.'+c[1]});
        if(c[0].length>44900) throw new Error('grande');     /* no cabe en el buzón: queda el respaldo por WhatsApp */
        return fetch(URL_BUZON, {method:'POST', mode:'no-cors', keepalive: !!salida && body.length<60000, headers:{'Content-Type':'text/plain'}, body:body})
          .then(function(){ ls.setItem(LT, String(t)); window.__buzonFallo=false; avisar('☁️ Guardado'); pintarEnvio(); return t; });
      });
    }).catch(function(e){ window.__buzonFallo=true; avisar(e&&e.message==='grande'?'⚠️ Es muy largo: envíalo por WhatsApp':'⚠️ Sin conexión: se guarda al volver'); pintarEnvio(); return 0; });
  }
  window.__buzonCambio = function(){ ls.setItem(LC, String(Date.now())); clearTimeout(tSub); tSub = setTimeout(subir, 4000); };
  document.addEventListener('visibilitychange', function(){ if(document.visibilityState==='hidden' && (+ls.getItem(LC)||0) > (+ls.getItem(LT)||0)) subir(true); });

  /* ¿De verdad llegó? El envío no trae respuesta legible: se pregunta al buzón qué versión tiene */
  function llego(t){ return listo.then(function(){ return fetch(URL_BUZON+'?id='+ID); }).then(function(r){ return r.json(); }).then(function(r){ return !!(r && +r.t>=t); }).catch(function(){ return false; }); }
  /* «✅ Terminé»: sube con la marca de terminado y confirma */
  window.sanaTermine = function(){ var n = Date.now(), ant = ls.getItem(LF); clearTimeout(tSub); ls.setItem(LC, String(n)); ls.setItem(LF, String(n));
    return subir().then(function(t){ return t ? llego(t) : false; }).then(function(ok){
      if(!ok){ window.__buzonFallo = true; if(ant) ls.setItem(LF, ant); else ls.removeItem(LF); } pintarEnvio(); return ok; }); };
  window.addEventListener('online', function(){ if((+ls.getItem(LC)||0) > (+ls.getItem(LT)||0)) subir(); });

  /* ---- Envío a la vista (2026-12-26): ya no se envía el código. Los botones de WhatsApp y copiar quedan solo de respaldo si no hay conexión ---- */
  var ocupado = false;
  function pintarEnvio(){
    var L = [].slice.call(document.querySelectorAll('a,button')).filter(function(b){ return b.id!=='sesFlot' && !b.closest('.szEnvio') && /Enviar a mi psic[^]*por WhatsApp|Copiar para enviar a mi psic/.test(b.textContent); });
    var falla = !!window.__buzonFallo, fin = +ls.getItem(LF)||0, cam = +ls.getItem(LC)||0, listoYa = fin && cam<=fin && !falla;
    L.forEach(function(b){ var d = falla ? '' : 'none'; if(b.__sz===undefined) b.__sz = b.style.display; var v = falla ? b.__sz : 'none'; if(b.style.display!==v) b.style.display = v; });
    L.forEach(function(b){ var pa = b.parentNode; if(!pa) return; var c = pa.querySelector(':scope > .szEnvio');
      if(!c){ c = document.createElement('div'); c.className = 'szEnvio'; c.style.cssText = 'flex:1 1 100%;width:100%;text-align:center;margin:4px 0';
        c.innerHTML = '<button type="button" style="display:inline-block;border:0;border-radius:999px;padding:14px 22px;background:#2e7d6b;color:#fff;font:700 1rem Nunito,system-ui,sans-serif;cursor:pointer;max-width:100%"></button><div aria-live="polite" style="margin-top:9px;font:600 .92rem/1.4 Nunito,system-ui,sans-serif;color:#1f5d50"></div>';
        pa.insertBefore(c, b);
        c.firstChild.onclick = function(){ if(ocupado) return; ocupado = true; pintarEnvio(); window.sanaTermine().then(function(){ ocupado = false; pintarEnvio(); }); }; }
      var bt = c.firstChild, tx = c.lastChild;
      var a = SES ? '' : ocupado ? 'Avisando…' : listoYa ? '✅ Avisado' : falla ? 'Intentar otra vez' : '✅ Terminé: avisar a mi psicóloga';
      var m = falla ? '⚠️ No se pudo enviar. Revisa tu internet o usa estos botones:' : SES ? '☁️ Se guarda solo en el caso. No hay que copiar nada.' : listoYa ? '☁️ Tus respuestas ya le llegaron a tu psicóloga. No tienes que enviar nada más.' : '☁️ Lo que escribes le llega solo a tu psicóloga.';
      if(bt.textContent!==a) bt.textContent = a; bt.style.display = a ? 'inline-block' : 'none'; bt.style.opacity = listoYa||ocupado ? '.75' : '1';
      if(tx.textContent!==m) tx.textContent = m; });
    if(SES) sesion(falla);
  }
  function sesion(falla){
    var f = document.getElementById('sesFlot');
    if(f && !f.__sz){ f.__sz = f.onclick; f.onclick = function(e){ if(window.__buzonFallo && f.__sz) return f.__sz.call(f, e); clearTimeout(tSub); ls.setItem(LC, String(Date.now())); subir(); }; }
    if(f){ var t = falla ? '⚠️ Sin conexión: toca para copiar' : '☁️ Se guarda solo en la plataforma'; if(f.textContent!==t) f.textContent = t; f.style.background = falla ? '#b5654a' : '#2e7d6b'; }
    [].slice.call(document.querySelectorAll('body > div, .note, .nota, p')).forEach(function(n){ if(n.__sz2 || n.children.length>6 || !/Modo sesi[óo]n/.test(n.textContent) || !/Al terminar, toca/.test(n.textContent) || n.textContent.length>400) return;
      n.__sz2 = 1; n.innerHTML = n.innerHTML.replace(/Al terminar, toca[^]*$/, 'Lo que escriban se guarda solo en el caso.'); });
  }
  if(SES) try{ Object.defineProperty(window, '__sesMarcar', {configurable:true, get:function(){ return function(){}; }, set:function(){}}); }catch(e){}
  if(!window.SANA_SIN_BOTONES){ pintarEnvio(); var tP = null; new MutationObserver(function(){ clearTimeout(tP); tP = setTimeout(pintarEnvio, 60); }).observe(document.body, {childList:true, subtree:true}); }
  else pintarEnvio = function(){};

  /* ---- Bajar al abrir: si en otro equipo hay algo más nuevo, se trae y se recarga una vez ---- */
  if(!window.SANA_SOLO_SUBIR) listo.then(function(){ return fetch(URL_BUZON+'?id='+ID).then(function(r){ return r.json(); }); }).then(function(r){
    /* hora de lo guardado en este equipo (también lo anterior al buzón: _t dentro de cada clave) */
    var tDatos=0, ks=misClaves(); Object.keys(ks).forEach(function(k){ try{ var o=JSON.parse(ks[k]); if(o&&+o._t>tDatos) tDatos=+o._t; }catch(e){} });
    if(r && r.off){ apagar(ks); return; }                      /* enlace desactivado por Camila: se borra de este equipo */
    var hayDatos=Object.keys(ks).length>0 || (+ls.getItem(LC)||0)>(+ls.getItem(LT)||0);   /* o quedó algo sin subir (fichas) */
    if(!r || !r.t || !r.eq){ if(hayDatos){ if(!(+ls.getItem(LC))) ls.setItem(LC, String(tDatos||Date.now())); subir(); } return; }
    var local = Math.max(+ls.getItem(LC)||0, +ls.getItem(LT)||0, tDatos);
    if(r.t <= local){ if(local > r.t && hayDatos){ ls.setItem(LC, String(local)); subir(); } return; }
    return descifrar(String(r.eq).replace(/^SBD1\./,'')).then(function(o){ if(!Object.keys(o.k||{}).length) return;
      var marca='buzonRecarga:'+tok+':'+r.t; if(sessionStorage.getItem(marca)) return;
      window.__buzonRecargando = true;
      Object.keys(o.k||{}).forEach(function(k){ var prev=ls.getItem(k);
        if(prev&&prev!==o.k[k]){ try{ var h=JSON.parse(ls.getItem(k+':hist')||'[]'); h.unshift({g:Date.now(),s:prev}); ls.setItem(k+':hist', JSON.stringify(h.slice(0,15))); }catch(e){} }
        ls.setItem(k, o.k[k]); });
      ls.setItem(LT, String(r.t)); ls.setItem(LC, String(r.t)); sessionStorage.setItem(marca,'1');
      location.reload();
    });
  }).catch(function(){});

  /* Enlace desactivado (2026-12-21): se borra lo de este enlace en este equipo y se tapa la página */
  function apagar(ks){ window.__buzonRecargando = true; clearTimeout(tSub); window.__buzonCambio = function(){};
    var borrar=[]; for(var i=0;i<ls.length;i++){ var k=ls.key(i); if(ks.hasOwnProperty(k.replace(/:hist$/,''))||k===LT||k===LC||k===LF) borrar.push(k); }
    borrar.forEach(function(k){ ls.removeItem(k); });
    try{ history.replaceState(null,'',location.pathname); }catch(e){}
    document.body.innerHTML='<div style="min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px;background:linear-gradient(160deg,#eef6f3,#fbf3ec);font-family:Nunito,system-ui,sans-serif;color:#1f3d45;text-align:center"><div style="background:#fff;border-radius:24px;padding:28px 22px;max-width:340px;box-shadow:0 10px 40px rgba(31,61,69,.14)"><div style="font-size:2rem">🔒</div><h2 style="font-size:1.2rem;margin:.4em 0">Este enlace ya no está activo</h2><p style="color:#4a6670;line-height:1.45">Por tu seguridad se cerró. Si lo necesitas, pídele a tu psicóloga un enlace nuevo.</p></div></div>'; }

  /* Aviso discreto abajo a la izquierda */
  var av=null, tav=null;
  function avisar(t){ if(!document.body) return; if(!av){ av=document.createElement('div'); av.style.cssText='position:fixed;left:12px;bottom:14px;z-index:9998;background:rgba(31,61,69,.85);color:#fff;font:600 .78rem Nunito,system-ui,sans-serif;padding:6px 11px;border-radius:999px;transition:opacity .4s;pointer-events:none'; document.body.appendChild(av); }
    av.textContent=t; av.style.opacity='1'; clearTimeout(tav); tav=setTimeout(function(){ av.style.opacity='0'; },2200); }
}
  /* Corre cuando el recurso ya cargó (necesita su TOKEN y su mensajeSana) */
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded', function(){ setTimeout(iniciar,50); }); else setTimeout(iniciar,50);
})();
