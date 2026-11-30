/* Alcedai : script commun à toutes les pages.
   Mesure d'audience anonyme (GoatCounter) : aucun cookie, rien n'est stocké dans le navigateur,
   jamais le texte tapé dans la recherche. Seuls des totaux sont visibles. */
(function(){
  var C='https://alcedai.goatcounter.com/count';
  var s=document.createElement('script');s.async=true;s.setAttribute('data-goatcounter',C);s.src='https://gc.zgo.at/count.js';
  document.head.appendChild(s);
  // envoie un événement (nom court, jamais de donnée personnelle)
  window.alcT=function(nom){try{if(window.goatcounter&&window.goatcounter.count)window.goatcounter.count({path:nom,title:nom,event:true})}catch(e){}};
  // tout élément portant data-ev envoie son événement au clic
  document.addEventListener('click',function(e){var el=e.target.closest&&e.target.closest('[data-ev]');if(el)window.alcT(el.getAttribute('data-ev'))},true);
  // compteur « Mes démarches » dans le menu (lu dans ce navigateur seulement, jamais envoyé)
  document.addEventListener('DOMContentLoaded',function(){try{var o=JSON.parse(localStorage.getItem('alc_suivi')||'{}'),k=Object.keys(o).length,c=document.getElementById('cnt');if(k&&c){c.textContent=k;c.hidden=false}}catch(x){}});
})();
