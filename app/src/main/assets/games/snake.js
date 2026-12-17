/* 霓虹贪吃蛇 — 纯 2D 网格贪吃蛇，10 关，障碍/加速/连吃，圆润霓虹蛇身 */
(function (global) {
  'use strict';
  var C = global.Core;
  var LEVELS = [
    { name:'苏醒',   target:6,  interval:16, col:'#34d399', obstacles:0 },
    { name:'加速',   target:9,  interval:14, col:'#22d3ee', obstacles:0 },
    { name:'回旋',   target:12, interval:12, col:'#38bdf8', obstacles:4 },
    { name:'迷宫心', target:15, interval:11, col:'#818cf8', obstacles:8 },
    { name:'疾行',   target:18, interval:10, col:'#a78bfa', obstacles:10 },
    { name:'蛇影',   target:22, interval:9,  col:'#c084fc', obstacles:14 },
    { name:'霓虹雨', target:26, interval:8,  col:'#f472b6', obstacles:16 },
    { name:'极速',   target:30, interval:7,  col:'#fb7185', obstacles:20 },
    { name:'盘龙',   target:34, interval:6,  col:'#fbbf24', obstacles:24 },
    { name:'终焉之蛇',target:40, interval:5,  col:'#ef4444', obstacles:28 }
  ];
  var COLS=30, ROWS=18, CELL=26, BX=(960-COLS*CELL)/2, BY=(540-ROWS*CELL)/2;
  var state='brief', level=1, score=0, frame=0, tick=0, interval=16, shake=0, message='', messageT=0;
  var snake=[], dir={x:1,y:0}, nextDir={x:1,y:0}, food=null, obstacles=[], particles=[];
  var foodPulse=0, swipeStart=null, testFreeze=false;

  function rnd(a,b){ return a+Math.random()*(b-a); }
  function toast(m){ message=m; messageT=100; }
  function cx(gx){ return BX+gx*CELL+CELL/2; }
  function cy(gy){ return BY+gy*CELL+CELL/2; }

  function nearSnake(x,y){ for(var i=0;i<snake.length;i++) if(snake[i].x===x&&snake[i].y===y) return true; return false; }
  function isObstacle(x,y){ for(var i=0;i<obstacles.length;i++) if(obstacles[i].x===x&&obstacles[i].y===y) return true; return false; }
  function spawnFood(){
    var fx,fy,tries=0;
    do{ fx=(Math.random()*COLS)|0; fy=(Math.random()*ROWS)|0; tries++; }while(tries<80&&(nearSnake(fx,fy)||isObstacle(fx,fy)));
    food={x:fx,y:fy,kind:Math.random()<.15?'gold':'normal'};
  }
  function startLevel(){
    state='play'; score=0; frame=0; tick=0; shake=0; interval=LEVELS[level-1].interval;
    snake=[{x:8,y:9},{x:7,y:9},{x:6,y:9}];
    dir={x:1,y:0}; nextDir={x:1,y:0}; particles=[]; obstacles=[];
    var oc=LEVELS[level-1].obstacles;
    for(var o=0;o<oc;o++){
      var ox,oy,tries=0;
      do{ ox=2+((Math.random()*(COLS-4))|0); oy=2+((Math.random()*(ROWS-4))|0); tries++; }
      while(tries<25&&(nearSnake(ox,oy)||isObstacle(ox,oy)||(oy===9&&ox<12)));
      obstacles.push({x:ox,y:oy});
    }
    spawnFood(); toast('第 '+level+' 关 · '+LEVELS[level-1].name);
  }
  function changeDir(nx,ny){ if(nx===-dir.x&&ny===-dir.y) return; nextDir={x:nx,y:ny}; }
  function burst(x,y,color,n){ n=n||10;for(var i=0;i<n;i++){var a=rnd(0,6.283),s=rnd(.3,1)*130;particles.push({x:x,y:y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,life:rnd(14,28),max:28,color:color,r:rnd(1.5,3.5)});} }
  function step(){
    dir=nextDir;
    var nx=snake[0].x+dir.x, ny=snake[0].y+dir.y;
    if(nx<0||nx>=COLS||ny<0||ny>=ROWS||nearSnake(nx,ny)||isObstacle(nx,ny)){
      state='over'; shake=12; C.sfx(140,.25,'sawtooth',.06,-80);
      C.save.set('prog_snake',Math.max(parseInt(C.save.get('prog_snake','0'),10)||0,level-1));
      return;
    }
    var ate=food&&nx===food.x&&ny===food.y;
    snake.unshift({x:nx,y:ny});
    if(!ate){ snake.pop(); }
    else{
      var gain=food.kind==='gold'?2:1;
      score+=gain; burst(cx(nx),cy(ny),food.kind==='gold'?'#fbbf24':'#fb7185',14);
      C.sfx(440+Math.min(score,40)*10,.08,'sine',.05,100);
      if(score>=LEVELS[level-1].target){
        state='clear'; C.save.best('snake',score); C.sfx(560,.3,'triangle',.07,300);
        if(level>=10){state='win';C.save.set('prog_snake',10);}
        return;
      }
      spawnFood();
    }
  }

  function update(dt){
    frame++; foodPulse+=.05;
    if(messageT>0)messageT--;
    if(shake>0)shake-=.7;
    for(var pi=particles.length-1;pi>=0;pi--){var p=particles[pi];p.x+=p.vx*dt;p.y+=p.vy*dt;p.life-=dt*60;if(p.life<=0)particles.splice(pi,1);}
    if(state!=='play') return;
    var k=C.input.keys;
    if(k['arrowup']||k['w']) changeDir(0,-1);
    else if(k['arrowdown']||k['s']) changeDir(0,1);
    else if(k['arrowleft']||k['a']) changeDir(-1,0);
    else if(k['arrowright']||k['d']) changeDir(1,0);
    if(testFreeze) return;
    tick+=dt*60;
    if(tick>=interval){ tick=0; step(); }
  }

  function draw(ctx){
    C.begin();
    var LV=LEVELS[level-1];
    var g=ctx.createLinearGradient(0,0,0,540);
    g.addColorStop(0,'#081826');g.addColorStop(1,'#050810');
    ctx.fillStyle=g;ctx.fillRect(0,0,960,540);
    // 棋盘
    ctx.save();
    ctx.fillStyle='rgba(10,22,42,.85)';
    ctx.fillRect(BX-4,BY-4,COLS*CELL+8,ROWS*CELL+8);
    ctx.strokeStyle='rgba(56,189,248,.5)';ctx.lineWidth=2;ctx.shadowColor='#38bdf8';ctx.shadowBlur=10;
    ctx.strokeRect(BX-4,BY-4,COLS*CELL+8,ROWS*CELL+8);
    ctx.shadowBlur=0;
    ctx.strokeStyle='rgba(56,120,180,.10)';ctx.lineWidth=1;
    for(var gx=0;gx<=COLS;gx++){ctx.beginPath();ctx.moveTo(BX+gx*CELL,BY);ctx.lineTo(BX+gx*CELL,BY+ROWS*CELL);ctx.stroke();}
    for(var gy=0;gy<=ROWS;gy++){ctx.beginPath();ctx.moveTo(BX,BY+gy*CELL);ctx.lineTo(BX+COLS*CELL,BY+gy*CELL);ctx.stroke();}
    ctx.restore();

    ctx.save();if(shake>0)ctx.translate(rnd(-shake,shake)*.4,rnd(-shake,shake)*.4);
    // 障碍
    for(var o=0;o<obstacles.length;o++){
      var ob=obstacles[o];
      ctx.save();ctx.shadowColor='#475569';ctx.shadowBlur=6;
      C.roundRect(BX+ob.x*CELL+3,BY+ob.y*CELL+3,CELL-6,CELL-6,5,'#334155','#64748b',1.5);
      ctx.shadowBlur=0;ctx.fillStyle='rgba(255,255,255,.06)';ctx.fillRect(BX+ob.x*CELL+6,BY+ob.y*CELL+6,CELL-12,5);ctx.restore();
    }
    // 食物
    if(food){
      var fx=cx(food.x),fy=cy(food.y),pulse=1+.12*Math.sin(foodPulse*2);
      ctx.save();ctx.translate(fx,fy);ctx.scale(pulse,pulse);
      var fc=food.kind==='gold'?'#fbbf24':'#fb7185';
      C.glowDot(0,0,CELL*.32,fc,fc);
      ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(-3,-3,3,0,6.283);ctx.fill();
      ctx.strokeStyle=fc;ctx.lineWidth=2;ctx.globalAlpha=.55;
      ctx.beginPath();ctx.arc(0,0,CELL*.46,0,6.283);ctx.stroke();ctx.globalAlpha=1;
      ctx.restore();
    }
    // 蛇身（从尾到头，圆润连接）
    var col=LV.col;
    for(var i=snake.length-1;i>=0;i--){
      var seg=snake[i], sx=cx(seg.x),sy=cy(seg.y);
      var isHead=i===0, r=(CELL/2-2)*(isHead?1.02:(1-i*0.012));
      ctx.save();
      ctx.shadowColor=col;ctx.shadowBlur=isHead?16:8;
      ctx.fillStyle=isHead?'#eafdf5':col;
      ctx.globalAlpha=Math.max(.55,1-i*0.02);
      if(isHead){
        C.roundRect(sx-r,sy-r,r*2,r*2,9,ctx.fillStyle);
        // 眼睛（朝行进方向）
        ctx.shadowBlur=0;ctx.fillStyle='#0b1a18';
        var ex=dir.x*4, ey=dir.y*4;
        var px1 = dir.x!==0 ? ex : -5, py1 = dir.x!==0 ? -6 : ey;
        var px2 = dir.x!==0 ? ex : 5,  py2 = dir.x!==0 ? 6  : ey;
        ctx.beginPath();ctx.arc(sx+px1,sy+py1,2.6,0,6.283);ctx.fill();
        ctx.beginPath();ctx.arc(sx+px2,sy+py2,2.6,0,6.283);ctx.fill();
      } else {
        ctx.beginPath();ctx.arc(sx,sy,r*.86,0,6.283);ctx.fill();
      }
      ctx.restore();
    }
    // 粒子
    for(var qi=0;qi<particles.length;qi++){var pp=particles[qi];ctx.globalAlpha=Math.max(0,pp.life/pp.max);C.glowDot(pp.x,pp.y,pp.r,pp.color,pp.color);}
    ctx.globalAlpha=1;
    ctx.restore();

    // HUD
    C.text('霓虹贪吃蛇',20,26,21,'#6ee7b7','left','900');
    C.text('第 '+level+'/10 关',20,50,13,'#a7f3d0','left','700');
    C.panel(480-110,12,220,34,'rgba(8,12,30,.7)','rgba(52,211,153,.4)');
    C.text('长度 '+(snake.length||3)+' / '+LV.target,480,29,16,'#fbbf24','center','800');
    C.progressBar(480-110,52,220,7,score/LV.target,LV.col);
    if(state==='play')C.text('方向键 / WASD / 滑动转向',480,518,13,'#8fa3c8','center','600');
    if(C.button(874,42,66,30,'返回',{size:12,fill:'rgba(120,120,150,.25)',border:'rgba(180,190,220,.5)'})){App.go('hub');return;}

    if(state==='brief'){
      C.panel(480-240,270-120,480,240,'rgba(8,12,34,.94)',LV.col,2);
      C.text('第 '+level+' 关',480,270-80,20,'#a7f3d0','center','800');
      C.glowText(LV.name,480,270-38,32,'#eafdf5','center','900',LV.col,14);
      C.text('目标：吃到 '+LV.target+' 个能量豆'+(LV.obstacles?'　当心障碍':''),480,270+6,15,'#c8e8dd','center','600');
      C.text('方向键 / WASD / 滑动转向　金色豆 +2',480,270+36,12,'#8fb8a8','center','600');
      if(C.button(480-100,270+62,200,44,'开始',{key:'enter',fill:'rgba(52,211,153,.3)',border:LV.col})){C.unlockAudio();startLevel();}
    }else if(state==='clear'){
      C.panel(480-210,270-95,420,190,'rgba(8,20,40,.94)','#34d399',2);
      C.glowText('★ 关卡完成 ★',480,270-52,28,'#6ee7b7','center','900','#34d399',14);
      C.text('本关长度 '+snake.length,480,270-10,16,'#eaf2ff','center','700');
      if(C.button(480-100,270+32,200,44,'进入下一关',{key:'enter',fill:'rgba(52,211,153,.25)',border:'#34d399'})){level++;state='brief';}
    }else if(state==='win'){
      C.panel(480-260,270-125,520,250,'rgba(8,20,40,.95)','#fbbf24',3);
      C.glowText('★ 全部通关 ★',480,270-80,30,'#fde047','center','900','#fbbf24',16);
      C.text('你成为了终极霓虹之蛇',480,270-34,15,'#eaf2ff','center','600');
      C.text('最高分 '+C.save.getBest('snake'),480,270+2,17,'#fbbf24','center','800');
      if(C.button(480-100,270+52,200,44,'返回游戏厅',{fill:'rgba(251,191,36,.25)',border:'#fbbf24'}))App.go('hub');
    }else if(state==='over'){
      C.panel(480-210,270-95,420,190,'rgba(40,8,20,.94)','#fb7185',2);
      C.glowText('游戏结束',480,270-52,28,'#fb7185','center','900','#fb7185',14);
      C.text('长度 '+snake.length+' · 到达第 '+level+' 关',480,270-8,15,'#eaf2ff','center','600');
      if(C.button(480-100,270+32,200,44,'重新挑战',{fill:'rgba(251,113,133,.3)',border:'#fb7185'})){score=0;level=1;state='brief';}
    }
    if(messageT>0&&state==='play'){ctx.globalAlpha=Math.min(1,messageT/35);C.text(message,480,100,15,'#a7f3d0','center','700');ctx.globalAlpha=1;}
  }

  function bindTouch(){
    var cv=C.canvas;if(cv._snake2TouchBound)return;cv._snake2TouchBound=true;
    cv.addEventListener('touchstart',function(e){var t=e.changedTouches[0];swipeStart={x:t.clientX,y:t.clientY};if(e.cancelable)e.preventDefault();},{passive:false});
    cv.addEventListener('touchmove',function(e){if(!swipeStart)return;var t=e.changedTouches[0],dx=t.clientX-swipeStart.x,dy=t.clientY-swipeStart.y;
      if(Math.abs(dx)>24||Math.abs(dy)>24){
        if(Math.abs(dx)>Math.abs(dy)) changeDir(dx>0?1:-1,0); else changeDir(0,dy>0?1:-1);
        swipeStart={x:t.clientX,y:t.clientY};
      }
      if(e.cancelable)e.preventDefault();},{passive:false});
    function end(){swipeStart=null;}
    cv.addEventListener('touchend',end);cv.addEventListener('touchcancel',end);
  }

  global.App.register('snake',function(){
    return {
      enter:function(){
        state='brief';level=1;score=0;frame=0;tick=0;shake=0;message='';messageT=0;foodPulse=0;
        snake=[];obstacles=[];particles=[];food=null;dir={x:1,y:0};nextDir={x:1,y:0};
        bindTouch();installTest();
      },
      exit:function(){global.__SNAKE=null;},
      update:update,draw:draw
    };
  });

  function installTest(){
    global.__SNAKE={
      ready:true,
      snap:function(){return{state:state,level:level,eaten:score,target:LEVELS[level-1].target,score:score,len:snake.length,hx:snake[0]?snake[0].x:0,hy:snake[0]?snake[0].y:0,frame:frame};},
      start:function(){startLevel();},
      freeze:function(on){ testFreeze=!!on; },
      eat:function(){
        if(state!=='play'||!food)return;
        score+=food.kind==='gold'?2:1; burst(cx(food.x),cy(food.y),'#fb7185',10);
        if(score>=LEVELS[level-1].target){state='clear';if(level>=10){state='win';C.save.set('prog_snake',10);}return;}
        spawnFood();
      },
      next:function(){level++;state='brief';},
      setLevel:function(n){level=C.clamp(n|0,1,10);},
      turn:function(dx,dy){changeDir(dx,dy);}
    };
  }
})(window);
