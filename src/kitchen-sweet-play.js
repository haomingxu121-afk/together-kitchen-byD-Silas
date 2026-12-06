(() => {
'use strict';
const R=window.KitchenSweetRecipes, key='together-kitchen.sweet-collection.v1';
const requests=[
 {id:'crisp',name:'下午茶的脆口',base:'cookie',goals:['黄油曲奇','香脆档','少甜'],score:s=>[s.base==='cookie',s.base==='cookie'&&s.texture===2,s.sweet===0]},
 {id:'cold',name:'辣菜后的清凉',base:'yogurt',goals:['酸奶碗或布丁','轻盈或嫩滑档','加一种鲜果'],score:s=>[['pudding','yogurt'].includes(s.base),['pudding','yogurt'].includes(s.base)&&s.texture===0,s.tops.some(k=>['strawberry','blueberry','mango'].includes(k))]},
 {id:'tea',name:'给咖啡配块浓巧',base:'brownie',goals:['布朗尼','湿软档','加杏仁碎'],score:s=>[s.base==='brownie',s.base==='brownie'&&s.texture===0,s.tops.includes('nuts')]}
];
let memory={seen:{},best:{},order:'',last:null};
function read(){
 try{const saved=JSON.parse(localStorage.getItem(key));if(saved && typeof saved==='object')memory={seen:saved.seen||{},best:saved.best||{},order:saved.order||'',last:saved.last||null};}catch{}
 return memory;
}
function write(data){memory=data;try{localStorage.setItem(key,JSON.stringify(data));}catch{}}
function record(spec){
 const s=R.clean(spec); if(!s)return;
 const data=read(), order=requests.find(r=>r.id===data.order);
 data.seen[s.base+'-'+s.texture]=true;
 if(order){
   const checks=order.score(s),stars=checks.filter(Boolean).length;
   data.best[order.id]=Math.max(Number(data.best[order.id])||0,stars);
   data.last={id:order.id,stars,checks}; data.order='';
 }
 write(data);
}
function stars(value){const n=Math.max(0,Math.min(3,Math.round(Number(value))||0));return '★'.repeat(n)+'☆'.repeat(3-n);}
function active(){
 const data=read(), order=requests.find(r=>r.id===data.order);
 if(order)return '<p class="ks-order-note"><b>看山的点单 · '+order.name+'</b> '+order.goals.join(' / ')+'<button type="button" data-ks-play="cancel">取消点单</button></p>';
 const last=requests.find(r=>r.id===data.last?.id);
 return last?'<p class="ks-order-note"><b>'+last.name+' '+stars(data.last.stars)+'</b> '+last.goals.map((g,i)=>(data.last.checks?.[i]?'✓ ':'○ ')+g).join(' / ')+'</p>':'';
}
function orders(){
 const data=read();
 return '<details class="ks-play-panel diy-dessert"><summary>看山的甜品点单</summary><div class="ks-orders">'+requests.map(o=>'<article><b>'+o.name+'</b><p>'+o.goals.join(' · ')+'</p><button type="button" data-do="nav" data-val="sweet" data-ks-order="'+o.id+'">去接单</button><small aria-label="历史星级">'+stars(data.best[o.id]||0)+'</small></article>').join('')+'</div></details>';
}
function album(){
 const {seen}=read();
 const rows=Object.entries(R.bases).map(([id,b])=>'<article><b>'+b.short+'</b><div>'+b.texture.map((t,i)=>{
   const done=seen[id+'-'+i]===true;
   return '<button type="button" data-do="nav" data-val="sweet" data-ks-collect="'+id+'" data-texture="'+i+'" class="ks-collect '+(done?'is-lit':'')+'" aria-label="'+b.short+' '+t+' '+(done?'已做':'未做')+'"><span>'+window.KitchenSweetStudio.sectionView({...R.fresh(id),texture:i})+'</span>'+t+'<small>'+(done?'已做':'未做')+'</small></button>';
 }).join('')+'</div></article>');
 const count=Object.entries(R.bases).reduce((total,[id,b])=>total+b.texture.filter((_,i)=>seen[id+'-'+i]).length,0);
 return '<details class="ks-play-panel"><summary>甜品图鉴 · '+count+' / 33</summary><div class="ks-collection">'+rows.join('')+'</div></details>';
}
document.addEventListener('click',event=>{
 const button=event.target.closest?.('[data-ks-order],[data-ks-collect],[data-ks-play]');if(!button)return;
 const data=read(), order=requests.find(r=>r.id===button.dataset.ksOrder);
 if(order){if(!window.KitchenSweetStudio.select(order.base,1))return;data.order=order.id;data.last=null;write(data);}
 else if(button.dataset.ksCollect)window.KitchenSweetStudio.select(button.dataset.ksCollect,Number(button.dataset.texture));
 else if(button.dataset.ksPlay==='cancel'){data.order='';data.last=null;write(data);button.closest('.ks-order-note')?.remove();}
},true);
window.KitchenSweetPlay={album,orders,active,record};
})();
