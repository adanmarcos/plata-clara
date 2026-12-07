(function(){
"use strict";
function safe(fn){try{fn()}catch(e){if(window.console)console.error(e)}}
var $=function(id){return document.getElementById(id)};
var EXAMPLE=[
  {name:"Tarjeta de crédito",balance:4500,tea:85,min:250},
  {name:"Préstamo personal",balance:8000,tea:32,min:420},
  {name:"Compra en cuotas",balance:1200,tea:45,min:150}
];
var debts=EXAMPLE.map(function(d){return Object.assign({},d)});
var edited=false;

function cur(){return $("moneda").value}
function money(n){return cur()+"\u00a0"+Math.round(n).toLocaleString("es-PE")}
function monthsText(m){
  if(m===1)return"1 mes";
  if(m<12)return m+" meses";
  var y=Math.floor(m/12),r=m%12;
  return y+(y===1?" año":" años")+(r?" y "+r+(r===1?" mes":" meses"):"");
}
function payoffDate(m){
  var d=new Date();d.setMonth(d.getMonth()+m);
  return d.toLocaleDateString("es-PE",{month:"long",year:"numeric"});
}

// Simula mes a mes. order: "avalanche" | "snowball"
function simulate(list,budget,order){
  var ds=list.map(function(d,i){return{i:i,name:d.name,bal:d.balance,r:Math.pow(1+d.tea/100,1/12)-1,min:d.min,paidAt:0,interest:0}});
  var totalInt=0,month=0,series=[ds.reduce(function(s,d){return s+d.bal},0)];
  while(ds.some(function(d){return d.bal>0.005})&&month<600){
    month++;
    ds.forEach(function(d){if(d.bal>0){var it=d.bal*d.r;d.bal+=it;d.interest+=it;totalInt+=it}});
    var left=budget;
    ds.forEach(function(d){if(d.bal>0){var p=Math.min(d.min,d.bal);d.bal-=p;left-=p}});
    var active=ds.filter(function(d){return d.bal>0.005});
    active.sort(order==="avalanche"?function(a,b){return b.r-a.r||a.bal-b.bal}:function(a,b){return a.bal-b.bal||b.r-a.r});
    for(var k=0;k<active.length&&left>0.005;k++){var p2=Math.min(left,active[k].bal);active[k].bal-=p2;left-=p2}
    ds.forEach(function(d){if(d.bal<=0.005&&!d.paidAt){d.bal=0;d.paidAt=month}});
    series.push(ds.reduce(function(s,d){return s+d.bal},0));
  }
  var done=!ds.some(function(d){return d.bal>0.005});
  return{months:month,interest:totalInt,done:done,debts:ds,series:series};
}

function renderDebts(){
  var box=$("debts");box.innerHTML="";
  debts.forEach(function(d,i){
    var row=document.createElement("div");row.className="debt";
    row.innerHTML='<div class="name"><input aria-label="Nombre de la deuda" data-k="name" maxlength="40"><button type="button" class="del" aria-label="Quitar deuda">×</button></div>'+
      '<label>Debes<input type="number" inputmode="decimal" min="0" step="50" data-k="balance"></label>'+
      '<label>TEA anual %<input type="number" inputmode="decimal" min="0" step="0.1" data-k="tea"></label>'+
      '<label>Mínimo al mes<input type="number" inputmode="decimal" min="0" step="10" data-k="min"></label>';
    row.querySelectorAll("input").forEach(function(inp){
      var k=inp.getAttribute("data-k");inp.value=d[k];
      inp.addEventListener("input",function(){d[k]=k==="name"?inp.value:parseFloat(inp.value)||0;markEdited();calc()});
    });
    var del=row.querySelector(".del");del.disabled=debts.length<2;
    del.addEventListener("click",function(){debts.splice(i,1);markEdited();renderDebts();calc()});
    box.appendChild(row);
  });
}
function markEdited(){if(!edited){edited=true;$("exampleNote").hidden=true}}

function showError(msg){$("error").textContent=msg;$("error").hidden=false;$("out").style.opacity=".35";$("barTxt").textContent="Revisa tus datos"}
function clearError(){$("error").hidden=true;$("out").style.opacity=""}

function calc(){
  $("symB").textContent=cur();
  var list=debts.filter(function(d){return d.balance>0}).map(function(d,i){return{name:(d.name||"").trim()||"Deuda "+(i+1),balance:d.balance,tea:Math.max(0,d.tea),min:Math.max(0,d.min)}});
  var budget=parseFloat($("budget").value)||0;
  var minSum=list.reduce(function(s,d){return s+d.min},0);
  $("minHint").textContent=list.length?"La suma de tus pagos mínimos es "+money(minSum)+(budget>minSum?". Te sobran "+money(budget-minSum)+" para adelantar.":"."):"";
  if(!list.length){showError("Agrega al menos una deuda con saldo.");return}
  if(budget<=0){showError("Escribe cuánto puedes pagar al mes.");return}
  if(budget<minSum){showError("Tu pago mensual ("+money(budget)+") no alcanza para cubrir los mínimos ("+money(minSum)+"). Habla con tu banco para reprogramar antes de caer en mora.");return}
  var A=simulate(list,budget,"avalanche"),B=simulate(list,budget,"snowball");
  if(!A.done){showError("Con ese pago la deuda casi no baja: los intereses se comen el pago. Sube el monto mensual para ver un plan.");return}
  clearError();
  var ord=A.debts.slice().sort(function(a,b){return a.paidAt-b.paidAt});
  var top=list.slice().sort(function(a,b){return b.tea-a.tea||a.balance-b.balance})[0];
  $("firstName").textContent=top.name;
  $("firstWhy").textContent="Tiene la tasa más alta ("+top.tea+"% anual). Paga el mínimo en las demás y todo lo extra ponlo aquí.";
  $("months").textContent=monthsText(A.months);
  $("barTxt").textContent="Paga primero: "+top.name+" · libre en "+monthsText(A.months);
  $("interest").textContent=money(A.interest);
  var diff=B.interest-A.interest;
  $("save").textContent=diff>=1?"Te ahorras "+money(diff)+" de intereses frente al método bola de nieve"+(B.months>A.months?" y terminas "+(B.months-A.months)+(B.months-A.months===1?" mes":" meses")+" antes":"")+".":
    "En tu caso los dos métodos dan casi lo mismo: elige el que te motive más.";
  var ol=$("order");ol.innerHTML="";
  ord.forEach(function(d){var li=document.createElement("li");li.textContent=d.name;var s=document.createElement("span");s.textContent="La terminas en "+payoffDate(d.paidAt)+" · intereses: "+money(d.interest);li.appendChild(s);ol.appendChild(li)});
  drawChart(A.series,B.series);
}

function drawChart(a,b){
  var box=$("chart"),W=box.clientWidth||300,H=box.clientHeight||170,pl=6,pr=6,pt=10,pb=20;
  var n=Math.max(a.length,b.length)-1||1,max=Math.max(a[0],b[0])||1;
  function path(s){return s.map(function(v,i){return(i?"L":"M")+(pl+(W-pl-pr)*i/n).toFixed(1)+","+(pt+(H-pt-pb)*(1-v/max)).toFixed(1)}).join("")}
  var css=getComputedStyle(document.documentElement);
  box.innerHTML='<svg viewBox="0 0 '+W+' '+H+'" role="img" aria-label="Saldo total por mes"><line x1="'+pl+'" x2="'+(W-pr)+'" y1="'+(H-pb)+'" y2="'+(H-pb)+'" stroke="'+css.getPropertyValue("--line")+'"/>'+
    '<path d="'+path(b)+'" fill="none" stroke="'+css.getPropertyValue("--b")+'" stroke-width="2" stroke-dasharray="5 4"/>'+
    '<path d="'+path(a)+'" fill="none" stroke="'+css.getPropertyValue("--green2")+'" stroke-width="3"/>'+
    '<text x="'+pl+'" y="'+(H-4)+'" font-size="11" fill="'+css.getPropertyValue("--mute")+'">Hoy</text>'+
    '<text x="'+(W-pr)+'" y="'+(H-4)+'" font-size="11" text-anchor="end" fill="'+css.getPropertyValue("--mute")+'">Mes '+n+'</text></svg>';
}

function init(){
  renderDebts();
  $("add").addEventListener("click",function(){debts.push({name:"",balance:0,tea:0,min:0});markEdited();renderDebts();calc();var ins=$("debts").querySelectorAll(".debt:last-child input");if(ins[0])ins[0].focus()});
  $("budget").addEventListener("input",function(){markEdited();calc()});
  $("moneda").addEventListener("change",calc);
  var t;window.addEventListener("resize",function(){clearTimeout(t);t=setTimeout(function(){safe(calc)},150)});
  calc();
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",function(){safe(init)});else safe(init);
})();
