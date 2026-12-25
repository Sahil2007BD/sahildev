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
    const road = new THREE.Mesh(roadGeo, material(0x555c5d, .95)); road.receiveShadow = true; scene.add(road);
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
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.18,.68,4.45), paint); body.position.y=.78; body.castShadow=true; car.add(body);
    const hood = new THREE.Mesh(new THREE.BoxGeometry(1.98,.25,1.52), paint); hood.position.set(0,1.16,-1.28); car.add(hood);
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.58,.76,1.82), glass); cabin.position.set(0,1.37,.22); cabin.castShadow=true; car.add(cabin);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.48,.15,1.12), paint); roof.position.set(0,1.78,.25); car.add(roof);
    for (const x of [-1.02,1.02]) for (const z of [-1.32,1.32]) {
        const wheel = new THREE.Mesh(new THREE.CylinderGeometry(.39,.39,.25,18), tire); wheel.rotation.z=Math.PI/2; wheel.position.set(x,.46,z); wheel.castShadow=true; car.add(wheel);
        const rim = new THREE.Mesh(new THREE.CylinderGeometry(.22,.22,.27,18), alloy); rim.rotation.z=Math.PI/2; rim.position.set(x*1.01,.46,z); car.add(rim);
    }
    for (const x of [-.69,.69]) {
        const head = new THREE.Mesh(new THREE.BoxGeometry(.42,.13,.06), new THREE.MeshBasicMaterial({color:0xfff3cd})); head.position.set(x,.88,-2.14); car.add(head);
        const beam = new THREE.SpotLight(0xffedc8, 18, 22, .38, .6, 1.4); beam.position.set(x,.85,-1.95); beam.target.position.set(x,.2,-15); car.add(beam,beam.target);
        const tail = new THREE.Mesh(new THREE.BoxGeometry(.44,.13,.06), new THREE.MeshBasicMaterial({color:0xc95b50})); tail.position.set(x,.83,2.14); car.add(tail);
    }
    scene.add(car);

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
    let t=.02, lane=0, speed=0, distance=0, driving=false, hasStarted=false;
    const start=document.getElementById("drive-start"), speedLabel=document.getElementById("drive-speed"), distanceLabel=document.getElementById("drive-distance"), status=document.getElementById("drive-status"), map=document.getElementById("drive-minimap"), mapCtx=map?.getContext("2d");
    start.addEventListener("click",()=>{driving=!driving;hasStarted=true;start.textContent=driving?"Pause the drive":"Continue driving";status.textContent=driving?"CRUISING":"PAUSED";document.getElementById("drive-hint").textContent=driving?"WASD or arrow keys · enjoy the road":"Take a moment, then continue whenever you like.";});
    function resize(){const w=field.clientWidth,h=field.clientHeight;if(!w||!h)return;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();}
    new ResizeObserver(resize).observe(field); resize();
    const clock=new THREE.Clock(); let last=0;
    function updateMap(){if(!mapCtx)return;mapCtx.clearRect(0,0,map.width,map.height);mapCtx.fillStyle="rgba(13,25,34,.88)";mapCtx.fillRect(0,0,map.width,map.height);mapCtx.beginPath();centerSamples.forEach((p,i)=>{const x=90+p.x*.68,y=66+p.z*.68;i?mapCtx.lineTo(x,y):mapCtx.moveTo(x,y);});mapCtx.closePath();mapCtx.strokeStyle="#d6e3d1";mapCtx.lineWidth=5;mapCtx.lineCap="round";mapCtx.stroke();const p=route.getPointAt(t),x=90+p.x*.68,y=66+p.z*.68;mapCtx.beginPath();mapCtx.arc(x,y,5,0,Math.PI*2);mapCtx.fillStyle="#f0a77f";mapCtx.fill();}
    function frame(now=0){requestAnimationFrame(frame);if(now-last<32)return;last=now;const dt=Math.min(clock.getDelta(),.06);if(driving){const gas=held("up"),reverse=held("down"),turn=(held("right")?1:0)-(held("left")?1:0);if(gas)speed=Math.min(22,speed+9*dt);else if(reverse)speed=Math.max(-7,speed-12*dt);else speed*=Math.pow(.982,dt*60);if(Math.abs(speed)<.03)speed=0;lane=THREE.MathUtils.clamp(lane+turn*dt*3.2,-2.7,2.7);t=(t+speed*dt/routeLength+1)%1;distance+=Math.abs(speed)*dt;}
        const p=route.getPointAt(t), tangent=route.getTangentAt(t).normalize(), right=new THREE.Vector3(-tangent.z,0,tangent.x).normalize();const position=p.clone().addScaledVector(right,lane);car.position.copy(position);car.position.y+=.1;car.rotation.y=Math.atan2(-tangent.x,-tangent.z);car.rotation.z=THREE.MathUtils.damp(car.rotation.z,-(held("left")?1:held("right")?-1:0)*.045,3,dt);speedLabel.textContent=`${Math.round(Math.abs(speed)*3.6)} km/h`;distanceLabel.textContent=`Distance ${(distance/1000).toFixed(1)} km`;status.textContent=driving?(Math.abs(lane)>2.25?"SLOW DOWN":"CRUISING"):(hasStarted?"PAUSED":"PARKED");
        const desired=p.clone().addScaledVector(tangent,-12).add(new THREE.Vector3(0,6.4,0));camera.position.lerp(desired,.09);camera.lookAt(position.clone().addScaledVector(tangent,7));updateMap();renderer.render(scene,camera);
    }
    frame();
}
