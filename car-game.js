import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js";

const canvas=document.getElementById("drive-canvas");
if(canvas){
 const field=document.getElementById("drive-field"), start=document.getElementById("drive-start"), left=document.getElementById("drive-left"), right=document.getElementById("drive-right");
 const score=document.getElementById("drive-score"), speedLabel=document.getElementById("drive-speed"), status=document.getElementById("drive-status"), hint=document.getElementById("drive-hint");
 const scene=new THREE.Scene(); scene.background=new THREE.Color(0x081323); scene.fog=new THREE.Fog(0x081323,52,115);
 const camera=new THREE.PerspectiveCamera(48,1,.1,180);
 const renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:"low-power"}); renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5)); renderer.shadowMap.enabled=true; renderer.shadowMap.type=THREE.PCFSoftShadowMap; renderer.toneMapping=THREE.ACESFilmicToneMapping; renderer.toneMappingExposure=1.25;
 scene.add(new THREE.HemisphereLight(0x9fcaff,0x102018,2.1)); const sun=new THREE.DirectionalLight(0xffe2bb,3.1); sun.position.set(-18,32,-12); sun.castShadow=true; sun.shadow.mapSize.set(1024,1024); scene.add(sun);
 const mat=(color,roughness=.7,metalness=0,emissive=0)=>new THREE.MeshStandardMaterial({color,roughness,metalness,emissive,emissiveIntensity:emissive?1.4:0});
 const ground=new THREE.Mesh(new THREE.PlaneGeometry(150,130),mat(0x163627)); ground.rotation.x=-Math.PI/2;ground.position.y=-.18;ground.receiveShadow=true;scene.add(ground);
 // The circuit is a real oval road mesh, with an infield, curbs and a trackside island map.
 const roadShape=new THREE.Shape(); roadShape.absellipse(0,0,25,18,0,Math.PI*2,false,0); const inner=new THREE.Path(); inner.absellipse(0,0,17.2,10.2,0,Math.PI*2,true,0); roadShape.holes.push(inner);
 const road=new THREE.Mesh(new THREE.ShapeGeometry(roadShape,96),mat(0x222d3a,.92));road.rotation.x=-Math.PI/2;road.position.y=.015;road.receiveShadow=true;scene.add(road);
 function ovalLine(rx,rz,color,r=.085,y=.08){const pts=[];for(let i=0;i<=180;i++){let a=i/180*Math.PI*2;pts.push(new THREE.Vector3(rx*Math.cos(a),y,rz*Math.sin(a)));}const line=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),180,r,6,true),mat(color,.35,.1,color));scene.add(line);}
 ovalLine(24.5,17.5,0x36d9ff,.1,.09);ovalLine(17.6,10.6,0xff7a59,.09,.08);
 // Start/finish stripe across the track.
 for(let i=0;i<12;i++){const tile=new THREE.Mesh(new THREE.BoxGeometry(.42,.035,.58),mat(i%2?0xe8f3ff:0x18243a));tile.position.set(-.25,.1,-13.65+i*.58);scene.add(tile);}
 // low-poly trees and lights make the track read as a mapped island.
 for(let i=0;i<56;i++){const a=i*2.399, radius=30+(i%5)*1.7,x=Math.cos(a)*radius,z=Math.sin(a)*radius*.73;const h=1.3+(i%4)*.35;const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.12,.18,h*.55,5),mat(0x805635));trunk.position.set(x,h*.28,z);scene.add(trunk);const crown=new THREE.Mesh(new THREE.ConeGeometry(.85+(i%3)*.16,h,6),mat(i%4===0?0x39a879:0x237b5a));crown.position.set(x,h*.9,z);crown.castShadow=true;scene.add(crown);}
 for(let i=0;i<16;i++){let a=i/16*Math.PI*2,x=27*Math.cos(a),z=20*Math.sin(a);const pole=new THREE.Mesh(new THREE.CylinderGeometry(.07,.09,2.8,6),mat(0x455269,.45,.4));pole.position.set(x,1.35,z);scene.add(pole);const bulb=new THREE.Mesh(new THREE.SphereGeometry(.18,10,8),new THREE.MeshBasicMaterial({color:0x55dfff}));bulb.position.set(x,2.8,z);scene.add(bulb);const glow=new THREE.PointLight(0x37cfff,9,9,2);glow.position.copy(bulb.position);scene.add(glow);}
 // Sports car built from detailed 3D primitives, no external assets.
 const car=new THREE.Group();const shell=mat(0xff654f,.28,.55,0x401006), glass=new THREE.MeshPhysicalMaterial({color:0x9bd8ff,metalness:.55,roughness:.14,transparent:true,opacity:.82});const rubber=mat(0x11151d,.94), trim=mat(0xbcecff,.28,.55,0x163d58);
 const body=new THREE.Mesh(new THREE.BoxGeometry(2.05,.58,3.8),shell);body.position.y=.67;body.castShadow=true;car.add(body);
 const hood=new THREE.Mesh(new THREE.BoxGeometry(1.82,.23,1.2),shell);hood.position.set(0,.98,-1.05);car.add(hood);
 const cabin=new THREE.Mesh(new THREE.BoxGeometry(1.48,.68,1.65),glass);cabin.position.set(0,1.12,.2);cabin.castShadow=true;car.add(cabin);
 const roof=new THREE.Mesh(new THREE.BoxGeometry(1.43,.12,.9),shell);roof.position.set(0,1.5,.23);car.add(roof);
 for(const x of [-.99,.99])for(const z of [-1.18,1.18]){const wheel=new THREE.Mesh(new THREE.CylinderGeometry(.38,.38,.24,14),rubber);wheel.rotation.z=Math.PI/2;wheel.position.set(x,.42,z);wheel.castShadow=true;car.add(wheel);}
 for(const x of [-.99,.99]){const rim=new THREE.Mesh(new THREE.CylinderGeometry(.2,.2,.255,16),mat(0x9fb8ce,.25,.8));rim.rotation.z=Math.PI/2;rim.position.set(x*1.015,.42,0);car.add(rim);}
 const spoilerBar=new THREE.Mesh(new THREE.BoxGeometry(1.8,.12,.22),mat(0xff8974,.25,.5));spoilerBar.position.set(0,1.15,1.82);car.add(spoilerBar);for(const x of [-.62,.62]){const support=new THREE.Mesh(new THREE.BoxGeometry(.1,.35,.1),mat(0xddeaff,.35,.35));support.position.set(x,1.01,1.82);car.add(support);}
 const bumper=new THREE.Mesh(new THREE.BoxGeometry(1.95,.18,.15),mat(0x202a3b,.35,.55));bumper.position.set(0,.42,-1.95);car.add(bumper);
 for(const x of [-.66,.66]){const lamp=new THREE.Mesh(new THREE.BoxGeometry(.42,.16,.08),new THREE.MeshBasicMaterial({color:0xc7f1ff}));lamp.position.set(x,.83,-1.94);car.add(lamp);const tail=new THREE.Mesh(new THREE.BoxGeometry(.42,.14,.08),new THREE.MeshBasicMaterial({color:0xff302b}));tail.position.set(x,.78,1.94);car.add(tail);}
 scene.add(car); car.position.set(0,0,-14.1);
 const rival=new THREE.Group();const rb=new THREE.Mesh(new THREE.BoxGeometry(1.8,.55,3.2),mat(0x34a8ff,.3,.5,0x061f42));rb.position.y=.62;rival.add(rb);const rc=new THREE.Mesh(new THREE.BoxGeometry(1.35,.58,1.4),glass);rc.position.set(0,1,.1);rival.add(rc);scene.add(rival);
 const clock=new THREE.Clock();
 let carX=1.2,carZ=-14.1,yaw=-Math.PI/2,speed=0,lap=0,playing=false,oldX=carX,renderAccumulator=0;
 const keys=new Set(); const controls={up:false,down:false,left:false,right:false};
 function resize(){const w=field.clientWidth,h=field.clientHeight;if(!w||!h)return;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();}
 new ResizeObserver(resize).observe(field);resize();
 function setHeld(button,key){if(!button)return;button.addEventListener("pointerdown",e=>{e.preventDefault();button.setPointerCapture(e.pointerId);controls[key]=true;});for(const name of ["pointerup","pointercancel","lostpointercapture"]){button.addEventListener(name,()=>{controls[key]=false;});}}
 setHeld(document.getElementById("drive-forward"),"up");setHeld(document.getElementById("drive-brake"),"down");setHeld(left,"left");setHeld(right,"right");
 const bindings={ArrowUp:"up",w:"up",W:"up",ArrowDown:"down",s:"down",S:"down",ArrowLeft:"left",a:"left",A:"left",ArrowRight:"right",d:"right",D:"right"};
 window.addEventListener("keydown",e=>{if(bindings[e.key]){e.preventDefault();keys.add(e.key);}});window.addEventListener("keyup",e=>keys.delete(e.key));window.addEventListener("blur",()=>{keys.clear();Object.keys(controls).forEach(k=>controls[k]=false);});
 function held(k){return controls[k]||["up","down","left","right"].some(name=>bindings[keyNameFor(name)]===k&&keys.has(keyNameFor(name)));}
 function keyNameFor(name){return ({up:"ArrowUp",down:"ArrowDown",left:"ArrowLeft",right:"ArrowRight"})[name];}
 start.addEventListener("click",()=>{playing=true;carX=1.2;carZ=-14.1;yaw=-Math.PI/2;speed=0;lap=0;oldX=carX;score.textContent="0";speedLabel.textContent="0 km/h";status.textContent="RACE ON";hint.textContent="WASD / arrows: drive ? complete 3 laps";start.textContent="Restart race";});
 const clock3=new THREE.Clock();let lastFrame=0;
 function frame(now=0){requestAnimationFrame(frame);if(now-lastFrame<32)return;lastFrame=now;const dt=Math.min(clock3.getDelta(),.06);if(playing){const gas=held("up"),reverse=held("down"),steer=(held("left")?-1:0)+(held("right")?1:0);if(gas)speed=Math.min(25,speed+18*dt);else if(reverse)speed=Math.max(-9,speed-20*dt);else speed*=Math.pow(.965,dt*60);if(Math.abs(speed)<.025)speed=0;
 const outer=(carX*carX)/(24.5*24.5)+(carZ*carZ)/(17.5*17.5);const inner=(carX*carX)/(17.3*17.3)+(carZ*carZ)/(10.3*10.3);const onRoad=outer<=1&&inner>=1;const steerPower=Math.min(1,Math.abs(speed)/5);yaw+=steer*dt*1.65*steerPower*Math.sign(speed||1);if(!onRoad)speed*=Math.pow(.91,dt*60);
 const forwardX=-Math.sin(yaw),forwardZ=-Math.cos(yaw);carX+=forwardX*speed*dt;carZ+=forwardZ*speed*dt;
 // Count a lap only when the car crosses the start line on the upper straight.
 if(oldX<0&&carX>=0&&carZ<-12.2&&forwardX>0){lap++;score.textContent=String(lap);if(lap>=3){playing=false;status.textContent="FINISH";hint.textContent="Three laps complete. Nice driving!";start.textContent="Race again";}}
 oldX=carX;car.position.set(carX,0,carZ);car.rotation.y=yaw;speedLabel.textContent=`${Math.round(Math.abs(speed)*9)} km/h`;status.textContent=onRoad?"RACE ON":"OFF TRACK";}
 const forward=new THREE.Vector3(-Math.sin(yaw),0,-Math.cos(yaw));const desired=new THREE.Vector3(carX-forward.x*9,6.2,carZ-forward.z*9);camera.position.lerp(desired,.12);camera.lookAt(carX+forward.x*3,.7,carZ+forward.z*3);renderer.render(scene,camera);}
 frame();
}
