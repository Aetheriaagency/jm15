'use strict';
const menuButton = document.getElementById('menu-toggle');
const menu = document.getElementById('mobile-nav');
function closeMenu(){menu.hidden=true;menuButton.setAttribute('aria-expanded','false');menuButton.setAttribute('aria-label','Abrir menú');}
menuButton.addEventListener('click',()=>{const open=menu.hidden;menu.hidden=!open;menuButton.setAttribute('aria-expanded',String(open));menuButton.setAttribute('aria-label',open?'Cerrar menú':'Abrir menú');});
menu.querySelectorAll('a').forEach(a=>a.addEventListener('click',closeMenu));
document.addEventListener('keydown',e=>{if(e.key==='Escape'){closeMenu();}});
window.matchMedia('(min-width:701px)').addEventListener('change',e=>{if(e.matches)closeMenu();});
document.getElementById('share-page').addEventListener('click',async()=>{const toast=document.getElementById('toast');try{if(navigator.share){await navigator.share({title:'JM15 · Dale al play.',text:'Descubre la música de JM15.',url:location.href.split('#')[0]});return;}await navigator.clipboard.writeText(location.href.split('#')[0]);toast.textContent='Enlace copiado';}catch(e){if(e.name==='AbortError')return;toast.textContent='Copia el enlace desde la barra del navegador.';}toast.hidden=false;setTimeout(()=>{toast.hidden=true;},3500);});
