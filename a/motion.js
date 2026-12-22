/* Captain Catsuo motion layer: slammed lettering, stamps, the walking captain. No dependencies. */
(function(){
'use strict';
var RM=matchMedia('(prefers-reduced-motion:reduce)');
if(RM.matches||!window.IntersectionObserver||!Element.prototype.animate)return;
var root=document.documentElement;root.classList.add('mo');
var $=function(s,r){return (r||document).querySelector(s)},$$=function(s,r){return [].slice.call((r||document).querySelectorAll(s))};
var OUT='cubic-bezier(.16,1,.3,1)',SLAM='cubic-bezier(.2,.9,.25,1)';
var rnd=function(a,b){return a+Math.random()*(b-a)};
function split(el){var t=el.textContent;el.textContent='';Array.from(t).forEach(function(c){var s=document.createElement('span');s.className='c';s.textContent=c;el.appendChild(s)});return $$('.c',el)}
function seen(el,cb,th){var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){io.disconnect();cb(el)}})},{threshold:th||.3});io.observe(el)}
function shake(el,k){k=k||1;el.animate([{transform:'none'},{transform:'translate('+(-6*k)+'px,'+4*k+'px)'},{transform:'translate('+6*k+'px,'+(-3*k)+'px)'},{transform:'translate('+(-3*k)+'px,'+2*k+'px)'},{transform:'none'}],{duration:280,easing:'steps(5,end)'})}

/* Hide an element until play() is called. No paused animations, so nothing keeps a layer alive. */
function hold(el,kf,o){el.style.opacity=0;return {play:function(){el.style.opacity='';o.fill='backwards';return el.animate(kf,o)}}}

/* ---------- ink droplets and paper planes ---------- */
var fx=document.createElement('canvas');fx.id='fx';fx.setAttribute('aria-hidden','true');document.body.appendChild(fx);
var fc=fx.getContext('2d'),bits=[],planes=[],fxOn=false,fdpr=Math.min(1.5,devicePixelRatio||1),lastT=0;
fx.style.display='none';
function fit(){var w=Math.round(innerWidth*fdpr),h=Math.round(innerHeight*fdpr);if(fx.width!==w||fx.height!==h){fx.width=w;fx.height=h}}
function splat(x,y,o){o=o||{};var n=o.n||22,col=o.color||'#0a0a0a',p=o.power||1;
 for(var i=0;i<n;i++){var a=o.dir!=null?o.dir+rnd(-.9,.9):rnd(0,6.283),v=rnd(120,620)*p;bits.push({x:x,y:y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-80*p,r:rnd(1.5,7)*(o.size||1),l:rnd(.35,.8),t:0,c:col})}run()}
function run(){if(!fxOn){fxOn=true;fit();fx.style.display='';lastT=performance.now();requestAnimationFrame(step)}}
function step(t){var dt=Math.min(.04,(t-lastT)/1000);lastT=t;fc.setTransform(fdpr,0,0,fdpr,0,0);fc.clearRect(0,0,innerWidth,innerHeight);
 bits=bits.filter(function(b){b.t+=dt;if(b.t>b.l)return false;b.vy+=1500*dt;b.vx*=1-1.6*dt;b.x+=b.vx*dt;b.y+=b.vy*dt;var k=1-b.t/b.l,sp=Math.hypot(b.vx,b.vy),st=Math.min(3.2,1+sp/330);
  fc.save();fc.translate(b.x,b.y);fc.rotate(Math.atan2(b.vy,b.vx));fc.fillStyle=b.c;fc.beginPath();fc.ellipse(0,0,b.r*st*k,b.r*k,0,0,7);fc.fill();fc.restore();return true});
 planes=planes.filter(function(p){p.t+=dt;if(p.t<0)return true;var q=p.t/p.d;if(q>1)return false;var x=p.x0+(p.x1-p.x0)*q,y=p.y0+(p.y1-p.y0)*q-Math.sin(q*3.14*p.w)*p.h,x2=p.x0+(p.x1-p.x0)*(q+.01),y2=p.y0+(p.y1-p.y0)*(q+.01)-Math.sin((q+.01)*3.14*p.w)*p.h;
  fc.save();fc.translate(x,y);fc.rotate(Math.atan2(y2-y,x2-x));fc.scale(p.s,p.s);fc.lineWidth=2.4;fc.lineJoin='round';fc.strokeStyle='#0a0a0a';
  fc.fillStyle='#fff';fc.beginPath();fc.moveTo(34,0);fc.lineTo(-26,-19);fc.lineTo(-15,-2);fc.closePath();fc.fill();fc.stroke();
  fc.fillStyle='#d8d5cc';fc.beginPath();fc.moveTo(34,0);fc.lineTo(-15,-2);fc.lineTo(-17,13);fc.closePath();fc.fill();fc.stroke();
  fc.fillStyle='#fff';fc.beginPath();fc.moveTo(34,0);fc.lineTo(-17,13);fc.lineTo(-30,8);fc.lineTo(-15,-2);fc.closePath();fc.fill();fc.stroke();fc.restore();return true});
 if(bits.length||planes.length)requestAnimationFrame(step);else{fxOn=false;fc.clearRect(0,0,innerWidth,innerHeight);fx.style.display='none'}}
function centre(el){var r=el.getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2,r]}

/* ---------- opening: the title is slammed onto the page ---------- */
(function(){
 var t=$('.title'),h=$('h1',t);if(!h)return;
 var words=h.innerHTML.split(/<br\s*\/?>/i);h.innerHTML=words.map(function(w){return '<span class="w">'+w+'</span>'}).join('<br>');
 var ws=$$('.w',h),kana=$('.kana',t),pair=$('.pair',t);
 ws.forEach(function(w,i){var a=w.animate([{opacity:0,transform:'scale(2.7) rotate('+(i?7:-9)+'deg)'},{opacity:1,offset:.35},{opacity:1,transform:'none'}],{duration:300,delay:180+i*230,easing:'cubic-bezier(.7,0,.9,.6)',fill:'backwards'});
  a.onfinish=function(){if(scrollY>innerHeight)return;shake(t,i?1.2:.8);var c=centre(w);splat(c[0]+(i?60:-60),c[1],{n:i?34:24,power:i?1.15:.9})}});
 kana.animate([{transform:'scaleX(0)'},{transform:'none'}],{duration:420,delay:760,easing:OUT,fill:'backwards'});
 pair.animate([{opacity:0,transform:'scale(1.9) rotate(-9deg)'},{opacity:1,transform:'none'}],{duration:240,delay:920,easing:SLAM,fill:'backwards'});
 /* speed lines redraw like hand-drawn frames and lean toward the pointer */
 var tx=50,ty=50,x=50,y=50,vis=true,n=0,ray=document.createElement('i');ray.className='rays';ray.setAttribute('aria-hidden','true');t.prepend(ray);
 new IntersectionObserver(function(e){vis=e[0].isIntersecting}).observe(t);
 t.addEventListener('pointermove',function(e){var r=t.getBoundingClientRect();tx=50+((e.clientX-r.left)/r.width-.5)*13;ty=50+((e.clientY-r.top)/r.height-.5)*13});
 t.addEventListener('pointerleave',function(){tx=ty=50});
 setInterval(function(){if(!vis||document.hidden)return;n++;x+=(tx-x)*.35;y+=(ty-y)*.35;ray.style.transform='translate('+((x-50)*1.8).toFixed(1)+'%,'+((y-50)*1.8).toFixed(1)+'%) rotate('+(n*1.31%4.2).toFixed(2)+'deg)'},110);
 var s=$('.vidp .sfx');if(s){split(s);new IntersectionObserver(function(e){s.classList.toggle('rumble',e[0].isIntersecting)}).observe(s)}
})();

/* ---------- chapter openings ---------- */
$$('.head').forEach(function(hd){
 var tab=$('.tab',hd),cs=split(tab),h2=$('h2',hd);
 var hs=[hold(h2,[{clipPath:'polygon(0 0,0 0,-6% 100%,-6% 100%)'},{clipPath:'polygon(0 -10%,108% -10%,102% 120%,0 120%)'}],{duration:640,easing:'cubic-bezier(.5,0,.1,1)'})];
 cs.forEach(function(c,i){hs.push(hold(c,[{opacity:0,transform:'scale(3)'},{opacity:1,transform:'none'}],{duration:190,delay:i*110,easing:SLAM}))});
 seen(hd,function(){hs.forEach(function(a){a.play()});setTimeout(function(){shake(tab,.4)},cs.length*110+90)},.4);
});

/* ---------- the art itself never moves; only the lettering lands on top ---------- */
(function(){var x=$('.fig .sfx');if(!x)return;var a=hold(x,[{opacity:0,transform:'rotate(-20deg) scale(3)'},{opacity:1,transform:'rotate(-8deg) scale(1)'}],{duration:210,easing:SLAM});
 seen(x.parentElement,function(){setTimeout(function(){a.play().onfinish=function(){var c=centre(x);splat(c[0],c[1],{n:22})}},350)},.55)})();

/* ---------- Brok: numbers decode from hex, terminal powers on, ink drips out ---------- */
function decode(el,d){var end=el.textContent,H='0123456789ABCDEF',s=performance.now();el.style.minWidth=el.offsetWidth+'px';
 (function f(n){var p=Math.min(1,(n-s)/d),k=Math.floor(end.length*p);el.textContent=end.slice(0,k)+end.slice(k).replace(/[0-9]/g,function(){return H[Math.random()*16|0]});if(p<1)setTimeout(function(){requestAnimationFrame(f)},45);else el.textContent=end})(s)}
$$('.bcopy p:nth-child(2) b').forEach(function(b,i){seen(b,function(){setTimeout(function(){decode(b,900)},i*160)},.9)});
(function(){var t=$('.term');if(!t)return;var a=hold(t,[{transform:'scale(1,.006)',filter:'brightness(4)'},{transform:'scale(1,.006)',filter:'brightness(4)',offset:.3},{transform:'none',filter:'brightness(1.5)',offset:.75},{transform:'none',filter:'none'}],{duration:620,easing:'cubic-bezier(.3,0,.1,1)'});seen(t,function(){a.play()},.12);
 new IntersectionObserver(function(e){t.classList.toggle('asleep',!e[0].isIntersecting)}).observe(t)})();
(function(){var b=$('#brok');if(!b)return;var N=innerWidth<700?9:19,svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('class','drip');svg.setAttribute('aria-hidden','true');svg.setAttribute('preserveAspectRatio','none');b.appendChild(svg);
 var W=N*60,ds=[];svg.setAttribute('viewBox','0 0 '+W+' 110');for(var i=0;i<N;i++){var p=document.createElementNS('http://www.w3.org/2000/svg','path');svg.appendChild(p);ds.push({p:p,x:i*60+rnd(8,52),w:rnd(5,13),m:Math.random()<.3?rnd(60,96):rnd(12,46),k:rnd(.6,1.4),v:-1})}
 var on=false;new IntersectionObserver(function(e){on=e[0].isIntersecting;if(on)draw()},{rootMargin:'100px'}).observe(svg);
 function draw(){if(!on)return;var r=svg.getBoundingClientRect(),q=Math.max(0,Math.min(1,(innerHeight-r.top)/(innerHeight*.75)));ds.forEach(function(d){var l=d.m*Math.pow(q,d.k);if(Math.abs(l-d.v)<.3)return;d.v=l;var w=d.w,x=d.x,b=w*1.05;
  d.p.setAttribute('d','M'+(x-w*2.8)+' 0C'+(x-w)+' 1 '+(x-w*.7)+' '+Math.min(9,l*.4)+' '+(x-w*.6)+' '+l*.5+'L'+(x-w*.55)+' '+l+'C'+(x-b)+' '+(l+w*1.7)+' '+(x+b)+' '+(l+w*1.7)+' '+(x+w*.55)+' '+l+'L'+(x+w*.6)+' '+l*.5+'C'+(x+w*.7)+' '+Math.min(9,l*.4)+' '+(x+w)+' 1 '+(x+w*2.8)+' 0Z')})}
 var q2=0;addEventListener('scroll',function(){if(on&&!q2)q2=requestAnimationFrame(function(){q2=0;draw()})},{passive:true})})();

/* ---------- hat drops onto the sample pfp ---------- */
(function(){var st=$('#stage'),sz=$('#sz'),ro=$('#rot');if(!st)return;var touched=false;['pointerdown','keydown','change','drop'].forEach(function(e){$('#hat').addEventListener(e,function(){touched=true},true)});
 function set(a,b){sz.value=a;sz.dispatchEvent(new Event('input'));ro.value=b;ro.dispatchEvent(new Event('input'))}
 seen(st,function(){if(touched)return;var s=performance.now();(function f(n){if(touched){set(100,-8);return}var t=(n-s)/1000;if(t<.34){var q=t/.34;set(Math.round(220-120*q*q*q),Math.round(38-46*q))}else{var u=t-.34;if(!f.hit){f.hit=1;shake(st,1.3);var c=centre(st);splat(c[0],c[2].top+c[2].height*.34,{n:24,power:.9})}set(Math.round(100+Math.cos(u*24)*-9*Math.exp(-u*6)),Math.round(-8+Math.sin(u*17)*15*Math.exp(-u*3.4)));if(u>1.4){set(100,-8);return}}requestAnimationFrame(f)})(s)},.5)})();

/* ---------- the lock: seal slam, odometer, flipping digits ---------- */
(function(){var b=$('.vart'),s=$('.vart .seal');if(!b)return;var a=hold(s,[{opacity:0,transform:'rotate(-34deg) scale(3.4)'},{opacity:1,transform:'rotate(-7deg) scale(1)'}],{duration:220,easing:'cubic-bezier(.6,0,.9,.6)'});
 seen(b,function(){setTimeout(function(){a.play().onfinish=function(){var c=centre(s);splat(c[0],c[1],{n:26,color:'#c4161c',power:.8})}},300)},.4);
 var n=$('.vtext .num');seen(n,function(){decode2(n)},.9);
 function decode2(el){var end=el.textContent,t=performance.now();(function f(q){var p=Math.min(1,(q-t)/1100),i=0,D=end.replace(/\D/g,'').length;el.textContent=end.replace(/\d/g,function(d){i++;return p>i/D*.9?d:(Math.random()*10|0)});if(p<1)setTimeout(function(){requestAnimationFrame(f)},40);else el.textContent=end})(t)}
 var vis=false;new IntersectionObserver(function(e){vis=e[0].isIntersecting}).observe($('.cd'));
 $$('.cd b').forEach(function(d){new MutationObserver(function(){if(vis)d.animate([{transform:'translateY(-45%) scaleY(.25)',opacity:.2},{transform:'none',opacity:1}],{duration:190,easing:OUT})}).observe(d,{childList:true,characterData:true,subtree:true})})})();

/* ---------- mail day: envelopes land, planes cross the page ---------- */
(function(){var m=$('#mail');if(!m)return;seen(m,function(){$$('.env',m).forEach(function(e,i){e.animate([{opacity:0,transform:'translate('+(-90-i*30)+'px,-230px) rotate('+rnd(-38,-14)+'deg) scale(1.15)'},{opacity:1,offset:.3},{opacity:1,transform:'none'}],{duration:430,delay:i*95,easing:'cubic-bezier(.4,0,.2,1)',fill:'backwards'});
  var s=$('.seal',e);if(s)s.animate([{opacity:0,transform:'translate(-50%,-55%) rotate(-40deg) scale(3)'},{opacity:1,transform:'translate(-50%,-55%) rotate(-8deg) scale(1)'}],{duration:190,delay:400+i*95,easing:SLAM,fill:'backwards'})})},.35);
 seen($('#boss .bag'),function(b){var r=b.getBoundingClientRect();for(var i=0;i<4;i++)planes.push({t:-i*.45,d:rnd(2.3,3.1),x0:r.left+r.width*.16,y0:r.top+r.height*.42,x1:innerWidth+90,y1:r.top+rnd(-90,r.height*.5),h:rnd(40,120),w:rnd(1,2.2),s:rnd(.7,1.25)});run();
  $('#n').animate([{transform:'scale(1.25)',opacity:0,transformOrigin:'0 50%'},{transform:'none',opacity:1,transformOrigin:'0 50%'}],{duration:260,easing:SLAM})},.35)})();

/* ---------- stash: stamps hit the logbook one by one ---------- */
seen($('.ledger'),function(l){$$('.row',l).slice(0,8).forEach(function(r,i){var s=$('.stp',r);if(!s)return;s.animate([{opacity:0,transform:'rotate(-50deg) scale(3)'},{opacity:1,transform:'rotate(-12deg) scale(1)'}],{duration:200,delay:200+i*110,easing:SLAM,fill:'backwards'}).onfinish=function(){r.animate([{transform:'translateY(3px)'},{transform:'none'}],{duration:110})}});},.15);
seen($('.drawers'),function(d){[].forEach.call(d.children,function(li,i){li.animate([{transform:'translateX(100%)'},{transform:'none'}],{duration:480,delay:i*90,easing:OUT,fill:'backwards'})});d.style.overflow='hidden'},.4);

/* ---------- joining: he walks through the four steps ---------- */
var PAW='<ellipse cx="0" cy="4" rx="6.6" ry="5.4"/><ellipse cx="-7.4" cy="-3.4" rx="2.5" ry="3.4" transform="rotate(-24 -7.4 -3.4)"/><ellipse cx="-2.7" cy="-7" rx="2.6" ry="3.6" transform="rotate(-6 -2.7 -7)"/><ellipse cx="2.7" cy="-7" rx="2.6" ry="3.6" transform="rotate(6 2.7 -7)"/><ellipse cx="7.4" cy="-3.4" rx="2.5" ry="3.4" transform="rotate(24 7.4 -3.4)"/>';
(function(){var y=$('.yon');if(!y)return;var li=$$('li',y);li.forEach(function(l){var s=document.createElementNS('http://www.w3.org/2000/svg','svg');s.setAttribute('class','paws');s.setAttribute('viewBox','0 0 128 52');s.setAttribute('aria-hidden','true');s.innerHTML=[[14,36],[45,15],[78,36],[109,15]].map(function(p){return '<g transform="translate('+p[0]+' '+p[1]+') rotate(84)"><g class="pw">'+PAW+'</g></g>'}).join('');l.appendChild(s);var k=0;
  var an=$$('.pw',s).map(function(g){return hold(g,[{opacity:0,transform:'scale(1.9)'},{opacity:1,transform:'none'}],{duration:170,easing:SLAM})});l._go=function(d){an.forEach(function(a,j){setTimeout(function(){a.play()},d+j*150)})}});
 var stacked=innerWidth<=1000;if(stacked)li.forEach(function(l){seen(l,function(){l._go(100)},.5)});else seen(y,function(){li.forEach(function(l,i){l._go(200+i*620)})},.45)})();
(function(){var d=$('.ord>div');if(!d)return;d.classList.add('ticked');$$('li',d).forEach(function(l,i){var s=document.createElementNS('http://www.w3.org/2000/svg','svg');s.setAttribute('class','tick');s.setAttribute('viewBox','0 0 20 20');s.setAttribute('aria-hidden','true');s.innerHTML='<path pathLength="1" stroke-dasharray="1" d="M2.5 11.5C4 13 5.6 15 7 17.4 9.4 11 13 5.8 18.4 2"/>';l.appendChild(s);var a=hold(s.firstChild,[{strokeDashoffset:1},{strokeDashoffset:0}],{duration:300,delay:i*170,easing:'ease-out'});seen(d,function(){a.play()},.4)})})();
(function(){var e=$('.end b');if(!e)return;var a=split(e).map(function(c,i){return hold(c,[{opacity:0,transform:'scale(2.6) rotate(-14deg)'},{opacity:1,transform:'none'}],{duration:220,delay:i*190,easing:SLAM})});seen(e,function(){a.forEach(function(x){x.play()})},.6)})();

/* ---------- buttons and copy ---------- */
$$('.btn').forEach(function(b){function at(e){var r=b.getBoundingClientRect();b.style.setProperty('--mx',(e.clientX-r.left)+'px');b.style.setProperty('--my',(e.clientY-r.top)+'px')}
 b.addEventListener('pointerenter',function(e){b.style.setProperty('--d',Math.ceil(b.offsetWidth*2.5+40)+'px');at(e)});b.addEventListener('pointerleave',at)});
$$('[data-copy]').forEach(function(b){b.addEventListener('click',function(){var c=centre(b);splat(c[0],c[1],{n:30,color:b.closest('footer')?'#fff':'#0a0a0a',power:.9})})});

/* ---------- the captain walks the page with you, upside down under the header ---------- */
(function(){var top=$('.top');if(!top)return;top.style.position='sticky';
 var w=document.createElement('button');w.id='walker';w.type='button';w.setAttribute('aria-label','Poke the captain');
 var limb=function(id,o,i,c){return '<use href="#'+id+'" stroke="#0a0a0a" stroke-width="'+o+'"/><use href="#'+id+'" stroke="'+c+'" stroke-width="'+i+'"/>'};
 w.innerHTML='<svg viewBox="0 0 62 46" aria-hidden="true"><defs><g fill="none" stroke-linecap="round"><path id="l1" d="M16 29V43"/><path id="l2" d="M42 29V43"/><path id="l3" d="M19 29V43"/><path id="l4" d="M39 29V43"/><path id="wtail" d="M13 24C4 23 3 13 7 7"/></g></defs><g id="wflip"><g fill="none" stroke="#f5f3ee" stroke-linecap="round" stroke-linejoin="round"><g stroke-width="9"><use href="#l1"/><use href="#l2"/><use href="#l3"/><use href="#l4"/><use href="#wtail"/></g><path stroke-width="2.8" d="M11 25C11 18 17 17 25 18 33 19 38 16 43 18 47 20 46 31 41 32.6L17 33.6C12 33.6 11 30 11 25Z"/><g id="wheadw"><path stroke-width="4.4" d="M39.2 14L36.4-2 46 5 51 5 60.6-2 57.8 14C58.6 21.6 54 26.4 48.5 26.4 43 26.4 38.4 21.6 39.2 14Z"/><path stroke-width="2.8" d="M38.8 10.4C38 2.4 42.6-2.6 48.5-2.6 54.4-2.6 59 2.4 58.2 10.4 52 8 45 8 38.8 10.4Z"/></g></g><g fill="none" stroke-linecap="round">'+limb('l3',6,2.8,'#8d897f')+limb('l4',6,2.8,'#8d897f')+limb('wtail',5.8,2.6,'#d9d5cb')+limb('l1',6.4,3.1,'#d9d5cb')+limb('l2',6.4,3.1,'#d9d5cb')+'</g><path d="M11 25C11 18 17 17 25 18 33 19 38 16 43 18 47 20 46 31 41 32.6L17 33.6C12 33.6 11 30 11 25Z" fill="#0a0a0a"/><path d="M20 22C24 20.6 28 21 33 21.6M24 30L33 29.4" stroke="#f5f3ee" stroke-width="1.2" stroke-linecap="round" fill="none"/><g id="whead"><path d="M39.2 14L36.4-2 46 5 51 5 60.6-2 57.8 14C58.6 21.6 54 26.4 48.5 26.4 43 26.4 38.4 21.6 39.2 14Z" fill="#d9d5cb" stroke="#0a0a0a" stroke-width="1.7" stroke-linejoin="round"/><path d="M39.4 17.6L42 17.9M39.8 20.6L42.2 20.2M57.6 17.6L55 17.9M57.2 20.6L54.8 20.2" stroke="#0a0a0a" stroke-width="1.3" stroke-linecap="round"/><path d="M38.8 10.4C38 2.4 42.6-2.6 48.5-2.6 54.4-2.6 59 2.4 58.2 10.4 52 8 45 8 38.8 10.4Z" fill="#0a0a0a"/><path d="M40.6 6.6C45.6 4.8 51.4 4.8 56.4 6.6" fill="none" stroke="#f5f3ee" stroke-width="1.1" stroke-dasharray="1.6 1"/><circle cx="48.5" cy="1.8" r="1.7" fill="#f5f3ee"/><g id="weye"><ellipse cx="44.6" cy="15.2" rx="2.7" ry="2.9" fill="#fff" stroke="#0a0a0a" stroke-width="1.2"/><ellipse cx="52.4" cy="15.2" rx="2.7" ry="2.9" fill="#fff" stroke="#0a0a0a" stroke-width="1.2"/><path d="M45 13.4V17M52.8 13.4V17" stroke="#0a0a0a" stroke-width="1.5"/></g><path d="M47 19.4H50L48.5 21.2Z" fill="#0a0a0a"/><path d="M46 23.2C47.2 23.8 48.2 23.2 48.5 21.6 48.8 23.2 49.8 23.8 51 23.2" fill="none" stroke="#0a0a0a" stroke-width="1.1" stroke-linecap="round"/></g></g></svg><span class="say" role="status"></span>';
 top.appendChild(w);
 var g=function(i){return w.querySelector('#'+i)},L=['l1','l2','l3','l4'].map(g),X=[16,42,19,39],tail=g('wtail'),head=g('whead'),headw=g('wheadw'),eye=g('weye'),flip=g('wflip'),say=$('.say',w);
 var x=null,ph=0,dir=1,face=1,drop=0,idle=0,blink=2,lt=performance.now();
 var span=1,gx=10,tm=0,af=0,note=0;
 function size(){span=Math.max(1,root.scrollHeight-innerHeight);aim()}
 function aim(){gx=10+(innerWidth-82)*Math.min(1,scrollY/span);wake()}
 function wake(){if(!af){clearTimeout(tm);lt=performance.now();af=requestAnimationFrame(tick)}}
 addEventListener('scroll',function(){if(!note)note=requestAnimationFrame(function(){note=0;aim()})},{passive:true});addEventListener('resize',size);
 if(window.ResizeObserver)new ResizeObserver(size).observe(document.body);document.addEventListener('visibilitychange',function(){if(!document.hidden)wake()});
 function tick(n){af=0;if(document.hidden)return;var dt=Math.min(.09,(n-lt)/1000);lt=n;if(x===null)x=gx;var d=gx-x,v=Math.max(-900,Math.min(900,d*5));if(Math.abs(d)<.4)v=0;x+=v*dt;
  var sp=Math.abs(v),walk=sp>4;if(walk){dir=v>0?1:-1;ph+=dt*(7+Math.min(16,sp*.05));idle=0}else idle+=dt;
  face+=(dir-face)*Math.min(1,dt*14);{
  L.forEach(function(l,i){var a=walk?Math.sin(ph+[0,3.14,3.14,0][i]+(i>1?.5:0))*Math.min(1,sp/60+.35):0,lift=walk?Math.max(0,Math.cos(ph+[0,3.14,3.14,0][i]+(i>1?.5:0)))*3.4:0;l.setAttribute('d','M'+X[i]+' 29Q'+(X[i]+a*2)+' 36 '+(X[i]+a*8).toFixed(1)+' '+(43-lift).toFixed(1))});
  var s=Math.sin(n/ (walk?170:520));tail.setAttribute('d','M13 24C4 23 '+(3+s*3).toFixed(1)+' 13 '+(7+s*5).toFixed(1)+' '+(7+Math.abs(s)*2).toFixed(1));
  var hr='rotate('+(walk?Math.sin(ph*2)*2:Math.sin(n/1400)*5).toFixed(2)+' 44 20)';head.setAttribute('transform',hr);headw.setAttribute('transform',hr)
  }
  blink-=dt;eye.setAttribute('transform',blink<.12?'translate(0 13.9) scale(1 .1)':'');if(blink<0)blink=rnd(1.8,5);
  if(drop>0){drop+=dt;if(drop>1.5)drop=0}
  var fall=drop?(drop<.34?Math.sin(drop/.34*1.57)*34:34*Math.cos(Math.min(1,(drop-.34)/.5)*1.57)):0,spin=drop?Math.min(1,drop/.62)*360:0;
  w.style.transform='translate('+x.toFixed(1)+'px,'+Math.max(0,fall).toFixed(1)+'px)';flip.setAttribute('transform','translate(31 23) rotate('+spin.toFixed(0)+') scale('+(face>=0?Math.max(.12,face):Math.min(-.12,face)).toFixed(2)+' -1) translate(-31 -23)');
  if(drop||walk)say.style.setProperty('--sx',x<110?'-15%':x>innerWidth-180?'-85%':'-50%');
  /* walking, turning or falling: every frame. Hanging around: 14 times a second is plenty for a tail */
  if(walk||drop||Math.abs(dir-face)>.02)af=requestAnimationFrame(tick);else tm=setTimeout(function(){if(!af)af=requestAnimationFrame(tick)},70)}
 size();
 var lines=["Orders are coming.","Crew wears the hat.","Nothing leaves without a stamp.","Brok's on chain. So am I.","I am the mailman."],li=0,to;
 w.addEventListener('click',function(){drop=.001;wake();say.textContent=lines[li++%lines.length];w.classList.add('talk');clearTimeout(to);to=setTimeout(function(){w.classList.remove('talk')},2200);var c=centre(w);splat(c[0],c[2].top+6,{n:14,power:.6})});
})();

/* ---------- the TV gets dropped onto the page ---------- */
(function(){var c=$('#cnn');if(!c||c.classList.contains('min'))return;c.animate([{transform:'translateY(130%) rotate(7deg)'},{transform:'none'}],{duration:620,delay:1300,easing:OUT,fill:'backwards'})})();
})();
