// Отметка „+ Планер“: чете продукта в браузъра на човека (магазините не блокират него) и го праща в планера.
export function bookmarkletHref(appUrl) {
  const code = `(()=>{var d={u:location.href.split('#')[0],n:'',p:null,c:'',i:'',s:location.hostname.replace(/^www\\./,''),t:''};
var f=function(x){if(!x||typeof x!=='object')return null;if(Array.isArray(x)){for(var k=0;k<x.length;k++){var r=f(x[k]);if(r)return r}return null}var ty=x['@type'];if(ty==='Product'||(Array.isArray(ty)&&ty.indexOf('Product')>=0))return x;return x['@graph']?f(x['@graph']):null};
document.querySelectorAll('script[type="application/ld+json"]').forEach(function(s){try{var p=f(JSON.parse(s.textContent));if(p){d.n=d.n||p.name||'';var o=Array.isArray(p.offers)?p.offers[0]:p.offers;if(o&&d.p==null){d.p=parseFloat(o.price||o.lowPrice)||null;d.c=o.priceCurrency||''}var im=Array.isArray(p.image)?p.image[0]:p.image;d.i=d.i||(typeof im==='string'?im:(im&&im.url)||'')}}catch(e){}});
var m=function(k){var e=document.querySelector('meta[property="'+k+'"],meta[name="'+k+'"]');return e?e.content:''};
d.n=d.n||m('og:title')||document.title;d.i=d.i||m('og:image');if(d.p==null)d.p=parseFloat(m('product:price:amount'))||null;
var tx=document.body.innerText,ix=tx.search(/Размери на продукта|Размери|Dimensions/i);d.t=(ix>=0?tx.slice(ix,ix+1500):'')+' '+document.title;
if(d.p==null){var pm=tx.match(/(\\d[\\d .,]*)\\s*(€|лв)/);if(pm)d.t+=' '+pm[0]}
window.open('${appUrl}#/add/'+encodeURIComponent(JSON.stringify(d)),'_blank')})()`;
  return 'javascript:' + encodeURIComponent(code.replace(/\n/g, ''));
}
