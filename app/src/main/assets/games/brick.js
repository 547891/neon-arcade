/* 幻彩打砖块 — 纯 2D 弹球消砖，10 关，道具/连击/多球，精致霓虹砖块 */
(function (global) {
  'use strict';
  var C = global.Core;
  var LEVELS = [
    { name:'初识弹跳', rows:3, cols:7,  spd:330, layout:0 },
    { name:'交错之墙', rows:4, cols:7,  spd:350, layout:1 },
    { name:'菱形阵列', rows:4, cols:8,  spd:375, layout:2 },
    { name:'彩虹阶梯', rows:5, cols:8,  spd:395, layout:3 },
    { name:'中空堡垒', rows:5, cols:9,  spd:415, layout:4 },
    { name:'双翼展开', rows:5, cols:9,  spd:435, layout:5 },
    { name:'棋盘迷阵', rows:6, cols:9,  spd:455, layout:6 },
    { name:'锯齿风暴', rows:6, cols:10, spd:475, layout:7 },
    { name:'守护之环', rows:6, cols:10, spd:495, layout:8 },
    { name:'终焉之墙', rows:7, cols:10, spd:515, layout:9 }
  ];
  var COLORS = ['#f472b6','#a78bfa','#38bdf8','#34d399','#fbbf24','#fb7185','#60a5fa','#4ade80'];
  var state='brief', level=1, lives=3, score=0, combo=0, frame=0, shake=0, message='', messageT=0;
  var bricks=[], balls=[], particles=[], powerups=[], paddle={x:480}, ballSpd=330;
  var pw=1, pwT=0, touchPaddle=null;

  function rnd(a,b){ return a+Math.random()*(b-a); }
  function toast(m){ message=m; messageT=100; }

  function cellExists(layout,r,c,rows,cols){
    switch(layout){
      case 0: return true;
      case 1: return (r+c)%2===0;
      case 2: return Math.abs(c-(cols-1)/2)+r<=Math.ceil(cols/2)+1;
      case 3: return c>=r-1 && c<=cols-r;
      case 4: return !(r>1&&r<rows-1&&c>1&&c<cols-2);
      case 5: return c<2||c>=cols-2||r===0;
      case 6: return (r+c)%2===0||r%2===0;
      case 7: return !(c===Math.floor(cols/2)&&r%2===1);
      case 8: return !(r===Math.floor(rows/2)&&c>1&&c<cols-2);
      default: return true;
    }
  }
  function buildBricks(){
    bricks=[];
    var L=LEVELS[level-1], bw=64, bh=26, gap=6;
    var totalW=L.cols*(bw+gap)-gap, sx=(960-totalW)/2;
    for (var r=0;r<L.rows;r++) for (var c=0;c<L.cols;c++){
      if (!cellExists(L.layout,r,c,L.rows,L.cols)) continue;
      var hp=(L.layout>=5&&(r+c)%4===0)?2:1;
      bricks.push({ x:sx+c*(bw+gap), y:80+r*(bh+gap), w:bw, h:bh, hp:hp, maxhp:hp, color:COLORS[(r+c+level)%COLORS.length], alive:true });
    }
  }
  function startLevel(){
    buildBricks();
    ballSpd=LEVELS[level-1].spd; state='play'; paddle.x=480; pw=1; pwT=0; combo=0;
    balls=[{x:480,y:470,vx:0,vy:0,r:9,stuck:true}];
    particles=[]; powerups=[];
    toast('第 '+level+' 关 · '+LEVELS[level-1].name);
  }
  function launch(){
    for (var i=0;i<balls.length;i++) if (balls[i].stuck){ balls[i].stuck=false; var a=rnd(-.6,.6); balls[i].vx=Math.sin(a)*ballSpd; balls[i].vy=-Math.cos(a)*ballSpd; }
    C.sfx(520,.1,'triangle',.05,200);
  }
  function addBall(x,y){
    if (balls.length>=5) return;
    var a=rnd(-.5,.5); balls.push({x:x,y:y,vx:Math.sin(a)*ballSpd,vy:-Math.cos(a)*ballSpd,r:9,stuck:false});
  }
  function burst(x,y,color,n){ n=n||10; for(var i=0;i<n;i++){var a=rnd(0,6.283),s=rnd(.3,1)*150; particles.push({x:x,y:y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,life:rnd(16,30),max:30,color:color,r:rnd(1.5,3.5)});} }
  function hitPlayer(){
    if (state!=='play') return;
    lives--; shake=14; combo=0; C.sfx(140,.28,'sawtooth',.07,-80);
    balls=[{x:paddle.x,y:470,vx:0,vy:0,r:9,stuck:true}];
    pw=1; pwT=0;
    if (lives<=0){ state='over'; C.save.set('prog_brick',Math.max(parseInt(C.save.get('prog_brick','0'),10)||0,level-1)); }
  }
  function checkClear(){
    if(state!=='play')return;
    var remain=0; for(var i=0;i<bricks.length;i++) if(bricks[i].alive) remain++;
    if (remain===0){ state='clear'; C.save.best('brick',score); C.sfx(520,.3,'triangle',.07,300); if(level>=10){state='win'; C.save.set('prog_brick',10);} }
  }
  function hitBrick(br,bx,by){
    br.hp--; if(br.hp<=0){
      br.alive=false; score+=10*(1+Math.floor(combo/8)); combo++;
      burst(br.x+br.w/2,br.y+br.h/2,br.color,12); C.sfx(300+Math.min(combo,20)*8,.07,'triangle',.04,120);
      if (Math.random()<.10) powerups.push({x:br.x+br.w/2,y:br.y+br.h/2,vy:110,kind:Math.random()<.4?'m':(Math.random()<.5?'e':'l'),t:0});
      checkClear();
    } else { burst(bx,by,'#fff',5); C.sfx(200,.05,'square',.03); }
  }

  function update(dt){
    frame++;
    if(messageT>0)messageT--;
    if(shake>0)shake-=.7;
    var k=C.input.keys;
    if(k['a']||k['arrowleft']) paddle.x-=560*dt;
    if(k['d']||k['arrowright']) paddle.x+=560*dt;
    var pW=pw*60;
    if(touchPaddle!==null) paddle.x=touchPaddle;
    paddle.x=C.clamp(paddle.x,pW/2+10,960-pW/2-10);

    if(state!=='play') return;
    if(pwT>0){pwT--;if(pwT===0)pw=1;}

    for (var i=balls.length-1;i>=0;i--){
      var b=balls[i];
      if(b.stuck){ b.x=paddle.x; b.y=470; if(C.keyPress(' ')||C.keyPress('enter')){launch();} continue; }
      b.x+=b.vx*dt; b.y+=b.vy*dt;
      if(b.x<b.r){b.x=b.r;b.vx=Math.abs(b.vx);C.sfx(180,.04);}
      if(b.x>960-b.r){b.x=960-b.r;b.vx=-Math.abs(b.vx);C.sfx(180,.04);}
      if(b.y<b.r){b.y=b.r;b.vy=Math.abs(b.vy);C.sfx(180,.04);}
      if(b.y>540+b.r){ balls.splice(i,1); if(balls.length===0) hitPlayer(); continue; }
      var top=486;
      if(b.vy>0 && b.y+b.r>=top && b.y-b.r<=top+18 && Math.abs(b.x-paddle.x)<pW/2+b.r){
        b.y=top-b.r;
        var off=(b.x-paddle.x)/(pW/2);
        var sp=Math.min(700,Math.sqrt(b.vx*b.vx+b.vy*b.vy)+8);
        b.vx=Math.sin(off*1.0)*sp; b.vy=-Math.abs(Math.cos(off*1.0)*sp);
        C.sfx(240,.05,'square',.035);
      }
      for (var j=0;j<bricks.length;j++){
        var br=bricks[j]; if(!br.alive) continue;
        if(b.x+b.r>br.x && b.x-b.r<br.x+br.w && b.y+b.r>br.y && b.y-b.r<br.y+br.h){
          var overlapL=(b.x+b.r)-br.x, overlapR=(br.x+br.w)-(b.x-b.r);
          var overlapT=(b.y+b.r)-br.y, overlapB=(br.y+br.h)-(b.y-b.r);
          var m=Math.min(overlapL,overlapR,overlapT,overlapB);
          if(m===overlapL||m===overlapR) b.vx=-b.vx; else b.vy=-b.vy;
          hitBrick(br,b.x,b.y);
          break;
        }
      }
    }
    for (var ui=powerups.length-1;ui>=0;ui--){
      var u=powerups[ui]; u.y+=u.vy*dt; u.t+=.06;
      if(u.y>560){powerups.splice(ui,1);continue;}
      if(Math.abs(u.x-paddle.x)<pW/2+14 && Math.abs(u.y-494)<22){
        if(u.kind==='m'){pw=Math.min(3,pw+1);pwT=600;toast('挡板加宽！');}
        else if(u.kind==='e'){var snapshot=balls.slice();for(var q=0;q<snapshot.length;q++) addBall(snapshot[q].x,snapshot[q].y); toast('多球！');}
        else {lives=Math.min(5,lives+1);toast('生命 +1');}
        powerups.splice(ui,1); C.sfx(880,.12,'sine',.06,200);
      }
    }
    for(var pi=particles.length-1;pi>=0;pi--){var p=particles[pi];p.x+=p.vx*dt;p.y+=p.vy*dt;p.life-=dt*60;if(p.life<=0)particles.splice(pi,1);}
  }

  function draw(ctx){
    C.begin();
    var g=ctx.createLinearGradient(0,0,0,540);
    g.addColorStop(0,'#0b1030');g.addColorStop(.6,'#0a0a22');g.addColorStop(1,'#05060f');
    ctx.fillStyle=g;ctx.fillRect(0,0,960,540);
    ctx.save();ctx.strokeStyle='rgba(80,110,200,.08)';ctx.lineWidth=1;
    for(var gx=0;gx<960;gx+=48){ctx.beginPath();ctx.moveTo(gx,0);ctx.lineTo(gx,540);ctx.stroke();}
    for(var gy=0;gy<540;gy+=48){ctx.beginPath();ctx.moveTo(0,gy);ctx.lineTo(960,gy);ctx.stroke();}
    ctx.restore();
    ctx.save();ctx.strokeStyle='rgba(56,189,248,.35)';ctx.lineWidth=3;ctx.shadowColor='#38bdf8';ctx.shadowBlur=12;
    ctx.strokeRect(8,60,944,472);ctx.restore();

    ctx.save();if(shake>0)ctx.translate(rnd(-shake,shake)*.4,rnd(-shake,shake)*.4);
    for(var i=0;i<bricks.length;i++){
      var br=bricks[i];if(!br.alive)continue;
      ctx.save();
      ctx.shadowColor=br.color;ctx.shadowBlur=br.hp>1?14:8;
      C.roundRect(br.x,br.y,br.w,br.h,6,br.color);
      ctx.shadowBlur=0;
      ctx.fillStyle='rgba(255,255,255,.28)';ctx.fillRect(br.x+3,br.y+3,br.w-6,5);
      ctx.fillStyle='rgba(0,0,0,.18)';ctx.fillRect(br.x+3,br.y+br.h-7,br.w-6,4);
      if(br.maxhp>1){ctx.fillStyle='#fff';ctx.font='bold 11px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(br.hp,br.x+br.w/2,br.y+br.h/2);}
      ctx.restore();
    }
    for(var ui=0;ui<powerups.length;ui++){var u=powerups[ui];ctx.save();ctx.translate(u.x,u.y);ctx.scale(1+.15*Math.sin(u.t),1+.15*Math.sin(u.t));var c=u.kind==='m'?'#38bdf8':(u.kind==='e'?'#a78bfa':'#34d399');C.glowDot(0,0,12,c,c);ctx.fillStyle='#04121f';ctx.font='bold 13px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(u.kind==='m'?'↔':(u.kind==='e'?'×2':'+'),0,0);ctx.restore();}
    for(var bi=0;bi<balls.length;bi++){var b=balls[bi];C.glowDot(b.x,b.y,b.r,'#fef08a','#fbbf24');ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(b.x-2,b.y-3,2.5,0,6.283);ctx.fill();}
    var pW=pw*60;
    ctx.save();ctx.shadowColor='#38bdf8';ctx.shadowBlur=16;
    C.roundRect(paddle.x-pW/2,486,pW,16,8,'#38bdf8');
    ctx.shadowBlur=0;C.roundRect(paddle.x-pW/2+4,489,pW-8,4,2,'#7dd3fc');
    ctx.restore();
    for(var pi=0;pi<particles.length;pi++){var p=particles[pi];ctx.globalAlpha=Math.max(0,p.life/p.max);C.glowDot(p.x,p.y,p.r,p.color,p.color);}
    ctx.globalAlpha=1;
    ctx.restore();

    C.text('幻彩打砖块',20,26,21,'#fbcfe8','left','900');
    C.text('第 '+level+'/10 关',20,50,13,'#f9a8d4','left','700');
    C.panel(480-100,12,200,34,'rgba(8,12,30,.7)','rgba(244,114,182,.4)');
    C.text('SCORE '+score,480,29,16,'#fbbf24','center','800');
    C.text(new Array(Math.max(0,lives)+1).join('♥ '),940,26,18,'#fb7185','right','800');
    if(combo>=5)C.glowText('×'+combo+' 连击',480,52,13,'#f472b6','center','800','#f472b6',8);
    if(C.button(874,42,66,30,'返回',{size:12,fill:'rgba(120,120,150,.25)',border:'rgba(180,190,220,.5)'})){App.go('hub');return;}

    if(state==='brief'){
      C.panel(480-230,270-115,460,230,'rgba(8,12,34,.93)','#f472b6',2);
      C.text('第 '+level+' 关',480,270-76,20,'#f9a8d4','center','800');
      C.glowText(LEVELS[level-1].name,480,270-34,32,'#fce7f3','center','900','#f472b6',14);
      C.text('清空所有砖块即可过关',480,270+10,15,'#e8c8e0','center','600');
      C.text('移动：A/D / 方向键 / 触屏　点击或空格发球',480,270+38,12,'#9a7f96','center','600');
      if(C.button(480-100,270+62,200,44,'开始',{key:'enter',fill:'rgba(244,114,182,.3)',border:'#f472b6'})){C.unlockAudio();startLevel();}
    }else if(state==='clear'){
      C.panel(480-210,270-95,420,190,'rgba(8,20,40,.94)','#34d399',2);
      C.glowText('★ 关卡完成 ★',480,270-52,28,'#6ee7b7','center','900','#34d399',14);
      C.text('本关得分 '+score,480,270-10,16,'#eaf2ff','center','700');
      if(C.button(480-100,270+32,200,44,'进入下一关',{key:'enter',fill:'rgba(52,211,153,.25)',border:'#34d399'})){level++;state='brief';}
    }else if(state==='win'){
      C.panel(480-260,270-125,520,250,'rgba(8,20,40,.95)','#fbbf24',3);
      C.glowText('★ 全部通关 ★',480,270-80,30,'#fde047','center','900','#fbbf24',16);
      C.text('你击碎了终焉之墙，砖块世界重归平静',480,270-34,15,'#eaf2ff','center','600');
      C.text('最终得分 '+score+'   最高分 '+C.save.getBest('brick'),480,270+2,16,'#fbbf24','center','800');
      if(C.button(480-100,270+52,200,44,'返回游戏厅',{fill:'rgba(251,191,36,.25)',border:'#fbbf24'}))App.go('hub');
    }else if(state==='over'){
      C.panel(480-210,270-95,420,190,'rgba(40,8,20,.94)','#fb7185',2);
      C.glowText('游戏结束',480,270-52,28,'#fb7185','center','900','#fb7185',14);
      C.text('得分 '+score+' · 到达第 '+level+' 关',480,270-8,15,'#eaf2ff','center','600');
      if(C.button(480-100,270+32,200,44,'重新挑战',{fill:'rgba(251,113,133,.3)',border:'#fb7185'})){lives=3;score=0;level=1;state='brief';}
    }
    if(messageT>0&&state==='play'){ctx.globalAlpha=Math.min(1,messageT/35);C.text(message,480,150,15,'#fbcfe8','center','700');ctx.globalAlpha=1;}
    if(balls.length&&balls[0].stuck&&state==='play'){C.text('点击 / 空格 发球',480,440,14,'#93c5fd','center','700');}
  }

  function bindTouch(){
    var cv=C.canvas;if(cv._brick2TouchBound)return;cv._brick2TouchBound=true;
    function set(e){var tt=e.changedTouches[0],L=C.toLogic(tt.clientX,tt.clientY);touchPaddle=C.clamp(L.x,40,920);if(state==='play')launch();}
    cv.addEventListener('touchstart',function(e){if(state==='play'){set(e);if(e.cancelable)e.preventDefault();}},{passive:false});
    cv.addEventListener('touchmove',function(e){if(state==='play'&&touchPaddle!==null){set(e);if(e.cancelable)e.preventDefault();}},{passive:false});
    function end(){touchPaddle=null;}
    cv.addEventListener('touchend',end);cv.addEventListener('touchcancel',end);
  }

  global.App.register('brick',function(){
    return {
      enter:function(){
        state='brief';level=1;lives=3;score=0;combo=0;frame=0;shake=0;message='';messageT=0;
        paddle={x:480};balls=[];bricks=[];particles=[];powerups=[];pw=1;pwT=0;touchPaddle=null;
        buildBricks();bindTouch();installTest();
      },
      exit:function(){global.__BRICK=null;},
      update:update,draw:draw
    };
  });

  function installTest(){
    global.__BRICK={
      ready:true,
      snap:function(){var remain=0;for(var i=0;i<bricks.length;i++)if(bricks[i].alive)remain++;return{state:state,level:level,lives:lives,score:score,remain:remain,total:bricks.length,stuck:balls.length?balls[0].stuck:false,frame:frame};},
      start:function(){startLevel();},
      launch:function(){launch();},
      clearAll:function(){for(var i=0;i<bricks.length;i++)bricks[i].alive=false;score+=100;if(state==='play'){state='clear';if(level>=10){state='win';C.save.set('prog_brick',10);}}},
      next:function(){level++;state='brief';},
      setLevel:function(n){level=C.clamp(n|0,1,10);}
    };
  }
})(window);
