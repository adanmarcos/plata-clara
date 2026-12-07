(function(){
"use strict";
function safe(fn){try{fn()}catch(e){if(window.console)console.error(e)}}
var $=function(id){return document.getElementById(id)};
var CUR="S/";
var P='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">';
// Tasas y plazos típicos (aproximados). La persona puede cambiarlos.
var TYPES=[
  {id:"tarjeta",name:"Tarjeta de crédito",short:"Tarjeta",tea:80,months:0,color:"#e0475b",svg:P+'<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20M6 15h4"/></svg>'},
  {id:"prestamo",name:"Préstamo personal",short:"Préstamo",tea:35,months:24,color:"#2f6fdb",svg:P+'<path d="M3 10l9-6 9 6M5 10v8M9 10v8M15 10v8M19 10v8M3 21h18"/></svg>'},
  {id:"cuotas",name:"Compras en cuotas",short:"Cuotas",tea:45,months:12,color:"#f08a24",svg:P+'<path d="M6 7h12l-1 13H7z"/><path d="M9 7a3 3 0 0 1 6 0"/></svg>'},
  {id:"carro",name:"Crédito vehicular",short:"Carro",tea:14,months:48,color:"#8a4fd6",svg:P+'<path d="M5 16V11l2-5h10l2 5v5M3 16h18v3H3zM7 19v1M17 19v1"/><circle cx="7.5" cy="13.5" r=".8"/><circle cx="16.5" cy="13.5" r=".8"/></svg>'},
  {id:"casa",name:"Crédito hipotecario",short:"Casa",tea:9,months:240,color:"#14996b",svg:P+'<path d="M3 11l9-7 9 7M5 10v10h14V10M10 20v-5h4v5"/></svg>'},
  {id:"otro",name:"Otra deuda",short:"Otra",tea:40,months:12,color:"#6b7a75",svg:P+'<circle cx="12" cy="12" r="9"/><path d="M12 7v10M9 9.5c0-1.4 1.3-2 3-2s3 .7 3 2-1.3 1.8-3 2.3-3 .9-3 2.3 1.3 2 3 2 3-.6 3-2"/></svg>'}
];
function T(id){for(var i=0;i<TYPES.length;i++)if(TYPES[i].id===id)return TYPES[i];return TYPES[5]}
var EXAMPLE=[{type:"tarjeta",balance:4500},{type:"prestamo",balance:8000},{type:"cuotas",balance:1200}];
var debts=[],budget=0,budgetTouched=false,isExample=true,uid=0;

function mk(type,balance){var t=T(type);return{id:++uid,type:type,balance:balance||0,tea:t.tea,min:null}}
function money(n){return CUR+" "+Math.round(n).toLocaleString("es-PE")}
function monthsText(m){if(m<12)return m+(m===1?" mes":" meses");var y=Math.floor(m/12),r=m%12;return y+(y===1?" año":" años")+(r?" y "+r+(r===1?" mes":" meses"):"")}
function dateIn(m,short){var d=new Date();d.setMonth(d.getMonth()+m);return d.toLocaleDateString("es-PE",short?{month:"short",year:"numeric"}:{month:"long",year:"numeric"})}
function cap(s){return s.charAt(0).toUpperCase()+s.slice(1)}
function label(d){var same=debts.filter(function(x){return x.type===d.type});var n=T(d.type).name;return same.length>1?n+" "+(same.indexOf(d)+1):n}
function monthlyRate(tea){return Math.pow(1+Math.max(0,tea)/100,1/12)-1}
// Mínimo estimado si la persona no lo sabe
function estMin(d){
  if(d.min!=null&&d.min>0)return d.min;
  var t=T(d.type),r=monthlyRate(d.tea);
  if(!t.months)return Math.max(Math.round(d.balance*0.05),Math.round(d.balance*r)+20,30);
  if(r===0)return Math.ceil(d.balance/t.months);
  return Math.ceil(d.balance*r/(1-Math.pow(1+r,-t.months)));
}

function simulate(list,pay,order){
  var ds=list.map(function(d){return{ref:d,bal:d.balance,r:monthlyRate(d.tea),min:d.minE,paidAt:0,interest:0}});
  var tot=0,m=0;
  while(ds.some(function(d){return d.bal>0.005})&&m<600){
    m++;
    ds.forEach(function(d){if(d.bal>0){var it=d.bal*d.r;d.bal+=it;d.interest+=it;tot+=it}});
    var left=pay;
    ds.forEach(function(d){if(d.bal>0){var p=Math.min(d.min,d.bal);d.bal-=p;left-=p}});
    var act=ds.filter(function(d){return d.bal>0.005});
    act.sort(order==="a"?function(x,y){return y.r-x.r||x.bal-y.bal}:function(x,y){return x.bal-y.bal||y.r-x.r});
    for(var k=0;k<act.length&&left>0.005;k++){var q=Math.min(left,act[k].bal);act[k].bal-=q;left-=q}
    ds.forEach(function(d){if(d.bal<=0.005&&!d.paidAt){d.bal=0;d.paidAt=m}});
  }
  return{months:m,interest:tot,done:!ds.some(function(d){return d.bal>0.005}),ds:ds};
}

function renderTypes(){
  var box=$("types");box.innerHTML="";
  TYPES.forEach(function(t){
    var b=document.createElement("button");b.type="button";b.className="type";
    b.innerHTML='<span class="plus">+</span><span class="ico" style="background:'+t.color+'">'+t.svg+'</span>';
    b.appendChild(document.createTextNode(t.short));
    b.addEventListener("click",function(){
      if(isExample){debts=[];isExample=false;$("example").hidden=true;budgetTouched=false}
      var d=mk(t.id,0);debts.push(d);renderDebts();calc();
      var inp=document.querySelector('[data-id="'+d.id+'"] .amt input');if(inp){inp.focus();inp.scrollIntoView({block:"center",behavior:"smooth"})}
    });
    box.appendChild(b);
  });
}

function renderDebts(){
  var box=$("debts");box.innerHTML="";$("noDebts").hidden=debts.length>0;
  debts.forEach(function(d){
    var t=T(d.type),row=document.createElement("div");row.className="debt";row.setAttribute("data-id",d.id);
    row.innerHTML='<span class="ico sm" style="background:'+t.color+'">'+t.svg+'</span>'+
      '<div><div class="t"></div><label class="amt"><span>'+CUR+'</span><input type="number" inputmode="numeric" min="0" step="50" placeholder="0" aria-label="Cuánto debes"></label></div>'+
      '<button type="button" class="del" aria-label="Quitar">×</button>'+
      '<details class="more"><summary></summary><div class="two"><label>Tasa anual (TEA %)<input type="number" inputmode="decimal" min="0" step="0.5" data-k="tea"></label><label>Pago mínimo al mes<input type="number" inputmode="numeric" min="0" step="10" data-k="min" placeholder="Calculado"></label></div></details>';
    row.querySelector(".t").textContent=label(d);
    var amt=row.querySelector(".amt input");amt.value=d.balance||"";
    amt.addEventListener("input",function(){d.balance=parseFloat(amt.value)||0;markOwn();calc();sum()});
    var sm=row.querySelector("summary");
    function sum(){sm.innerHTML="";sm.appendChild(document.createTextNode("Tasa "+d.tea+"% al año"+(d.min?" · mínimo "+money(d.min):" (típica)")+" · "));var u=document.createElement("u");u.textContent="Cambiar";sm.appendChild(u)}
    sum();
    row.querySelectorAll(".more input").forEach(function(inp){
      var k=inp.getAttribute("data-k");inp.value=d[k]==null?"":d[k];
      inp.addEventListener("input",function(){var v=parseFloat(inp.value);d[k]=k==="min"?(v>0?v:null):(isNaN(v)?0:v);markOwn();sum();calc()});
    });
    row.querySelector(".del").addEventListener("click",function(){debts=debts.filter(function(x){return x!==d});markOwn();renderDebts();calc()});
    box.appendChild(row);
  });
}
function markOwn(){if(isExample){isExample=false;$("example").hidden=true}}

function setBudget(v,fromUser){budget=Math.max(0,Math.round(v));if(fromUser)budgetTouched=true;$("budget").value=budget;$("budgetR").value=budget}
function showError(msg){$("error").textContent=msg;$("error").hidden=false;$("out").hidden=true;$("barTxt").textContent=msg.length>40?"Revisa tus datos":msg}

function calc(){
  var list=debts.filter(function(d){return d.balance>0});
  list.forEach(function(d){d.minE=estMin(d)});
  var minSum=list.reduce(function(s,d){return s+d.minE},0),total=list.reduce(function(s,d){return s+d.balance},0);
  var lo=Math.ceil(minSum/10)*10,hi=Math.max(lo+100,Math.ceil(Math.max(minSum*3,total/6)/100)*100);
  var r=$("budgetR");r.min=Math.min(lo,hi);r.max=hi;
  if(!budgetTouched)setBudget(Math.ceil(minSum*1.4/10)*10);else $("budgetR").value=budget;
  $("rMin").textContent="Mínimo "+money(lo);$("rMax").textContent=money(hi);
  $("minHint").textContent=list.length?(budget>minSum?"Pagas los mínimos ("+money(minSum)+") y te quedan "+money(budget-minSum)+" para adelantar.":"Con esto solo cubres los mínimos ("+money(minSum)+")."):"";
  if(!list.length){showError("Escribe cuánto debes en al menos una deuda.");return}
  if(budget<minSum){showError("Con "+money(budget)+" al mes no alcanzas a cubrir los mínimos ("+money(minSum)+"). Habla con tu banco para reprogramar antes de caer en mora.");return}
  var A=simulate(list,budget,"a"),B=simulate(list,budget,"b");
  if(!A.done){showError("Con ese pago la deuda casi no baja: los intereses se comen el pago. Sube el monto mensual.");return}
  $("error").hidden=true;$("out").hidden=false;
  $("freeDate").textContent=cap(dateIn(A.months));
  $("freeIn").textContent="en "+monthsText(A.months)+" pagando "+money(budget)+" al mes";
  var top=list.slice().sort(function(x,y){return y.tea-x.tea||x.balance-y.balance})[0],tt=T(top.type);
  $("firstIco").style.background=tt.color;$("firstIco").innerHTML=tt.svg;
  $("firstName").textContent=label(top);
  $("firstWhy").textContent=list.length>1?"Es la más cara ("+top.tea+"% al año). Paga el mínimo en las demás y lo que sobre, aquí.":"Es tu única deuda: ponle todo lo que puedas.";
  var tl=$("timeline");tl.innerHTML="";
  A.ds.slice().sort(function(x,y){return x.paidAt-y.paidAt}).forEach(function(d){
    var t=T(d.ref.type),row=document.createElement("div");row.className="tl";
    row.innerHTML='<span class="ico sm" style="background:'+t.color+'">'+t.svg+'</span><div><div class="nm"><span></span><small></small></div><div class="track"><i style="width:'+Math.max(4,d.paidAt/A.months*100).toFixed(1)+'%;background:'+t.color+'"></i></div></div>';
    row.querySelector(".nm span").textContent=label(d.ref);
    row.querySelector(".nm small").textContent="✓ "+dateIn(d.paidAt,true);
    tl.appendChild(row);
  });
  var diff=B.interest-A.interest;
  $("save").textContent=diff>=1?money(diff):"Igual";
  $("saveTxt").textContent=diff>=1?"te ahorras vs. pagar la más chica primero":"cualquier orden te da casi lo mismo";
  $("interest").textContent=money(A.interest);
  $("barTxt").textContent="Libre en "+dateIn(A.months,true)+" · primero: "+label(top);
  LAST={months:A.months,top:top,diff:diff,ds:A.ds.slice().sort(function(x,y){return x.paidAt-y.paidAt})};
}

// ---------- Imagen para compartir ----------
var LAST=null,TIKTOK="https://www.tiktok.com/@plata_clara70";
var SITE=(/^https:/.test(location.protocol)&&!/claude/.test(location.host))?location.href.split("#")[0]:"https://adanmarcos.github.io/plata-clara/";
function shareText(){
  return "Ya sé cuándo salgo de mis deudas: "+dateIn(LAST.months)+" 💪\nCalcula las tuyas gratis: "+SITE+"\n\nSigue a Plata Clara en TikTok para más tips de plata: "+TIKTOK;
}
function loadIcon(t){return new Promise(function(res){var im=new Image();im.onload=function(){res(im)};im.onerror=function(){res(null)};im.src="data:image/svg+xml,"+encodeURIComponent(t.svg.replace('stroke="currentColor"','stroke="#ffffff"').replace("<svg ",'<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" '))})}
function rr(c,x,y,w,h,r){c.beginPath();c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath()}
function fitText(c,txt,max,size,weight){do{c.font=weight+" "+size+"px system-ui,-apple-system,Segoe UI,Roboto,Arial,sans-serif";size-=2}while(c.measureText(txt).width>max&&size>20);return txt}
function makeImage(){
  var ds=LAST.ds.slice(0,5),types=ds.map(function(d){return T(d.ref.type)});
  return Promise.all(types.map(loadIcon)).then(function(icons){
    var W=1080,H=1350,cv=document.createElement("canvas");cv.width=W;cv.height=H;var c=cv.getContext("2d");
    c.fillStyle="#0f5c4a";c.fillRect(0,0,W,H);
    c.fillStyle="#13705a";c.beginPath();c.arc(W-60,120,260,0,7);c.fill();
    rr(c,80,80,92,72,18);c.fillStyle="#ffd34d";c.fill();
    c.fillStyle="#0f5c4a";c.font="800 44px system-ui,Arial,sans-serif";c.textAlign="center";c.fillText("S/",126,132);
    c.textAlign="left";c.fillStyle="#fff";c.font="800 48px system-ui,Arial,sans-serif";c.fillText("Plata Clara",194,134);
    c.fillStyle="#cfe7dd";c.font="500 44px system-ui,Arial,sans-serif";c.fillText("Quedo libre de deudas en",80,280);
    c.fillStyle="#ffd34d";fitText(c,cap(dateIn(LAST.months)),920,124,"800");c.fillText(cap(dateIn(LAST.months)),76,410);
    c.fillStyle="#cfe7dd";c.font="500 38px system-ui,Arial,sans-serif";c.fillText("en "+monthsText(LAST.months),80,470);
    rr(c,60,530,W-120,ds.length*112+110,36);c.fillStyle="#ffffff";c.fill();
    c.fillStyle="#5b6964";c.font="700 32px system-ui,Arial,sans-serif";c.fillText("Mi orden de pago",110,600);
    ds.forEach(function(d,i){
      var y=640+i*112,t=types[i];
      rr(c,110,y,80,80,20);c.fillStyle=t.color;c.fill();
      if(icons[i])c.drawImage(icons[i],126,y+16,48,48);
      c.fillStyle="#14201c";fitText(c,(i+1)+". "+label(d.ref),560,40,"700");c.fillText((i+1)+". "+label(d.ref),214,y+38);
      c.fillStyle="#5b6964";c.font="600 32px system-ui,Arial,sans-serif";c.textAlign="right";c.fillText("✓ "+dateIn(d.paidAt,true),W-110,y+38);c.textAlign="left";
      rr(c,214,y+56,W-324,16,8);c.fillStyle="#eef5f1";c.fill();
      rr(c,214,y+56,Math.max(24,(W-324)*d.paidAt/LAST.months),16,8);c.fillStyle=t.color;c.fill();
    });
    var by=530+ds.length*112+140;
    if(LAST.diff>=1){rr(c,60,by,W-120,120,30);c.fillStyle="#ffd34d";c.fill();c.fillStyle="#14201c";fitText(c,"Me ahorro "+money(LAST.diff)+" en intereses",880,50,"800");c.textAlign="center";c.fillText("Me ahorro "+money(LAST.diff)+" en intereses",W/2,by+76);c.textAlign="left";by+=150}
    c.textAlign="center";c.fillStyle="#fff";c.font="800 46px system-ui,Arial,sans-serif";c.fillText("Calcula las tuyas gratis",W/2,H-150);
    c.fillStyle="#cfe7dd";c.font="600 36px system-ui,Arial,sans-serif";c.fillText("Síguenos en TikTok  @plata_clara70",W/2,H-90);
    return new Promise(function(res){cv.toBlob(function(b){res(b)},"image/png")});
  });
}
function openSheet(blob){
  var url=URL.createObjectURL(blob),s=$("sheet");
  $("sheetImg").src=url;$("sheetDl").href=url;
  $("sheetWa").href="https://wa.me/?text="+encodeURIComponent(shareText());
  s.hidden=false;
}
function onShare(){
  if(!LAST)return;var b=$("wa");b.disabled=true;var old=b.lastChild.textContent;b.lastChild.textContent="Preparando imagen…";
  makeImage().then(function(blob){
    var file=new File([blob],"mi-plan-plata-clara.png",{type:"image/png"});
    if(navigator.canShare&&navigator.canShare({files:[file]})){
      return navigator.share({files:[file],text:shareText()}).catch(function(e){if(e&&e.name!=="AbortError")openSheet(blob)});
    }
    openSheet(blob);
  }).catch(function(){$("sheetWa").href="https://wa.me/?text="+encodeURIComponent(shareText());window.location.href=$("sheetWa").href})
  .then(function(){b.disabled=false;b.lastChild.textContent=old});
}

function init(){
  debts=EXAMPLE.map(function(e){return mk(e.type,e.balance)});
  renderTypes();renderDebts();
  $("clear").addEventListener("click",function(){debts=[];isExample=false;budgetTouched=false;$("example").hidden=true;renderDebts();calc();$("types").scrollIntoView({block:"center",behavior:"smooth"})});
  $("budget").addEventListener("input",function(){budget=parseFloat($("budget").value)||0;budgetTouched=true;$("budgetR").value=budget;markOwn();calc()});
  $("budgetR").addEventListener("input",function(){setBudget(parseFloat($("budgetR").value)||0,true);markOwn();calc()});
  $("wa").addEventListener("click",function(){safe(onShare)});
  $("sheetClose").addEventListener("click",function(){$("sheet").hidden=true});
  $("sheet").addEventListener("click",function(e){if(e.target===$("sheet"))$("sheet").hidden=true});
  calc();
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",function(){safe(init)});else safe(init);
})();
