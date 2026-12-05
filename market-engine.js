/* GoldVision AI market engine v1.0 — analysis only, no trade execution. */
(() => {
 const root=document.getElementById("gv-engine"); if(!root)return;
 const $=id=>document.getElementById("gv-"+id), base="https://biquote.io/api/XAUUSD";
 const fmt=(v,n=2)=>Number.isFinite(v)?v.toFixed(n):"—";
 const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 async function get(url){const r=await fetch(url,{cache:"no-store"});if(!r.ok)throw Error("Provider HTTP "+r.status);return r.json();}
 function ema(x,n){if(x.length<n)return null;let v=x.slice(0,n).reduce((a,b)=>a+b,0)/n,k=2/(n+1);for(let i=n;i<x.length;i++)v=x[i]*k+v*(1-k);return v;}
 function rsi(x,n=14){if(x.length<n+1)return null;let g=0,l=0;for(let i=x.length-n;i<x.length;i++){let d=x[i]-x[i-1];g+=Math.max(d,0);l+=Math.max(-d,0);}g/=n;l/=n;return l===0?(g>0?100:50):100-100/(1+g/l);}
 function atr(b,n=14){if(b.length<n+1)return null;let a=[];for(let i=1;i<b.length;i++){let c=b[i],p=b[i-1];a.push(Math.max(c.high-c.low,Math.abs(c.high-p.close),Math.abs(c.low-p.close)));}return a.slice(-n).reduce((x,y)=>x+y,0)/n;} 
 function macd(x){if(x.length<35)return null;const m=ema(x,12)-ema(x,26);const series=[];for(let i=25;i<x.length;i++)series.push(ema(x.slice(0,i+1),12)-ema(x.slice(0,i+1),26));const sig=ema(series,9);return{line:m,signal:sig,hist:m-sig};}
 function bands(x,n=20){if(x.length<n)return null;const a=x.slice(-n),mid=a.reduce((s,v)=>s+v,0)/n,sd=Math.sqrt(a.reduce((s,v)=>s+(v-mid)**2,0)/n);return{upper:mid+2*sd,middle:mid,lower:mid-2*sd};}
 function stochastic(b,n=14){if(b.length<n)return null;const a=b.slice(-n),hi=Math.max(...a.map(v=>v.high)),lo=Math.min(...a.map(v=>v.low));return hi===lo?50:100*(a[a.length-1].close-lo)/(hi-lo);}
 function adx(b,n=14){
  if(b.length<n*2+1)return null;
  const tr=[],pdm=[],mdm=[];
  for(let i=1;i<b.length;i++){
   const x=b[i],p=b[i-1],up=x.high-p.high,down=p.low-x.low;
   tr.push(Math.max(x.high-x.low,Math.abs(x.high-p.close),Math.abs(x.low-p.close)));
   pdm.push(up>down&&up>0?up:0);mdm.push(down>up&&down>0?down:0);
  }
  const dx=[];
  for(let end=n-1;end<tr.length;end++){
   const start=end-n+1;
   const t=tr.slice(start,end+1).reduce((s,v)=>s+v,0);
   const p=pdm.slice(start,end+1).reduce((s,v)=>s+v,0);
   const m=mdm.slice(start,end+1).reduce((s,v)=>s+v,0);
   const plusDI=t?100*p/t:0,minusDI=t?100*m/t:0;
   dx.push({value:plusDI+minusDI?100*Math.abs(plusDI-minusDI)/(plusDI+minusDI):0,plusDI,minusDI});
  }
  const recent=dx.slice(-n);
  if(!recent.length)return null;
  return {value:recent.reduce((s,v)=>s+v.value,0)/recent.length,plusDI:recent[recent.length-1].plusDI,minusDI:recent[recent.length-1].minusDI};
 }

 function analyze(data){let b=(data||[]).filter(x=>!x.isOpen&&[x.open,x.high,x.low,x.close].every(v=>Number.isFinite(Number(v)))).map(x=>({...x,open:Number(x.open),high:Number(x.high),low:Number(x.low),close:Number(x.close)})).sort((a,z)=>new Date(a.openTime)-new Date(z.openTime));if(b.length<30)return{decision:"WAIT",reason:"کم از کم 30 مکمل candles درکار ہیں؛ موجودہ: "+b.length,bars:b.length};let c=b.map(x=>x.close),last=b[b.length-1],e9=ema(c,9),e21=ema(c,21),rv=rsi(c),av=atr(b),mc=macd(c),bb=bands(c),st=stochastic(b),adxv=adx(b);if(!av)return{decision:"WAIT",reason:"Indicators ابھی تیار نہیں۔",bars:b.length};let prev=b.slice(-21,-1),hi=Math.max(...prev.map(x=>x.high)),lo=Math.min(...prev.map(x=>x.low)),trend=e9>e21&&last.close>e21?2:(e9<e21&&last.close<e21?-2:0),mom=c[c.length-1]-c[c.length-6],m=mom>av*.35?1:(mom< -av*.35?-1:0),r=rv>=55&&rv<70?1:(rv>30&&rv<=45?-1:0),bo=last.close>hi?2:(last.close<lo?-2:0),score=trend+m+r+bo,decision="WAIT";if(score>=4&&trend>0&&bo>=0)decision="BUY";if(score<=-4&&trend<0&&bo<=0)decision="SELL";return{decision,score,ema9:e9,ema21:e21,rsi:rv,atr:av,macd:mc,bands:bb,stochastic:st,adx:adxv,close:last.close,bars:b.length,lastCandleTime:last.openTime,reason:decision==="WAIT"?"اشارے ایک سمت میں متفق نہیں؛ انتظار۔":"تکنیکی اشارے ایک سمت میں ہیں؛ یہ یقینی پیش گوئی نہیں۔"};}
 function chart(bars){const b=(bars||[]).filter(x=>!x.isOpen).slice(-45);if(b.length<2)return '<p class="muted">Candlestick chart کے لیے مزید مکمل candles درکار ہیں۔</p>';const W=720,H=190,p=12,lo=Math.min(...b.map(x=>Number(x.low))),hi=Math.max(...b.map(x=>Number(x.high))),span=hi-lo||1,step=(W-2*p)/b.length,cw=Math.max(2,step*.58);let s='<svg viewBox="0 0 '+W+' '+H+'" role="img" aria-label="XAUUSD candlestick chart" style="width:100%;height:auto;display:block">';for(let j=0;j<4;j++){let y=p+j*(H-2*p)/3;s+='<line x1="'+p+'" y1="'+y+'" x2="'+(W-p)+'" y2="'+y+'" stroke="#293746" stroke-width="1"/>';}b.forEach((x,i)=>{let xx=p+i*step+step/2, y=v=>H-p-(Number(v)-lo)/span*(H-2*p),up=Number(x.close)>=Number(x.open),color=up?'#68d6a2':'#ff8585',top=Math.min(y(x.open),y(x.close)),body=Math.max(1,Math.abs(y(x.open)-y(x.close)));s+='<line x1="'+xx+'" y1="'+y(x.high)+'" x2="'+xx+'" y2="'+y(x.low)+'" stroke="'+color+'" stroke-width="1.4"/><rect x="'+(xx-cw/2)+'" y="'+top+'" width="'+cw+'" height="'+body+'" fill="'+color+'" rx="1"/>';});return s+'</svg><div class="muted" style="font-size:11px">Last '+b.length+' closed candles · indicative mid-price</div>';}
 function frame(label,a,bars){
  const color=a.decision==="BUY"?"#68d6a2":a.decision==="SELL"?"#ff8585":"#e4bd69";
  const macd=a.macd,b=a.bands,adxData=a.adx;
  const metric=(name,value)=>'<span>'+name+' <b>'+value+'</b></span>';
  const rows=[
   metric("Close",fmt(a.close)),metric("EMA 9",fmt(a.ema9)),metric("EMA 21",fmt(a.ema21)),
   metric("RSI 14",fmt(a.rsi,1)),metric("ATR 14",fmt(a.atr)),
   metric("MACD line",macd?fmt(macd.line,3):"—"),metric("MACD signal",macd?fmt(macd.signal,3):"—"),metric("MACD histogram",macd?fmt(macd.hist,3):"—"),
   metric("BB Upper",b?fmt(b.upper):"—"),metric("BB Middle",b?fmt(b.middle):"—"),metric("BB Lower",b?fmt(b.lower):"—"),
   metric("Stochastic %K",fmt(a.stochastic,1)),metric("ADX 14",adxData?fmt(adxData.value,1):"—"),
   metric("+DI",adxData?fmt(adxData.plusDI,1):"—"),metric("−DI",adxData?fmt(adxData.minusDI,1):"—"),metric("Closed candles",a.bars??0)
  ].join("");
  return '<div class="gv-frame"><div class="gv-frame-head"><b>'+label+' · GOLDVISION ANALYSIS</b><b style="color:'+color+'">'+a.decision+'</b></div><div class="gv-metrics">'+rows+'</div><p class="muted">'+esc(a.reason)+'</p></div>';
 }
 function riskPanel(id,analysis,entry,isFresh){
  const node=document.getElementById(id);if(!node)return;
  const dir=analysis?.decision;
  if(!isFresh||!Number.isFinite(entry)||!Number.isFinite(analysis?.atr)||analysis.atr<=0||!(dir==="BUY"||dir==="SELL")){
   node.innerHTML='<div class="risk-title"><span>RISK / REWARD LEVELS</span><span class="signal wait">WAIT</span></div><div class="risk-note">'+(isFresh?'No confirmed BUY/SELL setup. Levels are hidden until the engine confirms direction.':'Feed is stale/offline. Levels are hidden to avoid misleading prices.')+'</div>';return;
  }
  const distance=analysis.atr*1.5,stop=dir==="BUY"?entry-distance:entry+distance,target=dir==="BUY"?entry+distance*2:entry-distance*2;
  const fmtPrice=v=>Number(v).toFixed(2),isBuy=dir==="BUY";
  node.innerHTML='<div class="risk-title"><span>RISK / REWARD LEVELS</span><span class="signal '+(isBuy?'buy':'sell')+'">'+dir+'</span></div><div class="risk-track"><div class="risk-zone tp"><b>TAKE PROFIT · 2R</b><b>'+fmtPrice(target)+'</b></div><div class="risk-zone entry"><b>ENTRY · indicative quote</b><b>'+fmtPrice(entry)+'</b></div><div class="risk-zone sl"><b>STOP LOSS · 1.5 × ATR</b><b>'+fmtPrice(stop)+'</b></div></div><div class="risk-note">Illustrative levels from current quote and closed-candle ATR. These labels sit below the TradingView embed; they are not native drawings inside its chart. Recheck spread, slippage and price before any decision.</div>';
 }
 async function refresh(){
  if($("status"))$("status").textContent="Market data حاصل کیا جا رہا ہے…";
  const results=await Promise.allSettled([
   get(base+"?allowStale=true"),
   get(base+"/ohlc?interval=1m&limit=150"),
   get(base+"/ohlc?interval=5m&limit=150")
  ]);
  const qr=results[0],r1=results[1],r5=results[2];
  const d1=r1.status==="fulfilled"?r1.value:null;
  const d5=r5.status==="fulfilled"?r5.value:null;
  const q=qr.status==="fulfilled"?qr.value:null;
  const b1=d1?.bars||[],b5=d5?.bars||[];
  const chartNode=document.getElementById("tradingview_chart");
  if(chartNode) chartNode.innerHTML=chart(b1);
  const a1=analyze(b1),a5=analyze(b5);
  if($("frames"))$("frames").innerHTML=frame("1 MINUTE · XAUUSD",a1,b1)+frame("5 MINUTE · XAUUSD",a5,b5);
  /* GoldVision renders its own SVG candlestick chart from provider OHLC data. */
  if($("analysis")){
   const card=(label,a)=>'<div class="metric"><span>'+label+'</span><b>'+a.decision+'</b><span>EMA 9: '+fmt(a.ema9)+'</span><span>EMA 21: '+fmt(a.ema21)+'</span><span>RSI 14: '+fmt(a.rsi,1)+'</span><span>ATR 14: '+fmt(a.atr)+'</span><span>Close: '+fmt(a.close)+'</span><span>Candles: '+a.bars+'</span></div>';
   $("analysis").innerHTML='<div class="metrics">'+card("1 MINUTE ANALYSIS",a1)+card("5 MINUTE ANALYSIS",a5)+'</div><p class="muted">EMA trend · RSI momentum · ATR volatility · breakout structure. '+esc(a1.reason)+' '+esc(a5.reason)+'</p>';
  }
  let fresh=false,price=NaN,age=null,state="unknown",stamp=null,quoteText="Quote unavailable";
  if(q){
   price=Number(q.mid??q.bid);stamp=q.timestamp||null;
   age=Number.isFinite(Number(q.quoteAgeSeconds))?Number(q.quoteAgeSeconds):(stamp?Math.max(0,(Date.now()-Date.parse(stamp))/1000):null);
   state=String(q.marketState??"").toLowerCase();
   fresh=q.stale===false&&(state==="open"||state==="live")&&age!==null&&age<=180&&Number.isFinite(price)&&price>0;
   quoteText="Quote "+state+" · age "+(age===null?"unknown":Math.round(age)+" sec");
   if($("price"))$("price").textContent=fmt(price);
   if($("quote-time"))$("quote-time").textContent=stamp?new Date(stamp).toLocaleString():"Timestamp unavailable";
   if($("fresh")){$("fresh").textContent=fresh?"LIVE / FRESH":(state==="closed"?"MARKET CLOSED":"STALE QUOTE");$("fresh").style.color=fresh?"#68d6a2":"#ffbf69";}
  }else{
   quoteText="Quote error: "+(qr.reason?.message||"request failed");
   if($("fresh")){$("fresh").textContent="QUOTE OFFLINE";$("fresh").style.color="#ff8585";}
  }
  riskPanel("gv-risk-1m",a1,price,fresh);
  riskPanel("gv-risk-5m",a5,price,fresh);
  /* Quote freshness is evaluated separately from historical candle analysis. */
  if($("engine-state"))$("engine-state").textContent=fresh?"Connected":"Not connected";
  if($("dot"))$("dot").style.background=fresh?"#20c997":"#e6aa4d";
  const errText=(r)=>r.status==="rejected"?(r.reason?.message||String(r.reason||"unknown error")):"";
  const candleText="1m "+(r1.status==="fulfilled"?b1.length+" bars":"ERROR: "+errText(r1))+" · 5m "+(r5.status==="fulfilled"?b5.length+" bars":"ERROR: "+errText(r5));
  if($("status"))$("status").textContent="Provider: biquote.io · "+quoteText+" · "+candleText+" · Updated "+new Date().toLocaleTimeString();
 }
 refresh();setInterval(refresh,30000);
})();