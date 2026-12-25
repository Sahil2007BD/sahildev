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

function createCodeTexture() {
    const canvas = document.createElement("canvas");
    canvas.width = 1200;
    canvas.height = 720;
    const context = canvas.getContext("2d");
    const background = context.createLinearGradient(0, 0, 1200, 720);
    background.addColorStop(0, "#101b2c");
    background.addColorStop(1, "#09111f");
    context.fillStyle = background;
    context.fillRect(0, 0, 1200, 720);

    context.fillStyle = "rgba(220, 232, 255, .035)";
    for (let x = 0; x < 1200; x += 32) context.fillRect(x, 0, 1, 720);
    for (let y = 0; y < 720; y += 32) context.fillRect(0, y, 1200, 1);

    context.fillStyle = "#15243a";
    context.fillRect(0, 0, 1200, 76);
    context.fillStyle = "rgba(139, 173, 235, .18)";
    context.fillRect(0, 75, 1200, 2);
    const dots = ["#ff735e", "#f3bd56", "#52c995"];
    dots.forEach((color, index) => {
        context.beginPath();
        context.fillStyle = color;
        context.arc(38 + index * 32, 38, 9, 0, Math.PI * 2);
        context.fill();
    });
    context.font = "600 19px 'JetBrains Mono', monospace";
    context.fillStyle = "#a9bad4";
    context.fillText("sahil.dev  /  studio", 162, 45);
    context.fillStyle = "#62d6aa";
    context.beginPath();
    context.arc(1114, 38, 6, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = "#8ba3c5";
    context.font = "500 16px 'JetBrains Mono', monospace";
    context.fillText("LIVE", 1131, 44);

    context.font = "500 17px 'JetBrains Mono', monospace";
    context.fillStyle = "#8194b1";
    ["01", "02", "03", "04", "05", "06", "07", "08", "09"].forEach((line, index) => {
        context.fillText(line, 34, 145 + index * 52);
    });

    const lines = [
        [["const ", "#c792ea"], ["portfolio", "#e8efff"], [" = {", "#a8b8d0"]],
        [["  name", "#82aaff"], [": ", "#a8b8d0"], ["'Sahil.dev'", "#c3e88d"], [",", "#a8b8d0"]],
        [["  focus", "#82aaff"], [": [", "#a8b8d0"], ["'web'", "#c3e88d"], [", ", "#a8b8d0"], ["'software'", "#c3e88d"], ["],", "#a8b8d0"]],
        [["  values", "#82aaff"], [": [", "#a8b8d0"], ["'clarity'", "#c3e88d"], [", ", "#a8b8d0"], ["'craft'", "#c3e88d"], ["],", "#a8b8d0"]],
        [["  status", "#82aaff"], [": ", "#a8b8d0"], ["'building'", "#c3e88d"]],
        [["};", "#a8b8d0"]],
        [],
        [["export function ", "#c792ea"], ["ship", "#82aaff"], ["(idea) {", "#a8b8d0"]],
        [["  return ", "#c792ea"], ["idea", "#e8efff"], [" + ", "#a8b8d0"], ["care", "#f78c6c"], [";", "#a8b8d0"]]
    ];
    lines.forEach((segments, index) => {
        let x = 102;
        segments.forEach(([text, color]) => {
            context.fillStyle = color;
            context.fillText(text, x, 151 + index * 52);
            x += context.measureText(text).width;
        });
    });

    context.fillStyle = "rgba(13, 24, 41, .95)";
    context.fillRect(855, 110, 305, 510);
    context.strokeStyle = "rgba(135, 166, 221, .18)";
    context.lineWidth = 2;
    context.strokeRect(855, 110, 305, 510);
    context.font = "600 15px 'JetBrains Mono', monospace";
    context.fillStyle = "#8194b1";
    context.fillText("BUILD STATUS", 882, 151);
    context.fillStyle = "#f1f5ff";
    context.font = "700 31px 'Plus Jakarta Sans', sans-serif";
    context.fillText("All systems", 882, 211);
    context.fillText("ready.", 882, 249);
    context.fillStyle = "#62d6aa";
    context.beginPath();
    context.arc(892, 299, 7, 0, Math.PI * 2);
    context.fill();
    context.font = "500 17px 'JetBrains Mono', monospace";
    context.fillStyle = "#9db0cc";
    context.fillText("deploy / complete", 913, 305);
    context.fillStyle = "#1b2d47";
    context.fillRect(882, 352, 248, 1);
    context.fillStyle = "#8194b1";
    context.font = "500 15px 'JetBrains Mono', monospace";
    context.fillText("CURRENT STACK", 882, 395);
    ["JavaScript", "Python", "HTML / CSS"].forEach((label, index) => {
        const y = 438 + index * 45;
        context.fillStyle = "rgba(82, 129, 218, .13)";
        context.fillRect(882, y - 23, 248, 32);
        context.fillStyle = "#bad0f8";
        context.fillText(label, 897, y);
        context.fillStyle = "#6f8fca";
        context.fillRect(1087, y - 10, 25, 5);
    });

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    return texture;
}

function addTerminal(scene, canvas, ambient = false) {
    const assembly = new THREE.Group();
    const shellMaterial = new THREE.MeshPhysicalMaterial({
        color: 0x111b2c,
        metalness: .72,
        roughness: .22,
        clearcoat: .85,
        clearcoatRoughness: .22
    });
    const shell = new THREE.Mesh(new THREE.BoxGeometry(2.75, 1.68, .18), shellMaterial);
    assembly.add(shell);

    const shellEdge = new THREE.LineSegments(
        new THREE.EdgesGeometry(shell.geometry),
        new THREE.LineBasicMaterial({ color: 0x6795f4, transparent: true, opacity: .68 })
    );
    shellEdge.position.z = .002;
    assembly.add(shellEdge);

    const screenTexture = createCodeTexture();
    const screen = new THREE.Mesh(
        new THREE.PlaneGeometry(2.61, 1.55),
        new THREE.MeshBasicMaterial({ map: screenTexture, toneMapped: false })
    );
    screen.position.z = .096;
    assembly.add(screen);

    const underGlow = new THREE.Mesh(
        new THREE.BoxGeometry(2.62, 1.56, .018),
        new THREE.MeshBasicMaterial({ color: 0x173970, transparent: true, opacity: .2 })
    );
    underGlow.position.z = .07;
    assembly.add(underGlow);

    const stand = new THREE.Mesh(
        new THREE.CylinderGeometry(.1, .18, .48, 6),
        new THREE.MeshStandardMaterial({ color: 0x233551, metalness: .8, roughness: .25 })
    );
    stand.position.set(0, -.98, -.08);
    assembly.add(stand);
    const foot = new THREE.Mesh(
        new THREE.BoxGeometry(.82, .11, .46),
        new THREE.MeshStandardMaterial({ color: 0x182840, metalness: .76, roughness: .26 })
    );
    foot.position.set(0, -1.22, -.05);
    assembly.add(foot);

    const orbitA = new THREE.Mesh(
        new THREE.TorusGeometry(1.93, .012, 8, 180),
        new THREE.MeshStandardMaterial({ color: 0xffa36d, metalness: .7, roughness: .2, emissive: 0x682719, emissiveIntensity: .42 })
    );
    orbitA.scale.set(1, .7, 1);
    orbitA.rotation.set(.76, .28, -.48);
    orbitA.position.z = -.46;
    assembly.add(orbitA);

    const orbitB = new THREE.Mesh(
        new THREE.TorusGeometry(2.12, .008, 6, 180),
        new THREE.MeshBasicMaterial({ color: 0xffb978, transparent: true, opacity: .48 })
    );
    orbitB.scale.set(.88, .7, 1);
    orbitB.rotation.set(1.02, -.78, .52);
    orbitB.position.z = -.28;
    assembly.add(orbitB);

    const nodes = [];
    const nodeGeometry = new THREE.OctahedronGeometry(.09, 0);
    const nodeMaterial = new THREE.MeshStandardMaterial({
        color: 0xffbd82,
        metalness: .6,
        roughness: .2,
        emissive: 0x71311b,
        emissiveIntensity: .52
    });
    for (let index = 0; index < 6; index += 1) {
        const angle = index / 6 * Math.PI * 2;
        const node = new THREE.Mesh(nodeGeometry, nodeMaterial);
        node.position.set(Math.cos(angle) * 2.13, Math.sin(angle) * 1.38, Math.sin(angle * 1.3) * .46 - .24);
        node.rotation.set(angle * .4, angle, .2);
        assembly.add(node);
        nodes.push(node);
    }

    const codeCube = new THREE.Mesh(
        new THREE.BoxGeometry(.28, .28, .28),
        new THREE.MeshPhysicalMaterial({ color: 0xff744f, metalness: .24, roughness: .24, clearcoat: .9, emissive: 0x601b0e, emissiveIntensity: .23 })
    );
    codeCube.position.set(-1.85, .92, .3);
    codeCube.rotation.set(.45, .55, .3);
    assembly.add(codeCube);

    const sideCube = new THREE.Mesh(
        new THREE.IcosahedronGeometry(.16, 1),
        new THREE.MeshStandardMaterial({ color: 0x64d8b1, metalness: .55, roughness: .25, emissive: 0x0d4737, emissiveIntensity: .45 })
    );
    sideCube.position.set(1.9, -.92, .48);
    assembly.add(sideCube);

    const width = canvas.clientWidth || window.innerWidth;
    if (ambient) {
        assembly.position.set(width > 760 ? 2.45 : .08, width > 760 ? .05 : .62, -1.6);
        assembly.rotation.set(-.08, -.18, -.04);
        assembly.scale.setScalar(width > 760 ? .68 : .52);
    } else {
        assembly.position.set(0, -.02, 0);
        assembly.rotation.set(-.06, -.11, -.025);
        assembly.scale.setScalar(.9);
    }
    scene.add(assembly);
    return { assembly, orbitA, orbitB, nodes, codeCube, sideCube };
}

function addStars(scene, ambient) {
    const count = ambient ? (window.innerWidth < 700 ? 100 : 180) : 72;
    const positions = new Float32Array(count * 3);
    for (let index = 0; index < count; index += 1) {
        const offset = index * 3;
        positions[offset] = (Math.random() - .5) * (ambient ? 19 : 8);
        positions[offset + 1] = (Math.random() - .5) * (ambient ? 11 : 4.8);
        positions[offset + 2] = -1.7 - Math.random() * (ambient ? 10 : 3);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const stars = new THREE.Points(geometry, new THREE.PointsMaterial({
        color: 0xabc6ff,
        size: .022,
        transparent: true,
        opacity: ambient ? .45 : .32,
        sizeAttenuation: true
    }));
    scene.add(stars);
    return stars;
}

function createScene(canvas, ambient = false) {
    if (!canvas) return;
    let renderer;
    try {
        renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "low-power" });
    } catch {
        canvas.dataset.webgl = "unavailable";
        return;
    }

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(36, 1, .1, 80);
    camera.position.set(0, 0, ambient ? 7.6 : 5.7);
    scene.add(new THREE.HemisphereLight(0xc8dcff, 0x101727, 2.05));
    const key = new THREE.DirectionalLight(0xffffff, 3.2);
    key.position.set(-3, 4, 5);
    scene.add(key);
    const rim = new THREE.PointLight(0xff805d, 25, 14, 2);
    rim.position.set(3, -1.5, 3);
    scene.add(rim);

    const terminal = addTerminal(scene, canvas, ambient);
    const stars = addStars(scene, ambient);
    let frameRequest = 0;
    let lastFrame = 0;
    let active = !document.hidden;
    let dragX = 0;
    let dragY = 0;
    let lastDrag = null;
    let slowFrames = 0;
    let reducedRenderScale = false;

    if (canvas.id === "hero-3d-canvas") {
        canvas.addEventListener("pointerdown", (event) => {
            if (event.pointerType !== "mouse") return;
            lastDrag = { x: event.clientX, y: event.clientY };
            canvas.setPointerCapture(event.pointerId);
        });
        canvas.addEventListener("pointermove", (event) => {
            if (!lastDrag) return;
            dragY += (event.clientX - lastDrag.x) * .006;
            dragX += (event.clientY - lastDrag.y) * .006;
            dragX = Math.max(-.65, Math.min(.65, dragX));
            lastDrag = { x: event.clientX, y: event.clientY };
        });
        const reset = document.getElementById("hero-scene-reset");
        reset?.addEventListener("click", () => {
            dragX = 0;
            dragY = 0;
            terminal.assembly.rotation.set(-.06, -.11, -.025);
        });
    }
    canvas.addEventListener("pointerup", () => { lastDrag = null; });
    canvas.addEventListener("pointercancel", () => { lastDrag = null; });

    function resize() {
        const bounds = canvas.getBoundingClientRect();
        const width = Math.max(1, bounds.width);
        const height = Math.max(1, bounds.height);
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.15));
        renderer.setSize(width, height, false);
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
        if (ambient) {
            terminal.assembly.position.x = width > 760 ? 2.45 : .08;
            terminal.assembly.position.y = width > 760 ? .05 : .62;
            terminal.assembly.scale.setScalar(width > 760 ? .68 : .52);
        }
        render(performance.now());
    }

    function render(now = 0) {
        if (!active || document.hidden) return;
        const frameGap = lastFrame ? now - lastFrame : 1000 / 30;
        if (!reducedMotion && frameGap < 1000 / 30) {
            frameRequest = requestAnimationFrame(render);
            return;
        }
        lastFrame = now;
        const step = Math.min(2, Math.max(.5, frameGap / (1000 / 60)));
        if (frameGap > 48) slowFrames += 1;
        else slowFrames = Math.max(0, slowFrames - 1);
        if (slowFrames >= 6 && !reducedRenderScale) {
            reducedRenderScale = true;
            renderer.setPixelRatio(1);
            renderer.setSize(canvas.clientWidth || 1, canvas.clientHeight || 1, false);
            if (ambient) stars.visible = false;
        }
        const x = finePointer ? pointer.x : 0;
        const y = finePointer ? pointer.y : 0;
        const scroll = window.scrollY / Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
        if (!reducedMotion) {
            terminal.assembly.rotation.y += .0015 * step;
            terminal.orbitA.rotation.z += .0013 * step;
            terminal.orbitB.rotation.y -= .001 * step;
            terminal.codeCube.rotation.y += .008 * step;
            terminal.sideCube.rotation.x += .007 * step;
            terminal.nodes.forEach((node, index) => { node.rotation.y += (.003 + index * .00025) * step; });
        }
        terminal.assembly.rotation.x = y * -.055 + Math.sin(now * .00035) * (reducedMotion ? 0 : .018) + scroll * .22;
        terminal.assembly.rotation.x += dragX;
        terminal.assembly.rotation.y += dragY * .018;
        terminal.assembly.rotation.z = x * .055 - scroll * .08 + dragY * .018;
        stars.rotation.x = y * .014;
        stars.rotation.y = x * .016 + scroll * .06;
        renderer.render(scene, camera);
        if (!reducedMotion) frameRequest = requestAnimationFrame(render);
        if (canvas.id === "hero-3d-canvas") canvas.closest(".hero-3d-stage")?.classList.add("is-3d-ready");
    }

    const observer = new IntersectionObserver(([entry]) => {
        active = entry.isIntersecting && !document.hidden;
        if (active) {
            cancelAnimationFrame(frameRequest);
            render(performance.now());
        } else cancelAnimationFrame(frameRequest);
    });
    observer.observe(canvas);
    document.addEventListener("visibilitychange", () => {
        active = !document.hidden && canvas.getBoundingClientRect().bottom > 0 && canvas.getBoundingClientRect().top < window.innerHeight;
        if (active) render(performance.now());
        else cancelAnimationFrame(frameRequest);
    });
    window.addEventListener("resize", resize, { passive: true });
    window.addEventListener("scroll", () => { if (reducedMotion && active) render(performance.now()); }, { passive: true });
    resize();
    render(performance.now());
}

createScene(document.getElementById("site-3d-atmosphere"), true);
createScene(document.getElementById("hero-3d-canvas"), false);
