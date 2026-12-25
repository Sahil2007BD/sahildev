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
 for(const x of [-.66,.66]){const lamp=new THREE.Mesh(new THREE.BoxGeometry(.42,.16,.08),new THREE.MeshBasicMaterial({color:0xc7f1ff}));lamp.position.set(x,.83,-1.94);car.add(lamp);const tail=new THREE.Mesh(new THREE.BoxGeometry(.42,.14,.08),new THREE.MeshBasicMaterial({color:0xff302b}));tail.position.set(x,.78,1.94);car.add(tail);}
 scene.add(car); car.position.set(0,0,-14.1);
 const rival=new THREE.Group();const rb=new THREE.Mesh(new THREE.BoxGeometry(1.8,.55,3.2),mat(0x34a8ff,.3,.5,0x061f42));rb.position.y=.62;rival.add(rb);const rc=new THREE.Mesh(new THREE.BoxGeometry(1.35,.58,1.4),glass);rc.position.set(0,1,.1);rival.add(rc);scene.add(rival);
 const clock=new THREE.Clock();let angle=-Math.PI/2,lap=0,elapsed=0,playing=false,steer=0,oldAngle=angle,lapIndex=0;const keys=new Set();
 function resize(){const w=field.clientWidth,h=field.clientHeight;if(!w||!h)return;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();}new ResizeObserver(resize).observe(field);resize();
 camera.position.set(-9,6.4,0); camera.lookAt(0,.5,0); renderer.render(scene,camera);
 function keydown(e){if(["ArrowLeft","ArrowRight","a","d","A","D"].includes(e.key)){e.preventDefault();keys.add(e.key);}}function keyup(e){keys.delete(e.key);}window.addEventListener("keydown",keydown);window.addEventListener("keyup",keyup);
 const press=(dir)=>{steer=dir;setTimeout(()=>{if(steer===dir)steer=0;},180)};left.addEventListener("pointerdown",()=>press(-1));right.addEventListener("pointerdown",()=>press(1));
 start.addEventListener("click",()=>{playing=true;elapsed=0;lap=0;angle=-Math.PI/2;oldAngle=angle;lapIndex=0;score.textContent="0";status.textContent="RACE ON";hint.textContent="Follow the circuit and complete laps";start.textContent="Restart race";});
 function frame(){requestAnimationFrame(frame);const dt=Math.min(clock.getDelta(),.05);if(playing){elapsed+=dt;const turn=(keys.has("ArrowLeft")||keys.has("a")||keys.has("A")?-1:0)+(keys.has("ArrowRight")||keys.has("d")||keys.has("D")?1:0)+(steer||0);angle+=dt*(.58+Math.min(elapsed,8)*.018)*turn;const x=21.1*Math.cos(angle),z=14.1*Math.sin(angle);car.position.set(x,0,z);const dx=-21.1*Math.sin(angle),dz=14.1*Math.cos(angle);car.rotation.y=-Math.atan2(dz,dx);const nextLapIndex=Math.floor((angle+Math.PI/2)/(Math.PI*2));if(nextLapIndex!==lapIndex){lap+=Math.abs(nextLapIndex-lapIndex);lapIndex=nextLapIndex;score.textContent=String(lap);if(lap>=3){playing=false;status.textContent="FINISHED";hint.textContent="Podium finish! Start a new race to go again.";}}oldAngle=angle;const ra=angle+.9;const rx=21.1*Math.cos(ra),rz=14.1*Math.sin(ra);rival.position.set(rx,0,rz);rival.rotation.y=-Math.atan2(-21.1*Math.sin(ra),14.1*Math.cos(ra));speedLabel.textContent=`${playing?Math.round(118+Math.abs(turn)*12):0} km/h`;}
 const tangent=new THREE.Vector3(-21.1*Math.sin(angle),0,14.1*Math.cos(angle)).normalize();const behind=tangent.clone().multiplyScalar(-9);const desired=new THREE.Vector3(car.position.x+behind.x,6.4,car.position.z+behind.z);camera.position.lerp(desired,.085);camera.lookAt(car.position.x,0.5,car.position.z);renderer.render(scene,camera);}
 frame();
}
