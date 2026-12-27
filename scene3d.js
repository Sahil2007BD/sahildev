import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js";

const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const finePointer = window.matchMedia("(pointer: fine)").matches;
const pointer = { x: 0, y: 0 };

if (finePointer) {
    window.addEventListener("pointermove", (event) => {
        pointer.x = (event.clientX / Math.max(window.innerWidth, 1) - .5) * 2;
        pointer.y = (event.clientY / Math.max(window.innerHeight, 1) - .5) * 2;
    }, { passive: true });
}

function addOrbitalCore(scene, canvas, ambient = false) {
    const core = new THREE.Group();
    const blue = new THREE.MeshPhysicalMaterial({
        color: 0x3f73db,
        metalness: .78,
        roughness: .2,
        clearcoat: .9,
        clearcoatRoughness: .18,
        emissive: 0x071b4a,
        emissiveIntensity: .38
    });
    const pale = new THREE.MeshStandardMaterial({
        color: 0xaec9ff,
        metalness: .68,
        roughness: .27,
        emissive: 0x1b397a,
        emissiveIntensity: .18
    });
    const dark = new THREE.MeshStandardMaterial({
        color: 0x111d35,
        metalness: .8,
        roughness: .25,
        wireframe: true,
        transparent: true,
        opacity: .58
    });

    const center = new THREE.Mesh(new THREE.IcosahedronGeometry(.68, 2), blue);
    core.add(center);

    // A restrained hologram shell and procedurally painted canvas texture.
    const textureCanvas = document.createElement("canvas");
    textureCanvas.width = 256; textureCanvas.height = 128;
    const textureCtx = textureCanvas.getContext("2d");
    const textureGradient = textureCtx.createLinearGradient(0, 0, 256, 128);
    textureGradient.addColorStop(0, "#163a80"); textureGradient.addColorStop(.5, "#276fe0"); textureGradient.addColorStop(1, "#142850");
    textureCtx.fillStyle = textureGradient; textureCtx.fillRect(0, 0, 256, 128);
    textureCtx.strokeStyle = "rgba(170,210,255,.14)"; textureCtx.lineWidth = 1;
    for (let y = 8; y < 128; y += 12) { textureCtx.beginPath(); textureCtx.moveTo(0, y); textureCtx.lineTo(256, y); textureCtx.stroke(); }
    const planetTexture = new THREE.CanvasTexture(textureCanvas);
    planetTexture.colorSpace = THREE.SRGBColorSpace;
    center.material.map = planetTexture; center.material.needsUpdate = true;
    const holo = new THREE.Mesh(new THREE.SphereGeometry(.735, 40, 28), new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        uniforms: { uTime: { value: 0 }, uTint: { value: new THREE.Color(0x73b9ff) } },
        vertexShader: `varying vec3 vNormal; varying vec3 vView; varying vec3 vPos; void main(){ vec4 mv=modelViewMatrix*vec4(position,1.0); vNormal=normalize(normalMatrix*normal); vView=normalize(-mv.xyz); vPos=position; gl_Position=projectionMatrix*mv; }`,
        fragmentShader: `uniform float uTime; uniform vec3 uTint; varying vec3 vNormal; varying vec3 vView; varying vec3 vPos; void main(){ float fres=pow(1.0-max(dot(normalize(vNormal),normalize(vView)),0.0),2.1); float scan=0.5+0.5*sin(vPos.y*44.0+uTime*2.0); float bands=smoothstep(0.78,1.0,scan)*0.12; float alpha=fres*0.32+bands; gl_FragColor=vec4(uTint*(0.5+fres+bands),alpha); }`
    }));
    core.add(holo);

    const wire = new THREE.Mesh(new THREE.IcosahedronGeometry(.81, 1), dark);
    core.add(wire);

    const knot = new THREE.Mesh(
        new THREE.TorusKnotGeometry(.91, .012, 180, 8, 2, 5),
        new THREE.MeshStandardMaterial({
            color: 0x8bb5ff,
            metalness: .65,
            roughness: .22,
            emissive: 0x173b83,
            emissiveIntensity: .32
        })
    );
    knot.scale.set(1.12, .82, .82);
    core.add(knot);

    const orbitA = new THREE.Mesh(new THREE.TorusGeometry(1.3, .009, 8, 180), pale);
    orbitA.rotation.set(.95, .32, -.48);
    core.add(orbitA);

    const orbitB = new THREE.Mesh(new THREE.TorusGeometry(1.52, .006, 8, 180), pale.clone());
    orbitB.material.color.setHex(0x648ce0);
    orbitB.rotation.set(1.15, -.9, .62);
    core.add(orbitB);

    const satellites = [];
    const satelliteGeometry = new THREE.OctahedronGeometry(.105, 0);
    for (let i = 0; i < 5; i += 1) {
        const mesh = new THREE.Mesh(satelliteGeometry, i % 2 ? pale : blue);
        const angle = (i / 5) * Math.PI * 2;
        mesh.position.set(Math.cos(angle) * 1.7, Math.sin(angle * 1.4) * .6, Math.sin(angle) * 1.15);
        mesh.rotation.set(angle * .4, angle, angle * .7);
        core.add(mesh);
        satellites.push(mesh);
    }

    const accentRing = new THREE.Mesh(
        new THREE.TorusGeometry(1.87, .0025, 5, 220),
        new THREE.MeshBasicMaterial({ color: 0x7faaff, transparent: true, opacity: .38 })
    );
    accentRing.rotation.set(.4, .95, .2);
    core.add(accentRing);

    const width = canvas.clientWidth || window.innerWidth;
    const height = canvas.clientHeight || window.innerHeight;
    if (ambient) {
        core.position.x = width > 760 ? 1.65 : .05;
        core.position.y = width > 760 ? .05 : .5;
        core.scale.setScalar(width > 760 ? 1.5 : .92);
    } else {
        core.position.set(0, .04, 0);
        core.scale.setScalar(Math.min(1.16, Math.max(.76, height / 300)));
    }
    scene.add(core);

    return { core, center, knot, orbitA, orbitB, satellites, holo };
}

function createScene(canvas, ambient = false) {
    if (!canvas) return;

    let loader = null;
    if (!ambient) {
        loader = document.createElement("div");
        loader.className = "ascii-preloader";
        loader.setAttribute("aria-hidden", "true");
        loader.textContent = "[ orbital core ]\\n  .  *  .\\n < 0x3D >\\n  .  *  .";
        canvas.parentElement?.appendChild(loader);
        requestAnimationFrame(() => loader?.classList.add("is-ready"));
        window.setTimeout(() => loader?.classList.add("is-gone"), 520);
        window.setTimeout(() => loader?.remove(), 950);
    }

    let renderer;
    try {
        renderer = new THREE.WebGLRenderer({
            canvas,
            alpha: true,
            antialias: true,
            powerPreference: "low-power"
        });
    } catch (error) {
        canvas.dataset.webgl = "unavailable";
        return;
    }

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, 1, .1, 80);
    camera.position.set(0, 0, ambient ? 7.4 : 5.8);
    scene.add(new THREE.HemisphereLight(0xc9dcff, 0x101a2d, 2.1));

    const key = new THREE.DirectionalLight(0xffffff, 3.1);
    key.position.set(-3, 5, 6);
    scene.add(key);

    const rim = new THREE.PointLight(0x548cff, 34, 12, 2);
    rim.position.set(3, -1.8, 2.7);
    scene.add(rim);

    const starCount = ambient ? (window.innerWidth < 700 ? 115 : 210) : 95;
    const starPositions = new Float32Array(starCount * 3);
    const starSizes = new Float32Array(starCount);
    for (let i = 0; i < starCount; i += 1) {
        const i3 = i * 3;
        starPositions[i3] = (Math.random() - .5) * (ambient ? 18 : 9);
        starPositions[i3 + 1] = (Math.random() - .5) * (ambient ? 11 : 5);
        starPositions[i3 + 2] = -1 - Math.random() * (ambient ? 12 : 5);
        starSizes[i] = .35 + Math.random() * 1.15;
    }
    const starsGeometry = new THREE.BufferGeometry();
    starsGeometry.setAttribute("position", new THREE.BufferAttribute(starPositions, 3));
    starsGeometry.setAttribute("size", new THREE.BufferAttribute(starSizes, 1));
    const stars = new THREE.Points(starsGeometry, new THREE.PointsMaterial({
        color: 0xa9c4ff,
        size: .022,
        transparent: true,
        opacity: ambient ? .48 : .42,
        sizeAttenuation: true
    }));
    scene.add(stars);

    const objects = addOrbitalCore(scene, canvas, ambient);
    let width = 0;
    let height = 0;
    let lastFrame = 0;
    let frameRequest = 0;
    let active = !document.hidden;
    const scrollableHeight = () => Math.max(1, document.documentElement.scrollHeight - window.innerHeight);

    function resize() {
        const rect = canvas.getBoundingClientRect();
        width = Math.max(1, rect.width);
        height = Math.max(1, rect.height);
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
        renderer.setSize(width, height, false);
        camera.aspect = width / height;
        camera.updateProjectionMatrix();

        if (ambient) {
            objects.core.position.x = width > 760 ? 1.65 : .05;
            objects.core.position.y = width > 760 ? .05 : .5;
            objects.core.scale.setScalar(width > 760 ? 1.5 : .92);
        } else {
            objects.core.scale.setScalar(Math.min(1.16, Math.max(.76, height / 300)));
        }
        draw();
    }

    function draw(now = 0) {
        if (!active || document.hidden) return;
        const frameGap = lastFrame ? now - lastFrame : 1000 / 30;
        if (!reducedMotion && frameGap < 1000 / 30) {
            frameRequest = window.requestAnimationFrame(draw);
            return;
        }
        lastFrame = now;
        const step = Math.min(2, Math.max(.5, frameGap / (1000 / 60)));

        const progress = window.scrollY / scrollableHeight();
        const move = finePointer ? pointer : { x: 0, y: 0 };
        const float = reducedMotion ? 0 : Math.sin(now * .00035) * .045;
        objects.core.rotation.y += reducedMotion ? 0 : .0018 * step;
        objects.holo.material.uniforms.uTime.value = now * .001;
        objects.core.rotation.x = move.y * -.09 + float + progress * .38;
        objects.core.rotation.z = move.x * .1 + progress * -.16;
        objects.knot.rotation.x += reducedMotion ? 0 : .0012 * step;
        objects.orbitA.rotation.z += reducedMotion ? 0 : .0014 * step;
        objects.orbitB.rotation.y -= reducedMotion ? 0 : .001 * step;
        objects.center.rotation.x += reducedMotion ? 0 : .001 * step;
        objects.satellites.forEach((satellite, index) => {
            if (!reducedMotion) satellite.rotation.y += (.004 + index * .0003) * step;
        });
        stars.rotation.y = move.x * .02 + progress * .08;
        stars.rotation.x = move.y * .018;
        // Curl-like orbital drift keeps the field alive without per-frame allocations.
        const positions = starsGeometry.attributes.position.array;
        if (!reducedMotion) for (let i = 0; i < starCount; i += 1) {
            const k = i * 3, x = positions[k], y = positions[k + 1];
            positions[k] += Math.sin(y * .42 + now * .00018) * .0012;
            positions[k + 1] += Math.cos(x * .38 - now * .00016) * .0012;
        }
        starsGeometry.attributes.position.needsUpdate = !reducedMotion;
        renderer.render(scene, camera);

        if (!reducedMotion) frameRequest = window.requestAnimationFrame(draw);
    }

    const observer = new IntersectionObserver(([entry]) => {
        active = entry.isIntersecting && !document.hidden;
        if (active) {
            window.cancelAnimationFrame(frameRequest);
            draw(performance.now());
        } else {
            window.cancelAnimationFrame(frameRequest);
        }
    }, { threshold: 0 });
    observer.observe(canvas);

    document.addEventListener("visibilitychange", () => {
        active = !document.hidden && canvas.getBoundingClientRect().bottom > 0 && canvas.getBoundingClientRect().top < window.innerHeight;
        if (active) draw(performance.now());
        else window.cancelAnimationFrame(frameRequest);
    });
    window.addEventListener("resize", resize, { passive: true });
    window.addEventListener("scroll", () => {
        if (reducedMotion && active) draw(performance.now());
    }, { passive: true });
    resize();
    draw(performance.now());
}

// Keep one decorative WebGL context on the homepage so the interactive race can
// create its own renderer on browsers with a low WebGL context limit.
createScene(document.getElementById("hero-3d-canvas"), false);
