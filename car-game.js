import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js";

const canvas = document.getElementById("drive-canvas");
if (canvas) {
    const field = document.getElementById("drive-field");
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x9bc9df);
    scene.fog = new THREE.Fog(0x9bc9df, 80, 230);
    const camera = new THREE.PerspectiveCamera(56, 1, .1, 320);
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "low-power" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.2;

    scene.add(new THREE.HemisphereLight(0xd9f0ff, 0x52664d, 2.3));
    const sun = new THREE.DirectionalLight(0xffedcf, 3.2);
    sun.position.set(-45, 75, -35); sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024); scene.add(sun);
    const material = (color, roughness = .82, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });

    // A calm, closed highland route with long bends and gradual elevation changes.
    const routePoints = [
        [-65, 2, -38], [-48, 4, -12], [-26, 6, 14], [-5, 4, 29], [20, 7, 23],
        [48, 5, 7], [62, 3, -17], [43, 5, -43], [13, 8, -52], [-17, 5, -48], [-43, 3, -54]
    ].map(([x, y, z]) => new THREE.Vector3(x, y, z));
    const route = new THREE.CatmullRomCurve3(routePoints, true, "centripetal");
    const routeLength = route.getLength();
    const samples = 480, halfRoad = 4.4, roadVerts = [], roadIdx = [], edgeLeft = [], edgeRight = [];
    const centerSamples = [];
    for (let i = 0; i <= samples; i++) {
        const t = i / samples, point = route.getPointAt(t), tangent = route.getTangentAt(t).normalize();
        const right = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize();
        centerSamples.push(point.clone());
        for (const side of [-1, 1]) {
            const p = point.clone().addScaledVector(right, side * halfRoad);
            roadVerts.push(p.x, p.y + .055, p.z);
        }
        edgeLeft.push(point.clone().addScaledVector(right, -halfRoad));
        edgeRight.push(point.clone().addScaledVector(right, halfRoad));
        if (i < samples) { const j = i * 2; roadIdx.push(j, j + 1, j + 2, j + 1, j + 3, j + 2); }
    }
    const roadGeo = new THREE.BufferGeometry();
    roadGeo.setAttribute("position", new THREE.Float32BufferAttribute(roadVerts, 3));
    roadGeo.setIndex(roadIdx); roadGeo.computeVertexNormals();
    const asphaltCanvas=document.createElement("canvas");asphaltCanvas.width=256;asphaltCanvas.height=256;const asphaltCtx=asphaltCanvas.getContext("2d");asphaltCtx.fillStyle="#50585a";asphaltCtx.fillRect(0,0,256,256);let seed=1979;for(let i=0;i<1800;i++){seed=(seed*1664525+1013904223)>>>0;const x=seed%256;seed=(seed*1664525+1013904223)>>>0;const y=seed%256;const v=seed%42;asphaltCtx.fillStyle=`rgba(${v+90},${v+91},${v+88},.22)`;asphaltCtx.fillRect(x,y,1+(seed%2),1+(seed%2));}const asphaltMap=new THREE.CanvasTexture(asphaltCanvas);asphaltMap.wrapS=THREE.RepeatWrapping;asphaltMap.wrapT=THREE.RepeatWrapping;asphaltMap.repeat.set(1,18);asphaltMap.colorSpace=THREE.SRGBColorSpace;
    const roadMat=material(0xffffff,.97);roadMat.map=asphaltMap;roadMat.bumpMap=asphaltMap;roadMat.bumpScale=.045;roadMat.needsUpdate=true;const road = new THREE.Mesh(roadGeo, roadMat); road.receiveShadow = true; scene.add(road);
    function tube(points, radius, color) {
        const path = new THREE.CatmullRomCurve3(points);
        const mesh = new THREE.Mesh(new THREE.TubeGeometry(path, samples, radius, 5, false), material(color, .75));
        scene.add(mesh);
    }
    tube(edgeLeft, .11, 0xe6e2d6); tube(edgeRight, .11, 0xe6e2d6);
    const centerMark = material(0xe5dfc5,.85);for(let i=8;i<samples;i+=24){const p=centerSamples[i],tangent=route.getTangentAt(i/samples).normalize();const dash=new THREE.Mesh(new THREE.BoxGeometry(.14,.035,2.1),centerMark);dash.position.set(p.x,p.y+.105,p.z);dash.rotation.y=Math.atan2(-tangent.x,-tangent.z);scene.add(dash);}

    // Rolling terrain follows the route valley, with soft ridges rising away from the road.
    const grid = 76, span = 190, terrainVerts = [], terrainIdx = [];
    for (let iz = 0; iz <= grid; iz++) for (let ix = 0; ix <= grid; ix++) {
        const x = -span / 2 + span * ix / grid, z = -span / 2 + span * iz / grid;
        let near = Infinity, baseY = 0;
        for (let j = 0; j < centerSamples.length; j += 3) {
            const q = centerSamples[j], d = (x-q.x)*(x-q.x) + (z-q.z)*(z-q.z);
            if (d < near) { near = d; baseY = q.y; }
        }
        const dist = Math.sqrt(near);
        const hillFade = THREE.MathUtils.smoothstep(dist, 5.2, 20);
        const roll = (Math.sin(x * .055 + z * .025) * 1.1 + Math.cos(z * .042 - x * .018) * .8 + Math.sin(x*.11)*.45) * hillFade;
        const y = baseY - .16 + Math.max(0, dist - 5.4) * .34 + roll;
        terrainVerts.push(x, y, z);
        if (ix < grid && iz < grid) { const a = iz*(grid+1)+ix, b = a+grid+1; terrainIdx.push(a,b,a+1,b,b+1,a+1); }
    }
    const terrainGeo = new THREE.BufferGeometry();
    terrainGeo.setAttribute("position", new THREE.Float32BufferAttribute(terrainVerts, 3));
    terrainGeo.setIndex(terrainIdx); terrainGeo.computeVertexNormals();
    const landMaterial = new THREE.MeshStandardMaterial({ color:0x8b9c70, roughness:1, vertexColors:true });
    const landColors=[];for(let i=0;i<terrainVerts.length;i+=3){const h=terrainVerts[i+1];const t=THREE.MathUtils.clamp((h-1)/15,0,1);const low=new THREE.Color(0x778b62),high=new THREE.Color(0x657a68);low.lerp(high,t);landColors.push(low.r,low.g,low.b);}
    terrainGeo.setAttribute("color",new THREE.Float32BufferAttribute(landColors,3));
    const land = new THREE.Mesh(terrainGeo, landMaterial); land.receiveShadow = true; scene.add(land);
    // Far mountain silhouettes give the small scene a clear horizon.
    for (let i = 0; i < 18; i++) {
        const a = i / 18 * Math.PI * 2, radius = 112 + (i % 3) * 10;
        const hill = new THREE.Mesh(new THREE.ConeGeometry(13 + (i%4)*4, 18 + (i%5)*5, 7), material(i%2 ? 0x819477 : 0x71856e));
        hill.position.set(Math.cos(a)*radius, 3, Math.sin(a)*radius); hill.scale.z = 1.45; hill.castShadow = true; scene.add(hill);
    }
    // Trees sit beside the road instead of inside the driving lane.
    for (let i = 0; i < 100; i++) {
        const t = ((i * .61803398875) % 1), p = route.getPointAt(t), tangent = route.getTangentAt(t).normalize();
        const side = i % 2 ? 1 : -1, right = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize();
        const distance = 10 + (i % 6) * 2.1, x = p.x + right.x*side*distance, z = p.z + right.z*side*distance;
        const scale = .75 + (i % 5) * .13, h = 5.1 * scale;
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(.16*scale,.23*scale,h*.44,7), material(0x73513a));
        trunk.position.set(x,p.y+h*.22,z); trunk.castShadow = true; scene.add(trunk);
        const crown = new THREE.Mesh(new THREE.ConeGeometry(1.75*scale,h,8), material(i%4===0?0x66845c:0x52784f));
        crown.position.set(x,p.y+h*.7,z); crown.castShadow = true; scene.add(crown);
    }
    // A single detailed road car, kept deliberately calm and unbranded.
    const car = new THREE.Group();
    const paint = new THREE.MeshPhysicalMaterial({ color: 0xd8e5e2, metalness: .38, roughness: .27, clearcoat: .8 });
    const glass = new THREE.MeshPhysicalMaterial({ color: 0x45616a, metalness: .25, roughness: .16, transparent: true, opacity: .87 });
    const tire = material(0x171c20, .94), alloy = material(0xb9c8c4, .28, .78);
    const wheelMeshes=[];
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.18,.68,4.45), paint); body.position.y=.78; body.castShadow=true; car.add(body);
    const hood = new THREE.Mesh(new THREE.BoxGeometry(1.98,.25,1.52), paint); hood.position.set(0,1.16,-1.28); hood.castShadow=true; car.add(hood);
    const trunk = new THREE.Mesh(new THREE.BoxGeometry(1.96,.23,.95), paint); trunk.position.set(0,1.14,1.57); car.add(trunk);
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.58,.76,1.82), glass); cabin.position.set(0,1.37,.22); cabin.castShadow=true; car.add(cabin);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.48,.15,1.12), paint); roof.position.set(0,1.78,.25); car.add(roof);
    const darkTrim=material(0x172329,.4,.28), grilleMat=material(0x20292c,.42,.5);
    const bumperFront=new THREE.Mesh(new THREE.BoxGeometry(2.08,.16,.18),darkTrim);bumperFront.position.set(0,.47,-2.25);car.add(bumperFront);
    const bumperRear=new THREE.Mesh(new THREE.BoxGeometry(2.08,.16,.18),darkTrim);bumperRear.position.set(0,.47,2.25);car.add(bumperRear);
    const grille=new THREE.Mesh(new THREE.BoxGeometry(.76,.24,.045),grilleMat);grille.position.set(0,.79,-2.25);car.add(grille);
    for(let i=0;i<4;i++){const slat=new THREE.Mesh(new THREE.BoxGeometry(.63,.018,.055),alloy);slat.position.set(0,.7+i*.055,-2.28);car.add(slat);}
    for(const x of [-1.1,1.1]){const skirt=new THREE.Mesh(new THREE.BoxGeometry(.09,.19,2.5),darkTrim);skirt.position.set(x,.48,0);car.add(skirt);}
    // Side glass, belt-line trim, handles and mirrors add readable real-car detail.
    for(const side of [-1,1]){
        for(const z of [-.28,.62]){const window=new THREE.Mesh(new THREE.BoxGeometry(.035,.42,.69),glass);window.position.set(side*.802,1.47,z);car.add(window);}
        const belt=new THREE.Mesh(new THREE.BoxGeometry(.035,.045,1.8),alloy);belt.position.set(side*.807,1.05,.2);car.add(belt);
        for(const z of [-.72,.58]){const handle=new THREE.Mesh(new THREE.BoxGeometry(.045,.055,.2),darkTrim);handle.position.set(side*1.105,1.03,z);car.add(handle);}
        const mirror=new THREE.Mesh(new THREE.BoxGeometry(.19,.14,.26),paint);mirror.position.set(side*1.06,1.35,-.66);mirror.castShadow=true;car.add(mirror);
    }
    for (const x of [-1.02,1.02]) for (const z of [-1.32,1.32]) {
        const wheel = new THREE.Mesh(new THREE.CylinderGeometry(.39,.39,.25,24), tire); wheel.rotation.z=Math.PI/2; wheel.position.set(x,.46,z); wheel.castShadow=true; car.add(wheel);wheelMeshes.push(wheel);
        const rim = new THREE.Mesh(new THREE.CylinderGeometry(.245,.245,.27,24), alloy); rim.rotation.z=Math.PI/2; rim.position.set(x*1.01,.46,z); car.add(rim);
        for(let spoke=0;spoke<5;spoke++){const bar=new THREE.Mesh(new THREE.BoxGeometry(.045,.21,.04),material(0xd3ddda,.25,.82));bar.position.set(x*1.02,.46,z);bar.rotation.x=spoke*Math.PI/5;bar.rotation.z=Math.PI/2;car.add(bar);}
        const hub=new THREE.Mesh(new THREE.CylinderGeometry(.07,.07,.29,14),darkTrim);hub.rotation.z=Math.PI/2;hub.position.set(x*1.025,.46,z);car.add(hub);
    }
    for (const x of [-.69,.69]) {
        const head = new THREE.Mesh(new THREE.BoxGeometry(.48,.16,.07), new THREE.MeshPhysicalMaterial({color:0xfff3d1,emissive:0x4b3a1e,emissiveIntensity:.55,roughness:.2,clearcoat:1})); head.position.set(x,.88,-2.14); car.add(head);
        const beam = new THREE.SpotLight(0xffedc8, 18, 22, .38, .6, 1.4); beam.position.set(x,.85,-1.95); beam.target.position.set(x,.2,-15); car.add(beam,beam.target);
        const tail = new THREE.Mesh(new THREE.BoxGeometry(.48,.16,.07), new THREE.MeshPhysicalMaterial({color:0xef4e43,emissive:0x8f160d,emissiveIntensity:.45,roughness:.22,clearcoat:1})); tail.position.set(x,.83,2.14); car.add(tail);
    }
    scene.add(car);

    // Four roadside overlooks give the drive a clear, peaceful objective.
    const overlookNames = ["Pine overlook", "Lake bend", "Highland viewpoint", "Home stretch"];
    const overlookTs = [.2, .4, .6, .8];
    const overlookMarkers = overlookTs.map((at, index) => {
        const p = route.getPointAt(at), tangent = route.getTangentAt(at).normalize();
        const right = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize();
        const marker = new THREE.Group();
        marker.position.copy(p).addScaledVector(right, index % 2 ? -7 : 7);
        const post = new THREE.Mesh(new THREE.CylinderGeometry(.09, .12, 2.25, 8), material(0x725c43));
        post.position.y = 1.12; marker.add(post);
        const sign = new THREE.Mesh(new THREE.BoxGeometry(1.55, .68, .12), material(0xe5e4d4, .7));
        sign.position.set(0, 2.05, 0); marker.add(sign);
        const badge = new THREE.Mesh(new THREE.SphereGeometry(.2, 12, 8), new THREE.MeshBasicMaterial({ color: 0x52d8ae }));
        badge.position.set(0, 2.07, .09); marker.add(badge);
        scene.add(marker);
        return { at, marker, badge, name: overlookNames[index], reached: false };
    });

    const controls={up:false,down:false,left:false,right:false}, keys=new Set();
    const buttons={up:document.getElementById("drive-forward"),down:document.getElementById("drive-brake"),left:document.getElementById("drive-left"),right:document.getElementById("drive-right")};
    for (const [name,button] of Object.entries(buttons)) if (button) {
        button.addEventListener("pointerdown",e=>{e.preventDefault();button.setPointerCapture(e.pointerId);controls[name]=true;});
        ["pointerup","pointercancel","lostpointercapture"].forEach(type=>button.addEventListener(type,()=>controls[name]=false));
    }
    const keyMap={ArrowUp:"up",w:"up",W:"up",ArrowDown:"down",s:"down",S:"down",ArrowLeft:"left",a:"left",A:"left",ArrowRight:"right",d:"right",D:"right"};
    window.addEventListener("keydown",e=>{if(keyMap[e.key]){e.preventDefault();keys.add(e.key);}});
    window.addEventListener("keyup",e=>keys.delete(e.key));
    window.addEventListener("blur",()=>{keys.clear();Object.keys(controls).forEach(k=>controls[k]=false);});
    const held=name=>controls[name]||Object.keys(keyMap).some(k=>keyMap[k]===name&&keys.has(k));
    let t=.02, lane=0, speed=0, distance=0, driving=false, hasStarted=false, stops=0, toastUntil=0;
    const start=document.getElementById("drive-start"), reset=document.getElementById("drive-reset"), speedLabel=document.getElementById("drive-speed"), distanceLabel=document.getElementById("drive-distance"), status=document.getElementById("drive-status"), objective=document.getElementById("drive-objective"), stopsLabel=document.getElementById("drive-stops"), toast=document.getElementById("drive-toast"), map=document.getElementById("drive-minimap"), mapCtx=map?.getContext("2d");
    function resetDrive(){t=.02;lane=0;speed=0;distance=0;stops=0;driving=false;hasStarted=false;overlookMarkers.forEach(o=>{o.reached=false;o.badge.material.color.set(0x52d8ae);});start.textContent="Start the drive";status.textContent="PARKED";distanceLabel.textContent="Distance 0.0 km";speedLabel.textContent="0 km/h";objective.textContent="Route: Highland Loop";stopsLabel.textContent="Overlooks 0 / 4";toast.textContent="";}
    start.addEventListener("click",()=>{if(stops===4)resetDrive();driving=!driving;hasStarted=true;start.textContent=driving?"Pause the drive":"Continue driving";status.textContent=driving?"CRUISING":"PAUSED";document.getElementById("drive-hint").textContent=driving?"WASD or arrow keys to drive. Visit each overlook, then return home.":"Paused. Continue whenever you are ready.";});
    reset.addEventListener("click",resetDrive);
    function resize(){const w=field.clientWidth,h=field.clientHeight;if(!w||!h)return;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();}
    new ResizeObserver(resize).observe(field); resize();
    const clock=new THREE.Clock(); let last=0;
    function updateMap(){if(!mapCtx)return;mapCtx.clearRect(0,0,map.width,map.height);mapCtx.fillStyle="rgba(13,25,34,.9)";mapCtx.fillRect(0,0,map.width,map.height);mapCtx.beginPath();centerSamples.forEach((p,i)=>{const x=90+p.x*.68,y=66+p.z*.68;i?mapCtx.lineTo(x,y):mapCtx.moveTo(x,y);});mapCtx.closePath();mapCtx.strokeStyle="#d6e3d1";mapCtx.lineWidth=5;mapCtx.lineCap="round";mapCtx.stroke();overlookMarkers.forEach(o=>{const p=route.getPointAt(o.at);mapCtx.beginPath();mapCtx.arc(90+p.x*.68,66+p.z*.68,4,0,Math.PI*2);mapCtx.fillStyle=o.reached?"#61e4bf":"#f2d58a";mapCtx.fill();});const p=route.getPointAt(t);mapCtx.beginPath();mapCtx.arc(90+p.x*.68,66+p.z*.68,5,0,Math.PI*2);mapCtx.fillStyle="#ff896c";mapCtx.fill();}
    function crossed(from,to,mark){return to>=from?mark>from&&mark<=to:mark>from||mark<=to;}
    function frame(now=0){requestAnimationFrame(frame);if(now-last<32)return;last=now;const dt=Math.min(clock.getDelta(),.06);if(driving){const oldT=t,gas=held("up"),brake=held("down"),turn=(held("right")?1:0)-(held("left")?1:0);if(gas)speed=Math.min(22,speed+8*dt);else if(brake)speed=Math.max(-7,speed-(speed>0?15:7)*dt);else speed*=Math.pow(.986,dt*60);if(Math.abs(speed)<.04)speed=0;const roadLimit=3.45;if(Math.abs(lane)>roadLimit)speed*=Math.pow(.91,dt*60);lane=THREE.MathUtils.clamp(lane+turn*dt*(.8+Math.abs(speed)*.11),-4.15,4.15);t=(t+speed*dt/routeLength+1)%1;distance+=Math.abs(speed)*dt;
            if(speed>0){overlookMarkers.forEach(o=>{if(!o.reached&&crossed(oldT,t,o.at)){o.reached=true;o.badge.material.color.set(0xf2d58a);stops++;toast.textContent=`Overlook reached: ${o.name}`;toastUntil=now+2200;objective.textContent=stops<4?`Next stop: ${overlookMarkers[stops].name}`:"All overlooks visited. Head home!";stopsLabel.textContent=`Overlooks ${stops} / 4`;}});if(stops===4&&crossed(oldT,t,.02)){driving=false;speed=0;hasStarted=true;start.textContent="Drive again";status.textContent="HOME · COMPLETE";objective.textContent="You made it home. Nice drive.";toast.textContent="Highland Loop complete";toastUntil=now+5000;}}
        }
        if(toast&&now>toastUntil)toast.textContent="";
        const p=route.getPointAt(t), tangent=route.getTangentAt(t).normalize(), right=new THREE.Vector3(-tangent.z,0,tangent.x).normalize();const position=p.clone().addScaledVector(right,lane);car.position.copy(position);car.position.y+=.1;wheelMeshes.forEach(w=>{w.rotation.x+=speed*dt/.39;});const steer=(held("right")?1:0)-(held("left")?1:0);car.rotation.y=Math.atan2(-tangent.x,-tangent.z)+THREE.MathUtils.clamp(steer*Math.min(Math.abs(speed)/22,.7)*.28,-.25,.25);car.rotation.z=THREE.MathUtils.damp(car.rotation.z,-steer*Math.min(Math.abs(speed)/22,1)*.035,3,dt);speedLabel.textContent=`${Math.round(Math.abs(speed)*3.6)} km/h`;distanceLabel.textContent=`Distance ${(distance/1000).toFixed(2)} km`;status.textContent=driving?(Math.abs(lane)>3.45?"OFF ROAD · SLOW":"CRUISING"):(hasStarted?(stops===4?"HOME · COMPLETE":"PAUSED"):"PARKED");
        const desired=p.clone().addScaledVector(tangent,-12).add(new THREE.Vector3(0,6.4,0));camera.position.lerp(desired,1-Math.exp(-dt*3.2));const lookAt=position.clone().addScaledVector(tangent,7);camera.lookAt(lookAt);updateMap();renderer.render(scene,camera);
    }
    frame();
}
