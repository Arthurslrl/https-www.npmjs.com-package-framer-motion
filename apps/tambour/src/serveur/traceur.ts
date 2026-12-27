/** Script posé sur le site de l'utilisateur. Aucun cookie, rien ne sort avant une inscription. */
export const TRACEUR = `(function(){
var u=__URL__,k='tb',s=document.currentScript,memoire=!s||s.dataset.memoire!=='non',c=new URLSearchParams(location.search).get(k);
if(c&&!/^[a-z0-9]{4,12}$/.test(c))c=null;
try{if(memoire){if(c)sessionStorage.setItem(k,c);else c=sessionStorage.getItem(k)}}catch(e){}
function liens(){if(!c)return;document.querySelectorAll('a[href*="buy.stripe.com"]').forEach(function(a){try{var h=new URL(a.href);if(!h.searchParams.get('client_reference_id')){h.searchParams.set('client_reference_id',c);a.href=h.href}}catch(e){}})}
window.tambour=function(e,id){if(!c||e!=='inscription')return;var d=JSON.stringify({c:c,e:e,id:id?String(id).slice(0,80):undefined});if(!navigator.sendBeacon||!navigator.sendBeacon(u+'/api/suivi',d))fetch(u+'/api/suivi',{method:'POST',body:d,keepalive:true}).catch(function(){})};
window.tambour.code=function(){return c};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',liens);else liens();
document.addEventListener('click',liens,true);
})();`;
