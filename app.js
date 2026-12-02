/* الدرافت سيرفي — حساب كمية الشحنة (عام لأي مركب) */
(function(){
"use strict";

var SIDES = [
  {key:"initial", num:"٢", title:"القراءة الأولى — قبل التحميل"},
  {key:"final",   num:"٣", title:"القراءة النهائية — بعد التحميل"}
];
var DRAFT_ROWS = [["f","غاطس المقدمة"],["m","غاطس المنتصف"],["a","غاطس المؤخرة"]];
var HYDRO = [
  ["disp","الإزاحة من الجدول (طن)"],
  ["tpc","طن لكل سم غمر (طن/سم)"],
  ["lcf","مركز الطفو من منتصف المركب (م) — (+ خلف / - أمام)"],
  ["mctP","عزم تغيير الميل لكل سم عند غاطس زائد ٠٫٥ م (طن.م/سم)"],
  ["mctM","عزم تغيير الميل لكل سم عند غاطس ناقص ٠٫٥ م (طن.م/سم)"],
  ["dens","كثافة ماء الميناء (هيدرومتر)"]
];
var DEDS = [
  ["ballast","مياه الصابورة (طن)"],
  ["fo","وقود ثقيل (طن)"],
  ["do","ديزل (طن)"],
  ["fw","مياه عذبة (طن)"],
  ["other","أخرى (طن)"]
];
var SHIP_FIELDS = ["shipName","voyageInfo","lbp","lightship","dF","dA","constant"];

function el(tag, cls, html){ var e=document.createElement(tag); if(cls)e.className=cls; if(html!=null)e.innerHTML=html; return e; }
function num(id){ var v=parseFloat((document.getElementById(id)||{}).value); return isNaN(v)?null:v; }
function fmt(x, d){ if(x==null||isNaN(x)) return "—"; return x.toLocaleString("ar-EG",{minimumFractionDigits:d, maximumFractionDigits:d,useGrouping:false}); }

/* Build survey blocks */
var wrap = document.getElementById("surveyBlocks");
SIDES.forEach(function(side){
  var card = el("section","card");
  card.appendChild(el("h2",null,'<span class="n">'+side.num+'</span>'+side.title));
  // drafts table
  var t = el("table","draft-table");
  t.innerHTML = "<tr><th>نقطة القياس</th><th>يمين</th><th>شمال</th><th>المتوسط</th></tr>";
  DRAFT_ROWS.forEach(function(r){
    var tr = el("tr");
    tr.innerHTML = '<td class="lbl">'+r[1]+' (م)</td>'+
      '<td><input type="number" step="any" inputmode="decimal" id="'+side.key+'_'+r[0]+'P"></td>'+
      '<td><input type="number" step="any" inputmode="decimal" id="'+side.key+'_'+r[0]+'S"></td>'+
      '<td class="avg" id="'+side.key+'_'+r[0]+'Avg">—</td>';
    t.appendChild(tr);
  });
  card.appendChild(t);
  // hydro
  card.appendChild(el("h2",null,'<span class="n">⚓</span>من الجداول الهيدروستاتيكية عند الغاطس الربعي')).style.marginTop="14px";
  var g1 = el("div","grid");
  HYDRO.forEach(function(h){
    var f=el("div","field");
    f.innerHTML='<label>'+h[1]+'</label><input type="number" step="any" inputmode="decimal" id="'+side.key+'_'+h[0]+'">';
    g1.appendChild(f);
  });
  card.appendChild(g1);
  // deductibles
  card.appendChild(el("h2",null,'<span class="n">🛢</span>الخصومات — من قياس الخزانات')).style.marginTop="14px";
  var g2 = el("div","grid three");
  DEDS.forEach(function(d){
    var f=el("div","field");
    f.innerHTML='<label>'+d[1]+'</label><input type="number" step="any" inputmode="decimal" id="'+side.key+'_'+d[0]+'">';
    g2.appendChild(f);
  });
  card.appendChild(g2);
  wrap.appendChild(card);
});

function meanDraft(side,pos){
  var p=num(side+"_"+pos+"P"), s=num(side+"_"+pos+"S");
  if(p==null&&s==null) return null;
  if(p==null) return s; if(s==null) return p;
  return (p+s)/2;
}

function computeSide(side, ship){
  var mF=meanDraft(side,"f"), mM=meanDraft(side,"m"), mA=meanDraft(side,"a");
  document.getElementById(side+"_fAvg").textContent = fmt(mF,3);
  document.getElementById(side+"_mAvg").textContent = fmt(mM,3);
  document.getElementById(side+"_aAvg").textContent = fmt(mA,3);
  if(mF==null||mM==null||mA==null) return {ok:false, reason:"أكمل قراءات الغاطس الستة في "+(side==="initial"?"القراءة الأولى":"القراءة النهائية")};
  var disp=num(side+"_disp"), tpc=num(side+"_tpc"), lcf=num(side+"_lcf"),
      mctP=num(side+"_mctP"), mctM=num(side+"_mctM"), dens=num(side+"_dens");
  var missing=[];
  if(disp==null)missing.push("الإزاحة"); if(tpc==null)missing.push("طن لكل سم غمر");
  if(lcf==null)missing.push("مركز الطفو"); if(mctP==null||mctM==null)missing.push("عزم تغيير الميل");
  if(dens==null)missing.push("الكثافة");
  if(missing.length) return {ok:false, reason:"ناقص في "+(side==="initial"?"القراءة الأولى":"القراءة النهائية")+": "+missing.join("، ")};
  var lbm = ship.lbp - (ship.dF||0) - (ship.dA||0);
  var trim = mA - mF;
  var cF = mF - trim*(ship.dF||0)/lbm;
  var cA = mA + trim*(ship.dA||0)/lbm;
  var qm = (cF + 6*mM + cA)/8;
  var trueTrim = cA - cF;
  var corr1 = -lcf*tpc*trueTrim*100/ship.lbp;
  var corr2 = Math.pow(trueTrim,2)*50*(mctP-mctM)/ship.lbp;
  var densCorr = disp*(dens-1.025)/1.025;
  var corrDisp = disp + corr1 + corr2 + densCorr;
  var ded = 0, dedVals={};
  DEDS.forEach(function(d){ var v=num(side+"_"+d[0])||0; dedVals[d[0]]=v; ded+=v; });
  return {ok:true, mF:mF,mM:mM,mA:mA,trim:trim,cF:cF,cM:mM,cA:cA,qm:qm,trueTrim:trueTrim,
    disp:disp,tpc:tpc,lcf:lcf,dens:dens,corr1:corr1,corr2:corr2,densCorr:densCorr,
    corrDisp:corrDisp, ded:ded, dedVals:dedVals, net:corrDisp-ded};
}

function readShip(){
  var s={ shipName:(document.getElementById("shipName").value||"").trim(),
          voyageInfo:(document.getElementById("voyageInfo").value||"").trim(),
          lbp:num("lbp"), lightship:num("lightship"), dF:num("dF"), dA:num("dA"), constant:num("constant") };
  return s;
}

function toast(msg){
  var t=document.getElementById("toast");
  t.textContent=msg; t.style.display="block";
  clearTimeout(t._h); t._h=setTimeout(function(){t.style.display="none";},2600);
}

var lastResult=null;

document.getElementById("calcBtn").addEventListener("click", function(){
  var ship=readShip();
  if(ship.lbp==null||ship.lbp<=0){ toast("اكتب الطول بين العمودين الأول"); return; }
  var ini=computeSide("initial",ship); if(!ini.ok){ toast(ini.reason); return; }
  var fin=computeSide("final",ship);   if(!fin.ok){ toast(fin.reason); return; }
  var cargo = fin.net - ini.net;
  lastResult = {ship:ship, ini:ini, fin:fin, cargo:cargo};
  document.getElementById("cargoVal").textContent = fmt(cargo,1);
  var rows=[
    ["متوسط غاطس المقدمة (م)", fmt(ini.mF,3), fmt(fin.mF,3)],
    ["متوسط غاطس المنتصف (م)", fmt(ini.mM,3), fmt(fin.mM,3)],
    ["متوسط غاطس المؤخرة (م)", fmt(ini.mA,3), fmt(fin.mA,3)],
    ["الميل الظاهري (م)", fmt(ini.trim,3), fmt(fin.trim,3)],
    ["الغاطس الربعي (م)", fmt(ini.qm,3), fmt(fin.qm,3)],
    ["الميل الحقيقي (م)", fmt(ini.trueTrim,3), fmt(fin.trueTrim,3)],
    ["الإزاحة من الجدول (طن)", fmt(ini.disp,1), fmt(fin.disp,1)],
    ["تصحيح الميل الأول (طن)", fmt(ini.corr1,1), fmt(fin.corr1,1)],
    ["تصحيح الميل الثاني — نيموتو (طن)", fmt(ini.corr2,1), fmt(fin.corr2,1)],
    ["تصحيح الكثافة (طن)", fmt(ini.densCorr,1), fmt(fin.densCorr,1)],
    ["الإزاحة المصححة (طن)", fmt(ini.corrDisp,1), fmt(fin.corrDisp,1),"hl"],
    ["مجموع الخصومات (طن)", fmt(ini.ded,1), fmt(fin.ded,1)],
    ["صافي الإزاحة (طن)", fmt(ini.net,1), fmt(fin.net,1),"tot"]
  ];
  var html='<tr><th>البند</th><th>قبل التحميل</th><th>بعد التحميل</th></tr>';
  rows.forEach(function(r){
    html+='<tr'+(r[3]?' class="'+r[3]+'"':'')+'><td class="l">'+r[0]+'</td><td>'+r[1]+'</td><td>'+r[2]+'</td></tr>';
  });
  html+='<tr class="tot"><td class="l">كمية الشحنة (طن)</td><td colspan="2">'+fmt(cargo,1)+'</td></tr>';
  document.getElementById("resTable").innerHTML=html;
  document.getElementById("results").style.display="block";
  document.getElementById("results").scrollIntoView({behavior:"smooth"});
});

document.getElementById("excelBtn").addEventListener("click", function(){
  if(!lastResult){ toast("احسب الأول وبعدين صدّر"); return; }
  var R=lastResult, ship=R.ship, ini=R.ini, fin=R.fin;
  function dedRow(v, lbl){ return [lbl, v.ballast??v]; }
  var aoa=[
    ["حساب كمية الشحنة بطريقة الدرافت سيرفي"],
    ["سيسكو ترانس"],
    [],
    ["اسم المركب", ship.shipName||"", "الميناء / التاريخ", ship.voyageInfo||""],
    ["الطول بين العمودين (م)", ship.lbp, "مسافة علامة المقدمة (م)", ship.dF||0],
    ["مسافة علامة المؤخرة (م)", ship.dA||0, "وزن المركب الفاضي (طن)", ship.lightship||""],
    ["الثابت (طن)", ship.constant||""],
    [],
    ["البند","قبل التحميل","بعد التحميل"],
    ["غاطس المقدمة — متوسط (م)", ini.mF, fin.mF],
    ["غاطس المنتصف — متوسط (م)", ini.mM, fin.mM],
    ["غاطس المؤخرة — متوسط (م)", ini.mA, fin.mA],
    ["الميل الظاهري (م)", ini.trim, fin.trim],
    ["غاطس المقدمة المصحح (م)", ini.cF, fin.cF],
    ["غاطس المؤخرة المصحح (م)", ini.cA, fin.cA],
    ["الغاطس الربعي (م)", ini.qm, fin.qm],
    ["الميل الحقيقي (م)", ini.trueTrim, fin.trueTrim],
    ["الإزاحة من الجدول (طن)", ini.disp, fin.disp],
    ["طن لكل سم غمر (طن/سم)", ini.tpc, fin.tpc],
    ["مركز الطفو (م)", ini.lcf, fin.lcf],
    ["كثافة الماء", ini.dens, fin.dens],
    ["تصحيح الميل الأول (طن)", ini.corr1, fin.corr1],
    ["تصحيح الميل الثاني — نيموتو (طن)", ini.corr2, fin.corr2],
    ["تصحيح الكثافة (طن)", ini.densCorr, fin.densCorr],
    ["الإزاحة المصححة (طن)", ini.corrDisp, fin.corrDisp],
    ["مياه الصابورة (طن)", ini.dedVals.ballast, fin.dedVals.ballast],
    ["وقود ثقيل (طن)", ini.dedVals.fo, fin.dedVals.fo],
    ["ديزل (طن)", ini.dedVals["do"], fin.dedVals["do"]],
    ["مياه عذبة (طن)", ini.dedVals.fw, fin.dedVals.fw],
    ["أخرى (طن)", ini.dedVals.other, fin.dedVals.other],
    ["مجموع الخصومات (طن)", ini.ded, fin.ded],
    ["صافي الإزاحة (طن)", ini.net, fin.net],
    [],
    ["كمية الشحنة المحملة (طن)", R.cargo]
  ];
  var ws=XLSX.utils.aoa_to_sheet(aoa);
  ws['!cols']=[{wch:34},{wch:16},{wch:16},{wch:22}];
  var wb=XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "الدرافت سيرفي");
  var name=(ship.shipName||"draft-survey").replace(/[\\/:*?"<>|]+/g,"-");
  XLSX.writeFile(wb, "درافت-سيرفي-"+name+".xlsx");
  toast("اتنزل ملف الإكسل ✅");
});

document.getElementById("clearBtn").addEventListener("click", function(){
  if(!confirm("مسح كل البيانات المدخلة؟")) return;
  document.querySelectorAll("input").forEach(function(i){i.value="";});
  ["initial","final"].forEach(function(s){["f","m","a"].forEach(function(p){
    document.getElementById(s+"_"+p+"Avg").textContent="—";});});
  document.getElementById("results").style.display="none";
  lastResult=null; localStorage.removeItem("draftSurveyData");
  toast("اتمسحت البيانات");
  window.scrollTo({top:0,behavior:"smooth"});
});

/* FINEX sample (من خطة التستيف الأولية) */
document.getElementById("sampleBtn").addEventListener("click", function(){
  var vals = {
    shipName:"فينكس", voyageInfo:"دمياط — رحلة ٠٨/٢٥ — ٢٤/١١/٢٠٢٦",
    final_fP:"7.40", final_fS:"7.40", final_mP:"7.60", final_mS:"7.60", final_aP:"7.80", final_aS:"7.80",
    final_tpc:"17.50", final_dens:"1.025", initial_dens:"1.025"
  };
  Object.keys(vals).forEach(function(id){ var e=document.getElementById(id); if(e) e.value=vals[id]; });
  ["f","m","a"].forEach(function(p){ var mm=meanDraft("final",p); document.getElementById("final_"+p+"Avg").textContent=fmt(mm,3); });
  saveAll();
  toast("اتعبّى مثال فينكس — كمّل الطول بين العمودين والجداول الهيدروستاتيكية من أوراق المركب");
});

/* persistence */
function saveAll(){
  var data={};
  document.querySelectorAll("input").forEach(function(i){ if(i.id) data[i.id]=i.value; });
  localStorage.setItem("draftSurveyData", JSON.stringify(data));
}
function loadAll(){
  try{
    var data=JSON.parse(localStorage.getItem("draftSurveyData")||"{}");
    Object.keys(data).forEach(function(id){
      var e=document.getElementById(id);
      if(e) e.value=data[id];
    });
  }catch(e){}
}
document.querySelectorAll("input").forEach(function(i){
  i.addEventListener("input", function(){
    saveAll();
    var m=i.id.match(/^(initial|final)_([fma])[PS]$/);
    if(m){
      var mm=meanDraft(m[1],m[2]);
      document.getElementById(m[1]+"_"+m[2]+"Avg").textContent=fmt(mm,3);
    }
  });
});
loadAll();

/* service worker */
if("serviceWorker" in navigator){
  window.addEventListener("load", function(){
    navigator.serviceWorker.register("sw.js").catch(function(){});
  });
}
})();
