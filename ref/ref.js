/* 指向特性ローブと配置図を描く小さな共通スクリプト */
(function(){
var NS='http://www.w3.org/2000/svg';
function el(n,a,p){var e=document.createElementNS(NS,n);for(var k in a)e.setAttribute(k,a[k]);if(p)p.appendChild(e);return e}
/* r(t)=a+(1-a)cos t。a: 無指向=1, カーディオイド=.5, 双指向=0 */
window.lobePaths=function(cx,cy,rotDeg,a,S,fn){
  var out={pos:'',neg:''},pts=[],rot=rotDeg*Math.PI/180,i;
  for(i=0;i<=120;i++){var t=i/120*2*Math.PI,r=fn?fn(t):a+(1-a)*Math.cos(t),R=Math.abs(r)*S,
    x=cx+R*Math.sin(t+rot),y=cy-R*Math.cos(t+rot);pts.push([x,y,r>=0])}
  var cur=null,d={true:'',false:''};
  pts.forEach(function(p,i){var k=p[2];
    if(cur!==k){if(cur!==null)d[cur]+='L'+cx+' '+cy+'Z';d[k]+='M'+cx+' '+cy+'L'+p[0].toFixed(1)+' '+p[1].toFixed(1);cur=k}
    else d[k]+='L'+p[0].toFixed(1)+' '+p[1].toFixed(1)});
  d[cur]+='L'+cx+' '+cy+'Z';
  return {pos:d[true],neg:d[false]};
};
function mic(g,x,y,rot,label,col){
  var gg=el('g',{transform:'translate('+x+' '+y+') rotate('+rot+')'},g);
  el('rect',{x:-5,y:-9,width:10,height:18,rx:3,fill:'#2a241d'},gg);
  el('rect',{x:-3,y:-9,width:6,height:5,fill:'#c9b994'},gg);
  if(label){var t=el('text',{x:x,y:y+22,'text-anchor':'middle','font-size':11,fill:col||'#2a241d'},g);t.textContent=label}
}
/* data-pair='{"w":360,"h":210,"src":[x,y],"mics":[{"x":..,"y":..,"rot":..,"a":.5,"c":"#2c4a6e","l":"L"}],"notes":[{"x":..,"y":..,"t":".."}]}' */
window.drawPair=function(svg,spec){
  svg.setAttribute('viewBox','0 0 '+spec.w+' '+spec.h);
  el('rect',{x:0,y:0,width:spec.w,height:spec.h,fill:'none'},svg);
  if(spec.src){var s=spec.src;
    el('ellipse',{cx:s[0],cy:s[1],rx:spec.srcw||60,ry:10,fill:'#e9dcb9',stroke:'#9b3f24','stroke-dasharray':'3 3'},svg);
    var t=el('text',{x:s[0],y:s[1]+4,'text-anchor':'middle','font-size':11,fill:'#9b3f24'},svg);t.textContent=spec.srcl||'音源'}
  (spec.mics||[]).forEach(function(m){
    var L=window.lobePaths(m.x,m.y,m.rot,m.a,spec.S||60),c=m.c||'#2c4a6e';
    if(L.pos)el('path',{d:L.pos,fill:c,'fill-opacity':.2,stroke:c,'stroke-width':1.4},svg);
    if(L.neg)el('path',{d:L.neg,fill:'#9b3f24','fill-opacity':.14,stroke:'#9b3f24','stroke-width':1.2,'stroke-dasharray':'3 2'},svg);
    mic(svg,m.x,m.y,m.rot,m.l,c)});
  (spec.notes||[]).forEach(function(n){var t=el('text',{x:n.x,y:n.y,'text-anchor':n.anchor||'middle','font-size':11.5,fill:'#6f6455'},svg);t.textContent=n.t});
};
document.addEventListener('DOMContentLoaded',function(){
  document.querySelectorAll('svg[data-pair]').forEach(function(s){window.drawPair(s,JSON.parse(s.getAttribute('data-pair')))});
});
})();
