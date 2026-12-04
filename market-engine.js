/* GoldVision AI market engine — TradingView Lightweight Charts v5, analysis only. */
(()=>{
 const root=document.getElementById("gv-frames");if(!root)return;
 const $=id=>document.getElementById("gv-"+id),base="https://biquote.io/api/XAUUSD";
 const charts={};
 const fmt=(v,n=2)=>Number.isFinite(Number(v))?Number(v).toFixed(n):"—";
 const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 async function get(url){const r=await fetch(url,{cache:"no-store"});if(!r.ok)throw Error("Feed HTTP "+r.status);return r.json();}
 function rows(d){if(Array.isArray(d))return d;return d?.bars||d?.data?.bars||d?.data||d?.result?.bars||d?.result?.data||[];}
 function timeSec(v){if(typeof v==="number"||/^\d+(\.\d+)?$/.test(String(v??""))){const n=Number(v);return Math.floor(n>1e12?n/1000:n);}const n=Date.parse(v);return Number.isFinite(n)?Math.floor(n/1000):null;}
 function normalize(d){return rows(d).map(x=>({time:timeSec(x.openTime??x.time??x.timestamp??x.date),open:Number(x.open??x.o),high:Number(x.high??x.h),low:Number(x.low??x.l),close:Number(x.close??x.c),volume:Number(x.tickVolume??x.volume??0),isOpen:x.isOpen===true||x.isOpen==="true"})).filter(x=>x.time!==null&&[x.open,x.high,x.low,x.close].every(Number.isFinite)).sort((a,b)=>a.time-b.time);}
 function ema(x,n){if(x.length<n)return null;let v=x.slice(0,n).reduce((a,b)=>a+b,0)/n,k=2/(n+1);for(let i=n;i<x.length;i++)v=x[i]*k+v*(1-k);return v;}
 function rsi(x,n=14){if(x.length<n+1)return null;let g=0,l=0;for(let i=x.length-n;i<x.length;i++){let d=x[i]-x[i-1];g+=Math.max(d,0);l+=Math.max(-d,0);}g/=n;l/=n;return l===0?(g?100:50):100-100/(1+g/l);}
 function atr(b,n=14){if(b.length<n+1)return null;let a=[];for(let i=1;i<b.length;i++){let c=b[i],p=b[i-1];a.push(Math.max(c.high-c.low,Math.abs(c.high-p.close),Math.abs(c.low-p.close)));}return a.slice(-n).reduce((a,v)=>a+v,0)/n;}
 function analyze(all){const b=all.filter(x=>!x.isOpen);if(b.length<30)return{decision:"WAIT",reason:"30 مکمل candles درکار ہیں؛ دستیاب: "+b.length,bars:b.length};const c=b.map(x=>x.close),last=b[b.length-1],e9=ema(c,9),e21=ema(c,21),rv=rsi(c),av=atr(b);if(!av)return{decision:"WAIT",reason:"Indicators تیار نہیں",bars:b.length};const prior=b.slice(-21,-1),hi=Math.max(...prior.map(x=>x.high)),lo=Math.min(...prior.map(x=>x.low)),trend=e9>e21&&last.close>e21?2:e9<e21&&last.close<e21?-2:0,mom=c.at(-1)-c.at(-6),m=mom>av*.35?1:mom< -av*.35?-1:0,r=rv>=55&&rv<70?1:rv>30&&rv<=45?-1:0,br=last.close>hi?2:last.close<lo?-2:0,score=trend+m+r+br;let decision="WAIT";if(score>=4&&trend>0&&br>=0)decision="BUY";if(score<=-4&&trend<0&&br<=0)decision="SELL";return{decision,score,ema9:e9,ema21:e21,rsi:rv,atr:av,close:last.close,bars:b.length,reason:decision==="WAIT"?"اشارے ایک سمت میں متفق نہیں؛ انتظار کریں۔":"اشارے ایک سمت میں ہیں؛ یہ یقینی پیش گوئی نہیں۔"};}
 function chartShell(label,key){return '<div class="chartbox"><div class="charthead"><span class="tf">'+label+' · XAUUSD</span><span class="pill" id="gv-chart-state-'+key+'">WAITING FOR DATA</span></div><div class="tv-chart" id="gv-tv-'+key+'"></div><div class="chart-foot" id="gv-chart-foot-'+key+'">OHLC candles will appear when the feed responds.</div></div>';}
 function ensureChart(key){if(charts[key])return charts[key];const host=document.getElementById("gv-tv-"+key);if(!host)throw Error("Chart container missing: "+key);const L=window.LightweightCharts;if(!L||!L.CandlestickSeries||!L.createChart){const canvas=document.createElement("canvas");canvas.style.cssText="display:block;width:100%;height:320px";canvas.setAttribute("aria-label",key+" candlestick chart");host.replaceChildren(canvas);const item={fallback:true,canvas};charts[key]=item;if(window.ResizeObserver){item.ro=new ResizeObserver(()=>{if(item.data)drawFallback(item);});item.ro.observe(host);}return item;}const c=L.createChart(host,{width:host.clientWidth||700,height:320,layout:{background:{type:"solid",color:"#090f17"},textColor:"#9aa9bb",fontFamily:"Inter,system-ui,sans-serif"},grid:{vertLines:{color:"#172331"},horzLines:{color:"#172331"}},rightPriceScale:{borderColor:"#263548",scaleMargins:{top:.12,bottom:.12}},timeScale:{borderColor:"#263548",timeVisible:true,secondsVisible:false,rightOffset:5,barSpacing:8},crosshair:{vertLine:{color:"#7d91a8",labelBackgroundColor:"#263548"},horzLine:{color:"#7d91a8",labelBackgroundColor:"#263548"}},handleScroll:{mouseWheel:true,pressedMouseMove:true},handleScale:{mouseWheel:true,pinch:true}});const series=c.addSeries(L.CandlestickSeries,{upColor:"#20c997",downColor:"#ff647c",borderVisible:false,wickUpColor:"#20c997",wickDownColor:"#ff647c",priceLineVisible:true});const item={chart:c,series};charts[key]=item;if(window.ResizeObserver){item.ro=new ResizeObserver(es=>{for(const e of es){const w=Math.floor(e.contentRect.width);if(w>0)c.applyOptions({width:w});}});item.ro.observe(host);}return item;}
 function drawFallback(item){const data=item.data||[],canvas=item.canvas,host=canvas.parentElement;if(!data.length||!host)return;const w=Math.max(280,host.clientWidth||700),h=320,dpr=window.devicePixelRatio||1;canvas.width=Math.floor(w*dpr);canvas.height=Math.floor(h*dpr);const ctx=canvas.getContext("2d");ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);ctx.fillStyle="#090f17";ctx.fillRect(0,0,w,h);const left=8,right=58,top=12,bottom=24,pw=w-left-right,ph=h-top-bottom;let lo=Math.min(...data.map(x=>x.low)),hi=Math.max(...data.map(x=>x.high));if(hi===lo){hi+=1;lo-=1;}const pad=(hi-lo)*.08;lo-=pad;hi+=pad;const y=v=>top+(hi-v)/(hi-lo)*ph;ctx.strokeStyle="#172331";ctx.lineWidth=1;ctx.fillStyle="#9aa9bb";ctx.font="10px system-ui";for(let i=0;i<=5;i++){const yy=top+ph*i/5;ctx.beginPath();ctx.moveTo(left,yy);ctx.lineTo(w-right,yy);ctx.stroke();ctx.fillText((hi-(hi-lo)*i/5).toFixed(2),w-right+5,yy+3);}const step=pw/data.length,bw=Math.max(2,Math.min(9,step*.65));data.forEach((c,i)=>{const x=left+i*step+step/2,up=c.close>=c.open,col=up?"#20c997":"#ff647c";ctx.strokeStyle=col;ctx.fillStyle=col;ctx.beginPath();ctx.moveTo(x,y(c.high));ctx.lineTo(x,y(c.low));ctx.stroke();const yo=y(Math.max(c.open,c.close)),yb=y(Math.min(c.open,c.close));ctx.fillRect(x-bw/2,yo,bw,Math.max(1,yb-yo));});ctx.fillStyle="#9aa9bb";ctx.fillText(new Date(data[0].time*1000).toLocaleTimeString(),left,h-6);ctx.textAlign="right";ctx.fillText(new Date(data.at(-1).time*1000).toLocaleTimeString(),w-right,h-6);ctx.textAlign="left";}
 function draw(key,b,label){const state=$("chart-state-"+key),foot=$("chart-foot-"+key);if(!b.length){if(state)state.textContent="NO CANDLE DATA";if(foot)foot.textContent="Provider returned no usable OHLC bars.";return;}const item=ensureChart(key);const data=b.slice(-150).map(x=>({time:x.time,open:x.open,high:x.high,low:x.low,close:x.close}));if(item.fallback){item.data=data;drawFallback(item);}else{item.series.setData(data);item.chart.timeScale().fitContent();}const last=b.at(-1),bull=last.close>=last.open;if(state)state.textContent=bull?"LATEST CANDLE · BULLISH":"LATEST CANDLE · BEARISH";if(foot)foot.textContent="Last "+data.length+" candles · O "+fmt(last.open)+" · H "+fmt(last.high)+" · L "+fmt(last.low)+" · C "+fmt(last.close)+" · "+new Date(last.time*1000).toLocaleTimeString();}
 root.innerHTML=chartShell("1 MINUTE","1m")+chartShell("5 MINUTE","5m");
 function card(label,a){let c=a.decision==="BUY"?"buy":a.decision==="SELL"?"sell":"wait";return '<div class="chartbox" style="margin-top:10px"><div class="panel-head"><b>'+label+' ANALYSIS</b><span class="signal '+c+'">'+a.decision+'</span></div><div class="metrics"><div class="metric"><span>EMA 9</span><b>'+fmt(a.ema9)+'</b></div><div class="metric"><span>EMA 21</span><b>'+fmt(a.ema21)+'</b></div><div class="metric"><span>RSI 14</span><b>'+fmt(a.rsi,1)+'</b></div><div class="metric"><span>ATR 14</span><b>'+fmt(a.atr)+'</b></div><div class="metric"><span>Closed candles</span><b>'+a.bars+'</b></div></div><p class="muted" style="font-size:12px;margin:9px 0 0">'+esc(a.reason)+'</p></div>';}
 async function refresh(){
  if($("status"))$("status").textContent="Market candles اور live quote الگ الگ چیک ہو رہے ہیں…";
  const results=await Promise.allSettled([
   get(base),
   get(base+"/ohlc?interval=1m&limit=150"),
   get(base+"/ohlc?interval=5m&limit=150")
  ]);
  const qres=results[0],r1=results[1],r5=results[2];
  let b1=[],b5=[],a1,a5,quoteMessage="Quote unavailable",fresh=false;
  if(r1.status==="fulfilled"){b1=normalize(r1.value);draw("1m",b1,"1 MINUTE");}
  else {const st=$("chart-state-1m"),ft=$("chart-foot-1m");if(st)st.textContent="OHLC FEED ERROR";if(ft)ft.textContent=r1.reason?.message||"1m candle request failed";}
  if(r5.status==="fulfilled"){b5=normalize(r5.value);draw("5m",b5,"5 MINUTE");}
  else {const st=$("chart-state-5m"),ft=$("chart-foot-5m");if(st)st.textContent="OHLC FEED ERROR";if(ft)ft.textContent=r5.reason?.message||"5m candle request failed";}
  a1=analyze(b1);a5=analyze(b5);
  if(qres.status==="fulfilled"){
   const q=qres.value,price=Number(q.mid??q.bid),stamp=q.timestamp;
   const age=Number.isFinite(Number(q.quoteAgeSeconds))?Number(q.quoteAgeSeconds):(stamp?Math.max(0,(Date.now()-Date.parse(stamp))/1000):null);
   const state=String(q.marketState??"").toLowerCase();
   fresh=q.stale===false&&(state==="open"||state==="live")&&age!==null&&age<=180&&Number.isFinite(price)&&price>0;
   quoteMessage="Quote: "+state+" · age "+(age===null?"unknown":Math.round(age)+" sec");
   if($("price"))$("price").textContent=fmt(price);
   if($("quote-time"))$("quote-time").textContent=stamp?new Date(stamp).toLocaleString():"Quote timestamp unavailable";
   if($("fresh")){$("fresh").textContent=fresh?"LIVE · FRESH":(state==="closed"?"MARKET CLOSED":"STALE QUOTE");$("fresh").className="value "+(fresh?"green":"");$("fresh").style.fontSize="17px";}
  }else{
   quoteMessage="Quote error: "+(qres.reason?.message||"request failed");
   if($("fresh"))$("fresh").textContent="QUOTE OFFLINE";
  }
  if(!fresh){a1.decision=a5.decision="WAIT";a1.reason=a5.reason="Live quote تازہ اور مارکیٹ کھلی ثابت نہیں؛ صرف چارٹ دکھایا جا رہا ہے، سگنل روکا گیا ہے۔";}
  if($("engine-state"))$("engine-state").textContent=fresh?"ENGINE CONNECTED":"ENGINE OFFLINE";
  if($("dot"))$("dot").style.background=fresh?"#20c997":"#e6aa4d";
  if($("bias-1m"))$("bias-1m").textContent=a1.decision;
  if($("bias-5m"))$("bias-5m").textContent=a5.decision;
  if($("score-1m"))$("score-1m").textContent="Score "+(a1.score??"—")+" · "+a1.bars+" bars";
  if($("score-5m"))$("score-5m").textContent="Score "+(a5.score??"—")+" · "+a5.bars+" bars";
  if($("analysis"))$("analysis").innerHTML=card("1 MINUTE",a1)+card("5 MINUTE",a5);
  const candleState="1m: "+(r1.status==="fulfilled"?b1.length+" bars":"failed")+" · 5m: "+(r5.status==="fulfilled"?b5.length+" bars":"failed");
  if($("status"))$("status").textContent="Feed: biquote.io · Charts: TradingView · "+quoteMessage+" · "+candleState+" · Refresh 10 sec";
 }
 refresh();setInterval(refresh,10000);
})();