(() => {
    "use strict";

    document.addEventListener("DOMContentLoaded", () => {
        const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

        // Interruptible, pointer driven micro-interactions for cards and controls.
        const interactiveSelector = ".btn,.btn-outline,.btn-sm,.nav-tool,#theme-toggle,.chip";
        document.querySelectorAll(interactiveSelector).forEach((button) => {
            button.addEventListener("pointermove", (event) => {
                if (!window.matchMedia("(pointer: fine)").matches) return;
                const rect = button.getBoundingClientRect();
                const dx = event.clientX - (rect.left + rect.width / 2);
                const dy = event.clientY - (rect.top + rect.height / 2);
                button.style.setProperty("--mag-x", `${Math.max(-5, Math.min(5, dx * .12))}px`);
                button.style.setProperty("--mag-y", `${Math.max(-5, Math.min(5, dy * .12))}px`);
            });
            button.addEventListener("pointerleave", () => {
                button.style.setProperty("--mag-x", "0px");
                button.style.setProperty("--mag-y", "0px");
            });
        });
        document.querySelectorAll(".project-card,.article-card,.card").forEach((card) => {
            card.addEventListener("pointermove", (event) => {
                if (!window.matchMedia("(pointer: fine)").matches) return;
                const rect = card.getBoundingClientRect();
                card.style.setProperty("--spot-x", `${event.clientX - rect.left}px`);
                card.style.setProperty("--spot-y", `${event.clientY - rect.top}px`);
            });
        });
        const heroTitle = document.querySelector(".hero-title");
        if (heroTitle && !prefersReducedMotion && window.matchMedia("(pointer: fine)").matches) {
            let titleFrame = 0;
            heroTitle.addEventListener("pointermove", (event) => {
                if (titleFrame) cancelAnimationFrame(titleFrame);
                titleFrame = requestAnimationFrame(() => {
                    const r = heroTitle.getBoundingClientRect();
                    const x = (event.clientX - r.left) / r.width - .5;
                    const y = (event.clientY - r.top) / r.height - .5;
                    heroTitle.style.setProperty("--letter-x", `${x * 5}px`);
                    heroTitle.style.setProperty("--letter-y", `${y * 4}px`);
                });
            });
            heroTitle.addEventListener("pointerleave", () => {
                heroTitle.style.setProperty("--letter-x", "0px");
                heroTitle.style.setProperty("--letter-y", "0px");
            });
        }

        // Drag to reorder project cards. A single undo toast restores the previous order.
        document.querySelectorAll("#projects-grid,.projects-grid,#cms-all-projects").forEach((grid) => {
            let dragged = null, beforeOrder = [];
            grid.querySelectorAll(":scope > .project-card").forEach((card) => {
                card.draggable = true;
                card.addEventListener("dragstart", (event) => {
                    dragged = card;
                    beforeOrder = [...grid.children];
                    card.classList.add("is-dragging");
                    document.body.classList.add("is-reordering");
                    event.dataTransfer.effectAllowed = "move";
                    event.dataTransfer.setData("text/plain", card.querySelector("h3")?.textContent || "project");
                });
                card.addEventListener("dragover", (event) => {
                    if (!dragged || dragged === card) return;
                    event.preventDefault();
                    const after = event.clientY > card.getBoundingClientRect().top + card.offsetHeight / 2;
                    grid.insertBefore(dragged, after ? card.nextSibling : card);
                });
                card.addEventListener("drop", (event) => event.preventDefault());
                card.addEventListener("dragend", () => {
                    if (!dragged) return;
                    dragged.classList.remove("is-dragging");
                    document.body.classList.remove("is-reordering");
                    const restore = beforeOrder;
                    showToast("Project order changed", "info", () => restore.forEach((item) => grid.appendChild(item)));
                    dragged = null;
                });
            });
        });

        // ---------------- SHARED HELPERS ----------------
        function createNode(tag, className, text) {
            const node = document.createElement(tag);
            if (className) node.className = className;
            if (text !== undefined) node.textContent = text;
            return node;
        }

        // Small shared motion helpers used by theme, form, and copy feedback.
        const toastStack = createNode("div", "toast-stack");
        toastStack.setAttribute("role", "region");
        toastStack.setAttribute("aria-label", "Notifications");
        toastStack.setAttribute("aria-live", "polite");
        toastStack.setAttribute("aria-relevant", "additions");
        document.body.appendChild(toastStack);

        function showToast(text, kind = "info", undoAction = null) {
            const toast = createNode("div", `site-toast ${kind}`);
            toast.setAttribute("role", "status");
            if (kind === "success") {
                const mark = createNode("span", "toast-check", "✓");
                mark.setAttribute("aria-hidden", "true");
                toast.appendChild(mark);
            }
            toast.appendChild(createNode("span", "toast-copy", text));
            if (undoAction) {
                const undo = createNode("button", "toast-undo", "Undo");
                undo.type = "button";
                undo.addEventListener("click", () => { undoAction(); dismissToast(toast); showToast("Order restored", "success"); });
                toast.appendChild(undo);
            }
            const close = createNode("button", "toast-close", "×");
            close.type = "button";
            close.setAttribute("aria-label", "Dismiss notification");
            toast.appendChild(close);
            toastStack.appendChild(toast);
            while (toastStack.children.length > 3) dismissToast(toastStack.firstElementChild);
            let startX = 0;
            toast.addEventListener("pointerdown", (event) => { startX = event.clientX; });
            toast.addEventListener("pointerup", (event) => { if (Math.abs(event.clientX - startX) > 48) dismissToast(toast); });
            close.addEventListener("click", () => dismissToast(toast));
            window.setTimeout(() => dismissToast(toast), 3600);
        }

        function dismissToast(toast) {
            if (!toast || toast.classList.contains("is-leaving")) return;
            toast.classList.add("is-leaving");
            window.setTimeout(() => toast.remove(), 260);
        }

        function withColorWipe(update, event) {
            const root = document.documentElement;
            const x = event?.clientX ?? window.innerWidth - 32;
            const y = event?.clientY ?? 32;
            root.style.setProperty("--wipe-x", `${x}px`);
            root.style.setProperty("--wipe-y", `${y}px`);
            if (document.startViewTransition && !prefersReducedMotion) {
                document.startViewTransition(update);
            } else update();
        }

        function animateOdometer(element) {
            if (!element) return;
            const raw = element.dataset.odoValue || element.textContent.trim();
            const match = raw.match(/^(\D*)(\d+)(\D*)$/);
            if (!match) return;
            element.dataset.odoValue = raw;
            const prefix = match[1], target = Number(match[2]), suffix = match[3];
            const start = target > 100 ? Math.max(0, target - 18) : 0;
            const duration = prefersReducedMotion ? 0 : 850;
            const began = performance.now();
            function tick(now) {
                const p = duration ? Math.min(1, (now - began) / duration) : 1;
                const eased = 1 - Math.pow(1 - p, 3);
                const value = Math.round(start + (target - start) * eased);
                element.textContent = `${prefix}${String(value).padStart(match[2].length, "0")}${suffix}`;
                if (p < 1) requestAnimationFrame(tick);
            }
            requestAnimationFrame(tick);
        }

        function isSafeAssetUrl(url) {
            if (!url) return false;
            const trimmed = String(url).trim();
            if (trimmed.startsWith("Images/") || trimmed.startsWith("./Images/")) return true;
            try {
                const parsed = new URL(trimmed);
                return parsed.protocol === "https:" || parsed.protocol === "http:";
            } catch {
                return false;
            }
        }

        async function fetchJSON(url) {
            const controller = new AbortController();
            const timer = setTimeout(() => controller.abort(), 8000);
            try {
                const res = await fetch(url, { cache: "no-store", signal: controller.signal });
                if (!res.ok) throw new Error(`HTTP ${res.status}`);
                return await res.json();
            } finally {
                clearTimeout(timer);
            }
        }

        function showLoadNotice(container, message) {
            if (!container || container.querySelector(":scope > .load-notice")) return;
            const notice = createNode("p", "load-notice", message);
            notice.setAttribute("role", "status");
            container.prepend(notice);
        }

        async function copyText(text) {
            try {
                await navigator.clipboard.writeText(text);
                return true;
            } catch {
                try {
                    const area = document.createElement("textarea");
                    area.value = text;
                    area.setAttribute("readonly", "");
                    area.style.position = "fixed";
                    area.style.left = "-9999px";
                    document.body.appendChild(area);
                    area.select();
                    const ok = document.execCommand("copy");
                    area.remove();
                    return ok;
                } catch {
                    return false;
                }
            }
        }

        // ---------------- TYPING EFFECT ----------------
        const typingElement = document.getElementById("typing");
        if (typingElement) {
            const texts = [
                "Web Apps & Digital Products",
                "CSE Student · Prime University",
                "JavaScript · Python · UI"
            ];
            let textIndex = 0;
            let charIndex = texts[0].length;
            let isDeleting = true;

            function typeEffect() {
                const currentText = texts[textIndex];
                typingElement.textContent = isDeleting
                    ? currentText.substring(0, charIndex--)
                    : currentText.substring(0, charIndex++);

                let speed = isDeleting ? 36 : 72;

                if (!isDeleting && charIndex > currentText.length) {
                    speed = 1400;
                    isDeleting = true;
                    charIndex = currentText.length;
                } else if (isDeleting && charIndex < 0) {
                    isDeleting = false;
                    textIndex = (textIndex + 1) % texts.length;
                    charIndex = 0;
                    speed = 350;
                }

                setTimeout(typeEffect, speed);
            }

            if (!prefersReducedMotion) {
                setTimeout(typeEffect, 1200);
            } else {
                typingElement.textContent = texts[0];
            }
        }

        // ---------------- MOBILE MENU ----------------
        const menuToggle = document.getElementById("menu-toggle");
        const navLinks = document.getElementById("nav-links");
        if (menuToggle && navLinks) {
            menuToggle.addEventListener("click", () => {
                const isOpen = navLinks.classList.toggle("active");
                menuToggle.classList.toggle("active", isOpen);
                menuToggle.setAttribute("aria-expanded", String(isOpen));
            });

            navLinks.querySelectorAll("a").forEach((link) => {
                link.addEventListener("click", () => {
                    navLinks.classList.remove("active");
                    menuToggle.classList.remove("active");
                    menuToggle.setAttribute("aria-expanded", "false");
                });
            });

            document.addEventListener("keydown", (e) => {
                if (e.key === "Escape" && navLinks.classList.contains("active")) {
                    navLinks.classList.remove("active");
                    menuToggle.classList.remove("active");
                    menuToggle.setAttribute("aria-expanded", "false");
                    menuToggle.focus();
                }
            });
        }

        // ---------------- DARK MODE (saved choice wins, else system) ----------------
        const themeToggle = document.getElementById("theme-toggle");
        if (themeToggle) {
            const savedTheme = localStorage.getItem("theme");
            const isDark = savedTheme ? savedTheme === "dark" : true;
            document.body.classList.toggle("dark", isDark);
            themeToggle.textContent = isDark ? "☀️" : "🌙";

            themeToggle.addEventListener("click", (event) => {
                const nextIsDark = !document.body.classList.contains("dark");
                withColorWipe(() => {
                    document.body.classList.toggle("dark", nextIsDark);
                    themeToggle.textContent = nextIsDark ? "☀️" : "🌙";
                    localStorage.setItem("theme", nextIsDark ? "dark" : "light");
                }, event);
                showToast(`${nextIsDark ? "Dark" : "Light"} theme`, "success");
            });
        }

        // ---------------- ACCENT COLOR PICKER ----------------
        const ACCENTS = [
            { name: "Cobalt", hue: 224 },
            { name: "Violet", hue: 262 },
            { name: "Cyan", hue: 198 },
            { name: "Emerald", hue: 158 },
            { name: "Sunset", hue: 16 }
        ];
        const accentPicker = document.getElementById("accent-picker");
        if (accentPicker) {
            const applyHue = (hue) => {
                document.documentElement.style.setProperty("--hue", String(hue));
            };
            const savedHue = Number(localStorage.getItem("accentHue"));
            if (Number.isFinite(savedHue) && ACCENTS.some((a) => a.hue === savedHue)) {
                applyHue(savedHue);
            }

            const pop = createNode("div", "accent-pop");
            pop.setAttribute("role", "dialog");
            pop.setAttribute("aria-label", "Accent color choices");
            pop.appendChild(createNode("p", "accent-pop-title", "Accent color"));
            const row = createNode("div", "swatch-row");
            ACCENTS.forEach((accent) => {
                const swatch = document.createElement("button");
                swatch.type = "button";
                swatch.className = "swatch";
                swatch.style.background = `hsl(${accent.hue}, 100%, 60%)`;
                swatch.title = accent.name;
                swatch.setAttribute("aria-label", `Use ${accent.name} accent`);
                swatch.setAttribute("aria-pressed", String(Number(localStorage.getItem("accentHue")) === accent.hue));
                swatch.addEventListener("click", () => {
                    applyHue(accent.hue);
                    localStorage.setItem("accentHue", String(accent.hue));
                    row.querySelectorAll(".swatch").forEach((s) => s.setAttribute("aria-pressed", "false"));
                    swatch.setAttribute("aria-pressed", "true");
                    pop.classList.remove("open");
                    accentPicker.setAttribute("aria-expanded", "false");
                    accentPicker.focus();
                });
                row.appendChild(swatch);
            });
            pop.appendChild(row);
            accentPicker.parentElement.appendChild(pop);

            const togglePop = (open) => {
                pop.classList.toggle("open", open);
                accentPicker.setAttribute("aria-expanded", String(open));
                if (open) {
                    const first = pop.querySelector(".swatch");
                    if (first) first.focus();
                }
            };

            accentPicker.addEventListener("click", () => {
                togglePop(!pop.classList.contains("open"));
            });
            document.addEventListener("click", (e) => {
                if (pop.classList.contains("open") && !pop.contains(e.target) && e.target !== accentPicker) {
                    togglePop(false);
                }
            });
            document.addEventListener("keydown", (e) => {
                if (e.key === "Escape" && pop.classList.contains("open")) {
                    togglePop(false);
                    accentPicker.focus();
                }
            });
        }

        // ---------------- NAVBAR & SCROLL PROGRESS (GPU scaleX) ----------------
        const navbar = document.getElementById("navbar");
        const scrollProgress = document.getElementById("scroll-progress");
        let scrollTicking = false;

        function updateScrollUI() {
            const scrollY = window.scrollY;
            if (navbar) {
                navbar.classList.toggle("scrolled", scrollY > 24);
            }
            if (scrollProgress) {
                const docHeight = document.documentElement.scrollHeight - window.innerHeight;
                const ratio = docHeight > 0 ? Math.min(1, Math.max(0, scrollY / docHeight)) : 0;
                scrollProgress.style.transform = `scaleX(${ratio})`;
            }
            scrollTicking = false;
        }

        window.addEventListener("scroll", () => {
            if (!scrollTicking) {
                requestAnimationFrame(updateScrollUI);
                scrollTicking = true;
            }
        }, { passive: true });
        updateScrollUI();

        // ---------------- OPTIONAL AMBIENT SOUND ----------------
        const ambienceButton = document.getElementById("ambience-toggle");
        if (ambienceButton) {
            let audioContext = null, ambienceNodes = [];
            const stopAmbience = () => {
                ambienceNodes.forEach(node => { try { node.stop(); } catch {} });
                ambienceNodes = [];
                if (audioContext) { audioContext.close().catch(() => {}); audioContext = null; }
            };
            const setAmbience = async (on) => {
                ambienceButton.setAttribute("aria-pressed", String(on));
                ambienceButton.setAttribute("aria-label", on ? "Turn ambient sound off" : "Turn ambient sound on");
                ambienceButton.title = on ? "Ambient sound on" : "Ambient sound off";
                ambienceButton.innerHTML = `<i class="fa-solid ${on ? "fa-volume-high" : "fa-volume-xmark"}" aria-hidden="true"></i>`;
                if (!on) { stopAmbience(); return; }
                const AudioAPI = window.AudioContext || window.webkitAudioContext;
                if (!AudioAPI) { ambienceButton.title = "Ambient sound is not supported by this browser"; return; }
                try {
                    audioContext = new AudioAPI();
                    await audioContext.resume();
                    const master = audioContext.createGain();
                    master.gain.value = 0.045;
                    const filter = audioContext.createBiquadFilter();
                    filter.type = "lowpass"; filter.frequency.value = 950; filter.Q.value = 0.45;
                    filter.connect(master); master.connect(audioContext.destination);
                    // A soft, slow-moving D major ninth pad, synthesized locally with Web Audio.
                    [146.83, 220, 293.66, 369.99, 440].forEach((hz, index) => {
                        const voice = audioContext.createOscillator();
                        const level = audioContext.createGain();
                        voice.type = index === 0 ? "sine" : "triangle";
                        voice.frequency.value = hz;
                        level.gain.value = index === 0 ? 0.22 : 0.1;
                        voice.connect(level); level.connect(filter); voice.start(); ambienceNodes.push(voice);
                    });
                    const lfo = audioContext.createOscillator();
                    const lfoGain = audioContext.createGain();
                    lfo.frequency.value = 0.055; lfoGain.gain.value = 180;
                    lfo.connect(lfoGain); lfoGain.connect(filter.frequency); lfo.start(); ambienceNodes.push(lfo);
                } catch { stopAmbience(); ambienceButton.setAttribute("aria-pressed", "false"); }
            };
            ambienceButton.addEventListener("click", () => setAmbience(ambienceButton.getAttribute("aria-pressed") !== "true"));
        }

        // ---------------- ORBIT CATCH MINI GAME ----------------
        const startGame=document.getElementById("orbit-start"), target=document.getElementById("game-satellite"), field=document.getElementById("orbit-playfield");
        if(startGame && target && field){let score=0,remaining=30,timer,active=false;const scoreEl=document.getElementById("orbit-score"),timeEl=document.getElementById("orbit-time"),hint=document.getElementById("game-hint");startGame.addEventListener("click",()=>{clearInterval(timer);score=0;remaining=30;active=true;scoreEl.textContent="0";timeEl.textContent="30s";hint.textContent="Catch it!";target.hidden=false;startGame.textContent="Restart game";timer=setInterval(()=>{remaining--;timeEl.textContent=`${remaining}s`;if(remaining<=0){active=false;clearInterval(timer);target.hidden=true;hint.textContent=`Time! You caught ${score}.`;startGame.textContent="Play again";}},1000);});target.addEventListener("click",()=>{if(!active)return;score++;scoreEl.textContent=String(score);const r=field.getBoundingClientRect();target.style.left=`${12+Math.random()*76}%`;target.style.top=`${18+Math.random()*64}%`;});}

        // ---------------- GROUP SCROLL REVEAL ----------------
        const revealGroups = document.querySelectorAll(".reveal-group");
        if (revealGroups.length > 0) {
            if ("IntersectionObserver" in window && !prefersReducedMotion) {
                const observer = new IntersectionObserver(
                    (entries, obs) => {
                        entries.forEach((entry) => {
                            if (entry.isIntersecting) {
                                entry.target.classList.add("show");
                                obs.unobserve(entry.target);
                            }
                        });
                    },
                    { threshold: 0.08, rootMargin: "0px 0px -30px 0px" }
                );
                revealGroups.forEach((el) => observer.observe(el));
            } else {
                revealGroups.forEach((el) => el.classList.add("show"));
            }
        }

        // ---------------- INTRO ANIMATION (20 MIN RULE) ----------------
        const loader = document.getElementById("intro-loader");
        if (loader) {
            const lastVisit = Number(localStorage.getItem("introTime") || 0);
            const now = Date.now();
            const twentyMinutes = 20 * 60 * 1000;

            if (!prefersReducedMotion && (!lastVisit || now - lastVisit > twentyMinutes)) {
                localStorage.setItem("introTime", String(now));
                setTimeout(() => loader.classList.add("hide"), 650);
            } else {
                loader.style.display = "none";
            }
        }

        // ---------------- GPU CURSOR GLOW (translate3d) ----------------
        const glow = document.querySelector(".cursor-glow");
        if (glow && !prefersReducedMotion && window.matchMedia("(pointer: fine)").matches) {
            let mouseX = -999;
            let mouseY = -999;
            let glowX = -999;
            let glowY = -999;
            let glowActive = false;

            document.addEventListener("mousemove", (e) => {
                mouseX = e.clientX - 180;
                mouseY = e.clientY - 180;
                if (!glowActive) {
                    glowActive = true;
                    glowX = mouseX;
                    glowY = mouseY;
                    requestAnimationFrame(animateGlow);
                }
            }, { passive: true });

            function animateGlow() {
                glowX += (mouseX - glowX) * 0.14;
                glowY += (mouseY - glowY) * 0.14;
                glow.style.transform = `translate3d(${glowX.toFixed(1)}px, ${glowY.toFixed(1)}px, 0)`;

                if (Math.abs(mouseX - glowX) > 0.4 || Math.abs(mouseY - glowY) > 0.4) {
                    requestAnimationFrame(animateGlow);
                } else {
                    glowActive = false;
                }
            }
        }

        // ---------------- 3D STARFIELD BACKGROUND ----------------
        // Depth-projected particle field: stars race toward the viewer and the
        // whole field parallaxes with the pointer. Pauses while the tab is hidden.
        const canvas = document.getElementById("particles");
        if (canvas && !prefersReducedMotion && canvas.getContext("2d")) {
            const ctx = canvas.getContext("2d");
            let width = 0;
            let height = 0;
            let stars = [];
            let pointerX = 0;
            let pointerY = 0;
            let running = true;
            const getParticleHue = () => {
                const hue = getComputedStyle(document.documentElement).getPropertyValue("--hue").trim();
                return Number.parseFloat(hue) || 224;
            };

            function resizeCanvas() {
                const dpr = Math.min(window.devicePixelRatio || 1, 2);
                width = window.innerWidth;
                height = window.innerHeight;
                canvas.width = Math.floor(width * dpr);
                canvas.height = Math.floor(height * dpr);
                ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

                const count = width < 768 ? 90 : 170;
                stars = Array.from({ length: count }, () => ({
                    x: (Math.random() * 2 - 1) * width,
                    y: (Math.random() * 2 - 1) * height,
                    z: Math.random() * width,
                    pz: 0
                }));
            }

            resizeCanvas();
            window.addEventListener("resize", resizeCanvas, { passive: true });

            if (window.matchMedia("(pointer: fine)").matches) {
                document.addEventListener("mousemove", (e) => {
                    pointerX = (e.clientX / width - 0.5) * 26;
                    pointerY = (e.clientY / height - 0.5) * 26;
                }, { passive: true });
            }

            function animateStars() {
                if (!running) return;
                ctx.clearRect(0, 0, width, height);
                const centerX = width / 2 + pointerX;
                const centerY = height / 2 + pointerY;
                const focal = width * 0.9;
                const hue = getParticleHue();

                for (const star of stars) {
                    star.pz = star.z;
                    star.z -= 2.1;
                    if (star.z < 1) {
                        star.z = width;
                        star.pz = star.z;
                        star.x = (Math.random() * 2 - 1) * width;
                        star.y = (Math.random() * 2 - 1) * height;
                    }

                    const scale = focal / star.z;
                    const prevScale = focal / star.pz;
                    const sx = centerX + star.x * scale;
                    const sy = centerY + star.y * scale;
                    const psx = centerX + star.x * prevScale;
                    const psy = centerY + star.y * prevScale;

                    if (sx < 0 || sx > width || sy < 0 || sy > height) continue;

                    const depth = Math.min(1, Math.max(0, 1 - star.z / width));
                    const size = Math.max(0.4, depth * 2.1);
                    const alpha = 0.18 + depth * 0.55;

                    ctx.strokeStyle = `hsla(${hue}, 100%, ${58 + depth * 14}%, ${alpha})`;
                    ctx.lineWidth = size;
                    ctx.beginPath();
                    ctx.moveTo(psx, psy);
                    ctx.lineTo(sx, sy);
                    ctx.stroke();

                    ctx.fillStyle = `hsla(${hue}, 100%, ${64 + depth * 14}%, ${alpha})`;
                    ctx.beginPath();
                    ctx.arc(sx, sy, size / 2, 0, Math.PI * 2);
                    ctx.fill();
                }

                requestAnimationFrame(animateStars);
            }

            document.addEventListener("visibilitychange", () => {
                const shouldRun = !document.hidden;
                if (shouldRun && !running) {
                    running = true;
                    requestAnimationFrame(animateStars);
                } else if (!shouldRun) {
                    running = false;
                }
            });

            requestAnimationFrame(animateStars);
        }

        // ---------------- 3D TILT SURFACES ----------------
        // Includes CMS-rendered cards added after the initial page load.
        if (!prefersReducedMotion && window.matchMedia("(pointer: fine)").matches) {
            const attachTilt = (surface) => {
                if (!(surface instanceof HTMLElement) || surface.classList.contains("tilt-3d")) return;
                let frame = 0;
                let pointerX = 0.5;
                let pointerY = 0.5;
                surface.classList.add("tilt-3d");

                surface.addEventListener("pointermove", (e) => {
                    const rect = surface.getBoundingClientRect();
                    if (!rect.width || !rect.height) return;
                    pointerX = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
                    pointerY = Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height));
                    if (frame) return;
                    frame = requestAnimationFrame(() => {
                        const rotateY = (pointerX - 0.5) * 9;
                        const rotateX = (0.5 - pointerY) * 9;
                        surface.style.setProperty("--tilt-x", `${(pointerX * 100).toFixed(1)}%`);
                        surface.style.setProperty("--tilt-y", `${(pointerY * 100).toFixed(1)}%`);
                        surface.style.transform =
                            `perspective(1100px) translate3d(0, -3px, 0) rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg)`;
                        frame = 0;
                    });
                }, { passive: true });

                surface.addEventListener("pointerleave", () => {
                    if (frame) cancelAnimationFrame(frame);
                    frame = 0;
                    surface.style.transform = "";
                    surface.style.setProperty("--tilt-x", "50%");
                    surface.style.setProperty("--tilt-y", "50%");
                });
            };

            const tiltSelector = ".hero-card, .card, .project-card, .article-card";
            document.querySelectorAll(tiltSelector).forEach(attachTilt);
            if ("MutationObserver" in window) {
                const tiltObserver = new MutationObserver((mutations) => {
                    mutations.forEach((mutation) => {
                        mutation.addedNodes.forEach((node) => {
                            if (!(node instanceof HTMLElement)) return;
                            if (node.matches(tiltSelector)) attachTilt(node);
                            node.querySelectorAll(tiltSelector).forEach(attachTilt);
                        });
                    });
                });
                tiltObserver.observe(document.body, { childList: true, subtree: true });
            }
        }

        // ---------------- HERO 3D FALLBACK PARALLAX ----------------
        const heroStage = document.querySelector(".hero-3d-stage");
        if (heroStage && !prefersReducedMotion && window.matchMedia("(pointer: fine)").matches) {
            heroStage.addEventListener("pointermove", (event) => {
                const rect = heroStage.getBoundingClientRect();
                const x = (event.clientX - rect.left) / Math.max(rect.width, 1) - .5;
                const y = (event.clientY - rect.top) / Math.max(rect.height, 1) - .5;
                heroStage.style.setProperty("--stage-tilt-x", `${(-y * 9).toFixed(2)}deg`);
                heroStage.style.setProperty("--stage-tilt-y", `${(x * 12).toFixed(2)}deg`);
            }, { passive: true });
            heroStage.addEventListener("pointerleave", () => {
                heroStage.style.setProperty("--stage-tilt-x", "0deg");
                heroStage.style.setProperty("--stage-tilt-y", "0deg");
            }, { passive: true });
        }

        // ---------------- COPY BUTTONS ON CODE BLOCKS ----------------
        const copyEmailButton = document.getElementById("copy-email");
        if (copyEmailButton) {
            copyEmailButton.addEventListener("click", async () => {
                const copied = await copyText("sahiledu2007@gmail.com");
                copyEmailButton.textContent = copied ? "Email copied" : "Copy failed";
                window.setTimeout(() => { copyEmailButton.textContent = "Copy email address"; }, 1800);
            });
        }

        document.querySelectorAll("pre").forEach((pre) => {
            if (pre.querySelector(".copy-btn")) return;
            const btn = createNode("button", "copy-btn", "Copy");
            btn.type = "button";
            btn.setAttribute("aria-label", "Copy this code to the clipboard");
            btn.addEventListener("click", async () => {
                const ok = await copyText(pre.textContent || "");
                btn.textContent = ok ? "Copied ✓" : "Copy failed";
                setTimeout(() => { btn.textContent = "Copy"; }, 1600);
            });
            pre.appendChild(btn);
        });

        // ---------------- COMMAND PALETTE (Ctrl/Cmd + K) ----------------
        const paletteToggle = document.getElementById("palette-toggle");
        const PAGES = [
            { label: "Home", href: "index.html" },
            { label: "About", href: "about.html" },
            { label: "Projects", href: "projects.html" },
            { label: "Blog", href: "blog.html" },
            { label: "Contact", href: "contact.html" }
        ];

        const cmdk = createNode("div", "overlay-layer");
        cmdk.id = "cmdk-overlay";
        cmdk.setAttribute("role", "dialog");
        cmdk.setAttribute("aria-modal", "true");
        cmdk.setAttribute("aria-label", "Command palette");
        const panel = createNode("div", "cmdk-panel");
        const input = document.createElement("input");
        input.type = "text";
        input.className = "cmdk-input";
        input.placeholder = "Search pages, projects, articles, actions…";
        input.setAttribute("aria-label", "Search the site");
        input.setAttribute("autocomplete", "off");
        const list = createNode("ul", "cmdk-list");
        const help = createNode("p", "cmdk-help", "Enter opens · ↑ ↓ move · Esc closes");
        panel.appendChild(input);
        panel.appendChild(list);
        panel.appendChild(help);
        cmdk.appendChild(panel);
        document.body.appendChild(cmdk);

        const helpDialog = createNode("div", "overlay-layer");
        helpDialog.id = "shortcuts-overlay";
        helpDialog.setAttribute("role", "dialog");
        helpDialog.setAttribute("aria-modal", "true");
        helpDialog.setAttribute("aria-label", "Keyboard shortcuts");
        const helpPanel = createNode("div", "cmdk-panel");
        helpPanel.appendChild(createNode("h2", "", "Keyboard shortcuts"));
        helpPanel.appendChild(createNode("p", "cmdk-help", "Ctrl or Cmd + K — open the command palette"));
        helpPanel.appendChild(createNode("p", "cmdk-help", "? — show this shortcut list"));
        helpPanel.appendChild(createNode("p", "cmdk-help", "Esc — close a menu, palette, or dialog"));
        helpDialog.appendChild(helpPanel);
        document.body.appendChild(helpDialog);

        let paletteItems = [];
        let selected = 0;

        function paletteActions() {
            return [
                {
                    label: "Toggle dark mode",
                    kind: "Action",
                    keywords: "theme dark light",
                    run: () => {
                        const btn = document.getElementById("theme-toggle");
                        if (btn) btn.click();
                    }
                },
                {
                    label: "Copy link to this page",
                    kind: "Action",
                    keywords: "share url copy",
                    run: async () => {
                        const ok = await copyText(window.location.href);
                        if (paletteToggle) {
                            paletteToggle.title = ok ? "Link copied!" : "Copy failed";
                            setTimeout(() => { paletteToggle.title = "Search the site (Ctrl+K)"; }, 1600);
                        }
                    }
                },
                {
                    label: "Email Sahil",
                    kind: "Action",
                    keywords: "contact message mail",
                    href: "contact.html"
                }
            ];
        }

        function buildPaletteIndex(projects, blogs) {
            const items = PAGES.map((p) => ({ label: `Go to ${p.label}`, kind: "Page", keywords: p.label.toLowerCase(), href: p.href }));
            (projects || []).forEach((proj) => {
                items.push({
                    label: proj.title || "Project",
                    kind: "Project",
                    keywords: `${proj.title || ""} ${(proj.tags || []).join(" ")} ${proj.description || ""}`.toLowerCase(),
                    href: "projects.html#" + encodeURIComponent(proj.id || "")
                });
            });
            (blogs || []).forEach((post) => {
                items.push({
                    label: post.title || "Article",
                    kind: "Article",
                    keywords: `${post.title || ""} ${post.summary || ""} ${post.category || ""}`.toLowerCase(),
                    href: "blog.html#" + encodeURIComponent(post.id || "")
                });
            });
            paletteItems = items.concat(paletteActions());
        }

        function renderPalette(query) {
            const q = (query || "").trim().toLowerCase();
            const matches = paletteItems.filter((item) =>
                !q || item.label.toLowerCase().includes(q) || (item.keywords || "").includes(q)
            );
            selected = Math.min(selected, Math.max(0, matches.length - 1));
            list.innerHTML = "";
            if (matches.length === 0) {
                list.appendChild(createNode("li", "cmdk-empty", "Nothing matches that search."));
                return;
            }
            matches.forEach((item, idx) => {
                const li = createNode("li", "cmdk-item");
                li.setAttribute("role", "option");
                li.setAttribute("aria-selected", String(idx === selected));
                li.appendChild(createNode("span", "", item.label));
                li.appendChild(createNode("span", "cmdk-kind", item.kind));
                li.addEventListener("click", () => activatePaletteItem(item));
                list.appendChild(li);
            });
            list.dataset.count = String(matches.length);
        }

        function activatePaletteItem(item) {
            closePalette();
            if (item && typeof item.run === "function") {
                item.run();
                return;
            }
            if (item && item.href) {
                window.location.href = item.href;
            }
        }

        function openPalette() {
            selected = 0;
            input.value = "";
            renderPalette("");
            cmdk.classList.add("open");
            input.focus();
        }

        function closePalette() {
            cmdk.classList.remove("open");
            if (paletteToggle) paletteToggle.focus();
        }

        buildPaletteIndex([], []);

        if (paletteToggle) {
            paletteToggle.addEventListener("click", openPalette);
        }
        cmdk.addEventListener("click", (e) => {
            if (e.target === cmdk) closePalette();
        });
        input.addEventListener("input", () => {
            selected = 0;
            renderPalette(input.value);
        });
        input.addEventListener("keydown", (e) => {
            const count = Number(list.dataset.count || 0);
            if (e.key === "ArrowDown") {
                e.preventDefault();
                selected = (selected + 1) % Math.max(1, count);
                renderPalette(input.value);
            } else if (e.key === "ArrowUp") {
                e.preventDefault();
                selected = (selected - 1 + Math.max(1, count)) % Math.max(1, count);
                renderPalette(input.value);
            } else if (e.key === "Enter") {
                e.preventDefault();
                const q = input.value.trim().toLowerCase();
                const matches = paletteItems.filter((item) =>
                    !q || item.label.toLowerCase().includes(q) || (item.keywords || "").includes(q)
                );
                if (matches[selected]) activatePaletteItem(matches[selected]);
            }
        });

        document.addEventListener("keydown", (e) => {
            const typing = e.target instanceof HTMLElement &&
                (e.target.closest("input, textarea, select, [contenteditable='true']") !== null);
            if ((e.ctrlKey || e.metaKey) && (e.key === "k" || e.key === "K")) {
                e.preventDefault();
                if (cmdk.classList.contains("open")) closePalette();
                else openPalette();
                return;
            }
            if (e.key === "Escape") {
                if (cmdk.classList.contains("open")) closePalette();
                if (helpDialog.classList.contains("open")) {
                    helpDialog.classList.remove("open");
                }
                return;
            }
            if (!typing && (e.key === "?" || e.key === "/")) {
                if (e.key === "?") {
                    e.preventDefault();
                    helpDialog.classList.toggle("open");
                }
            }
        });

        helpDialog.addEventListener("click", (e) => {
            if (e.target === helpDialog) helpDialog.classList.remove("open");
        });

        // ---------------- CONTACT FORM: LIVE VALIDATION ----------------
        const captchaQuestion = document.getElementById("captcha-question");
        const form = document.getElementById("contactForm");
        const message = document.getElementById("form-message");
        let correctAnswer = 0;

        function generateCaptcha() {
            if (!captchaQuestion) return;
            const num1 = Math.floor(Math.random() * 10) + 1;
            const num2 = Math.floor(Math.random() * 10) + 1;
            correctAnswer = num1 + num2;
            captchaQuestion.textContent = `Quick check: what is ${num1} + ${num2}?`;
        }

        if (captchaQuestion) {
            generateCaptcha();
        }

        function setFieldError(inputEl, text) {
            if (!inputEl) return;
            let errorEl = document.getElementById(`${inputEl.id}-error`);
            if (!errorEl) {
                errorEl = createNode("p", "field-error", "");
                errorEl.id = `${inputEl.id}-error`;
                inputEl.setAttribute("aria-describedby", errorEl.id);
                inputEl.parentElement.appendChild(errorEl);
            }
            errorEl.textContent = text;
            if (text) inputEl.setAttribute("aria-invalid", "true");
            else inputEl.removeAttribute("aria-invalid");
        }

        function validateField(inputEl) {
            if (!inputEl) return true;
            const value = inputEl.value.trim();
            let error = "";
            if (!value) {
                error = "This field is required.";
            } else if (inputEl.id === "contact-email" && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value)) {
                error = "Enter a valid email address, like you@example.com.";
            } else if (inputEl.id === "contact-name" && value.length < 2) {
                error = "Enter at least 2 characters.";
            } else if (inputEl.id === "contact-msg" && value.length < 20) {
                error = "Add a little more detail — at least 20 characters.";
            } else if (inputEl.id === "captcha-input" && Number.isNaN(parseInt(inputEl.value, 10))) {
                error = "Enter the answer as a number.";
            }
            setFieldError(inputEl, error);
            return !error;
        }

        if (form) {
            ["contact-name", "contact-email", "contact-msg", "captcha-input"].forEach((id) => {
                const inputEl = document.getElementById(id);
                if (!inputEl) return;
                inputEl.addEventListener("blur", () => validateField(inputEl));
                inputEl.addEventListener("input", () => {
                    if (inputEl.getAttribute("aria-invalid") === "true") validateField(inputEl);
                });
            });

            form.addEventListener("submit", async (e) => {
                e.preventDefault();
                const inputs = ["contact-name", "contact-email", "contact-msg", "captcha-input"]
                    .map((id) => document.getElementById(id))
                    .filter(Boolean);
                const allValid = inputs.map((inputEl) => validateField(inputEl)).every(Boolean);
                const firstInvalid = inputs.find((inputEl) => inputEl.getAttribute("aria-invalid") === "true");
                if (firstInvalid) firstInvalid.focus();
                if (!allValid) return;

                const honeypot = form.querySelector('input[name="_gotcha"]');
                if (honeypot && honeypot.value) return;

                const captchaInput = document.getElementById("captcha-input");
                const userAnswer = captchaInput ? parseInt(captchaInput.value, 10) : NaN;
                if (userAnswer !== correctAnswer) {
                    message.textContent = "Incorrect math answer — please try again.";
                    message.classList.remove("hidden");
                    generateCaptcha();
                    captchaInput.value = "";
                    setTimeout(() => message.classList.add("hidden"), 3500);
                    return;
                }

                const data = new FormData(form);
                try {
                    const res = await fetch(form.action, {
                        method: form.method,
                        body: data,
                        headers: { Accept: "application/json" }
                    });

                    if (res.ok) {
                        message.textContent = "Message sent! I'll reply within 24 hours.";
                        form.reset();
                        generateCaptcha();
                    } else {
                        message.textContent = "Failed to send. Please email sahiledu2007@gmail.com directly.";
                    }
                } catch {
                    message.textContent = "Network error. Please email sahiledu2007@gmail.com directly.";
                }

                message.classList.remove("hidden");
                setTimeout(() => message.classList.add("hidden"), 4500);
            });
        }

        // ---------------- SAFE JSON CMS HYDRATION ----------------
        function buildProjectCard(proj, includeBottomLinks) {
            const article = createNode("article", "project-card");
            if (proj.id) article.id = proj.id;
            const media = createNode("div", "project-media");

            const img = document.createElement("img");
            img.className = "project-img";
            img.src = isSafeAssetUrl(proj.image) ? proj.image : "Images/sahildevwebpage.jpg";
            img.alt = proj.title ? `${proj.title} preview` : "Project preview";
            img.loading = "lazy";
            img.decoding = "async";
            img.width = 640;
            img.height = 400;
            media.appendChild(img);

            const overlay = createNode("div", "project-overlay");
            if (isSafeAssetUrl(proj.github)) {
                const gh = createNode("a", "btn-sm", proj.demo ? "GitHub" : "Download Code");
                gh.href = proj.github;
                gh.target = "_blank";
                gh.rel = "noopener noreferrer";
                overlay.appendChild(gh);
            }
            if (isSafeAssetUrl(proj.demo)) {
                const demo = createNode("a", "btn-sm outline", "Live Demo");
                demo.href = proj.demo;
                demo.target = "_blank";
                demo.rel = "noopener noreferrer";
                overlay.appendChild(demo);
            }
            media.appendChild(overlay);
            article.appendChild(media);

            const body = createNode("div", "project-body");
            body.appendChild(createNode("h3", "", proj.title || ""));
            if (proj.status) body.appendChild(createNode("span", "status-badge", proj.status));
            body.appendChild(createNode("p", "", proj.description || ""));
            if (proj.role) body.appendChild(createNode("p", "project-role", proj.role));
            if (Array.isArray(proj.highlights) && proj.highlights.length > 0) {
                const listEl = createNode("ul", "highlight-list");
                proj.highlights.slice(0, 5).forEach((hl) => listEl.appendChild(createNode("li", "", String(hl))));
                body.appendChild(listEl);
            }

            const tags = createNode("div", "tag-list");
            (proj.tags || []).forEach((t) => tags.appendChild(createNode("span", "tech-tag", t)));
            body.appendChild(tags);

            if (includeBottomLinks) {
                const links = createNode("div", "project-links");
                if (isSafeAssetUrl(proj.github)) {
                    const gh = createNode("a", "btn-sm", proj.demo ? "GitHub" : "Download");
                    gh.href = proj.github;
                    gh.target = "_blank";
                    gh.rel = "noopener noreferrer";
                    links.appendChild(gh);
                }
                if (isSafeAssetUrl(proj.demo)) {
                    const demo = createNode("a", "btn-sm outline", "Live Demo");
                    demo.href = proj.demo;
                    demo.target = "_blank";
                    demo.rel = "noopener noreferrer";
                    links.appendChild(demo);
                }
                body.appendChild(links);
            }

            article.appendChild(body);
            return article;
        }

        function renderProjectGrid(container, projects) {
            container.innerHTML = "";
            projects.forEach((p) => container.appendChild(buildProjectCard(p, true)));
        }

        // ---------------- PROJECT FILTERS & SEARCH ----------------
        function initProjectFilters(container, projects) {
            const searchInput = document.getElementById("project-search");
            const filterRow = document.getElementById("project-filters");
            const countEl = document.getElementById("projects-count");
            if (!searchInput || !filterRow || !countEl || !container) return;

            const tagSet = new Set();
            projects.forEach((p) => (p.tags || []).forEach((t) => tagSet.add(t)));
            const activeTags = new Set();

            const allBtn = createNode("button", "chip", "All");
            allBtn.type = "button";
            allBtn.setAttribute("aria-pressed", "true");
            allBtn.addEventListener("click", () => {
                activeTags.clear();
                filterRow.querySelectorAll(".chip").forEach((c) => c.setAttribute("aria-pressed", "false"));
                allBtn.setAttribute("aria-pressed", "true");
                applyFilters();
            });
            filterRow.appendChild(allBtn);

            Array.from(tagSet).sort().forEach((tag) => {
                const chip = createNode("button", "chip", tag);
                chip.type = "button";
                chip.setAttribute("aria-pressed", "false");
                chip.addEventListener("click", () => {
                    if (activeTags.has(tag)) {
                        activeTags.delete(tag);
                        chip.setAttribute("aria-pressed", "false");
                    } else {
                        activeTags.add(tag);
                        chip.setAttribute("aria-pressed", "true");
                        allBtn.setAttribute("aria-pressed", "false");
                    }
                    if (activeTags.size === 0) allBtn.setAttribute("aria-pressed", "true");
                    applyFilters();
                });
                filterRow.appendChild(chip);
            });

            function matches(p) {
                const q = searchInput.value.trim().toLowerCase();
                const text = `${p.title || ""} ${p.description || ""} ${(p.tags || []).join(" ")} ${p.role || ""}`.toLowerCase();
                const textOk = !q || text.includes(q);
                const tagOk = activeTags.size === 0 || (p.tags || []).some((t) => activeTags.has(t));
                return textOk && tagOk;
            }

            function applyFilters() {
                const visible = projects.filter(matches);
                renderProjectGrid(container, visible);
                countEl.textContent = visible.length === projects.length
                    ? `Showing every project (${projects.length})`
                    : `Showing ${visible.length} of ${projects.length} projects`;
                if (visible.length === 0) {
                    container.appendChild(createNode("p", "empty-state", "No projects match that search yet. Clear the filters to see everything."));
                }
            }

            searchInput.addEventListener("input", applyFilters);
        }

        // ---------------- BLOG SEARCH + COPY LINK ----------------
        function initBlogSearch(container) {
            const searchInput = document.getElementById("blog-search");
            const countEl = document.getElementById("blog-count");
            if (!searchInput || !container) return;

            function apply() {
                const q = searchInput.value.trim().toLowerCase();
                const cards = container.querySelectorAll(":scope > .article-card");
                const total = cards.length;
                let visible = 0;
                cards.forEach((card) => {
                    const text = card.textContent.toLowerCase();
                    const show = !q || text.includes(q);
                    card.classList.toggle("hidden", !show);
                    if (show) visible += 1;
                });
                if (countEl) {
                    countEl.textContent = visible === total
                        ? `Showing every article (${total})`
                        : `Showing ${visible} of ${total} articles`;
                }
            }

            searchInput.addEventListener("input", apply);

            container.querySelectorAll(":scope > .article-card").forEach((card) => {
                const head = createNode("div", "article-head");
                const heading = card.querySelector("h2");
                if (heading) {
                    card.insertBefore(head, heading);
                    head.appendChild(heading);
                } else {
                    card.prepend(head);
                }
                const btn = createNode("button", "copy-link-btn", "Copy link");
                btn.type = "button";
                btn.setAttribute("aria-label", `Copy a link to this article`);
                btn.addEventListener("click", async () => {
                    const ok = await copyText(`${window.location.origin}${window.location.pathname}#${card.id}`);
                    btn.textContent = ok ? "Copied ✓" : "Copy failed";
                    setTimeout(() => { btn.textContent = "Copy link"; }, 1600);
                });
                head.appendChild(btn);
            });
        }

        // ---------------- HYDRATE EVERYTHING FROM data/*.json ----------------
        async function hydrateFromRepoJson() {
            if (window.location.protocol === "file:") {
                buildPaletteIndex([], []);
                return;
            }

            const hasSite = document.getElementById("cms-hero-status") || document.getElementById("cms-quote");
            const featuredEl = document.getElementById("cms-featured-projects");
            const allProjectsEl = document.getElementById("cms-all-projects");
            const teasersEl = document.getElementById("cms-blog-teasers");
            const allBlogsEl = document.getElementById("cms-all-blogs");

            let projects = [];
            let blogs = [];

            if (hasSite) {
                try {
                    const site = await fetchJSON("data/site.json");
                    const statusEl = document.getElementById("cms-hero-status");
                    const leadEl = document.getElementById("cms-hero-lead");
                    const shippedEl = document.getElementById("cms-stat-shipped");
                    const activeEl = document.getElementById("cms-stat-active");
                    const replyEl = document.getElementById("cms-stat-reply");
                    const quoteEl = document.getElementById("cms-quote");

                    if (statusEl && site.hero?.status) statusEl.textContent = site.hero.status;
                    if (leadEl && site.hero?.lead) leadEl.textContent = site.hero.lead;
                    if (shippedEl && site.stats?.shipped) shippedEl.textContent = site.stats.shipped;
                    if (activeEl && site.stats?.active) activeEl.textContent = site.stats.active;
                    if (replyEl && site.stats?.reply) replyEl.textContent = site.stats.reply;
                    if (quoteEl && site.quote?.text) {
                        quoteEl.textContent = site.quote.text;
                        if (site.quote.author) {
                            quoteEl.appendChild(createNode("cite", "", `— ${site.quote.author}`));
                        }
                    }
                } catch {
                    // Built-in copy is complete; do not insert a notice into the hero grid.
                }
            }

            if (featuredEl || allProjectsEl) {
                try {
                    const loaded = await fetchJSON("data/projects.json");
                    if (Array.isArray(loaded)) projects = loaded;
                    if (projects.length > 0) {
                        if (featuredEl) {
                            const featured = projects.filter((p) => p.featured).slice(0, 3);
                            const list = featured.length > 0 ? featured : projects.slice(0, 3);
                            featuredEl.innerHTML = "";
                            list.forEach((p) => featuredEl.appendChild(buildProjectCard(p, false)));
                        }
                        if (allProjectsEl) {
                            renderProjectGrid(allProjectsEl, projects);
                            initProjectFilters(allProjectsEl, projects);
                        }
                    }
                } catch {
                    showLoadNotice(featuredEl || allProjectsEl, "Live project data could not load — showing the built-in projects.");
                }
            }

            if (teasersEl || allBlogsEl) {
                try {
                    const loaded = await fetchJSON("data/blogs.json");
                    if (Array.isArray(loaded)) blogs = loaded;
                    if (blogs.length > 0) {
                        if (teasersEl) {
                            teasersEl.innerHTML = "";
                            blogs.slice(0, 2).forEach((post) => {
                                const card = createNode("article", "card");
                                card.appendChild(createNode("h3", "", post.title));
                                card.appendChild(createNode("p", "", post.summary || post.body));
                                const links = createNode("div", "project-links");
                                const a = createNode("a", "btn-sm outline", "Read Article");
                                a.href = `blog.html#${encodeURIComponent(post.id)}`;
                                links.appendChild(a);
                                card.appendChild(links);
                                teasersEl.appendChild(card);
                            });
                            const cta = createNode("article", "card highlight");
                            cta.appendChild(createNode("h3", "", "Need a fast build?"));
                            cta.appendChild(createNode("p", "", "Slots for new web projects and collaborations fill quickly. Send your idea now and get a response within 24 hours."));
                            const ctaLinks = createNode("div", "project-links");
                            const ctaBtn = createNode("a", "btn-sm", "Message Me Now");
                            ctaBtn.href = "contact.html";
                            ctaLinks.appendChild(ctaBtn);
                            cta.appendChild(ctaLinks);
                            teasersEl.appendChild(cta);
                        }
                        if (allBlogsEl) {
                            allBlogsEl.innerHTML = "";
                            blogs.forEach((post) => {
                                const art = createNode("article", "article-card");
                                art.id = post.id;
                                const meta = createNode("div", "article-meta");
                                meta.appendChild(createNode("span", "tech-tag", post.category || "Article"));
                                meta.appendChild(createNode("span", "", post.readTime || "4 min read"));
                                if (post.updated) meta.appendChild(createNode("span", "", `Updated ${post.updated}`));
                                art.appendChild(meta);
                                art.appendChild(createNode("h2", "", post.title));
                                art.appendChild(createNode("p", "", post.body || post.summary));
                                if (post.codeSnippet) {
                                    const pre = document.createElement("pre");
                                    pre.appendChild(createNode("code", "", post.codeSnippet));
                                    art.appendChild(pre);
                                }
                                if (post.quote) {
                                    art.appendChild(createNode("blockquote", "quote", post.quote));
                                }
                                allBlogsEl.appendChild(art);
                            });
                            allBlogsEl.querySelectorAll("pre").forEach((pre) => {
                                if (pre.querySelector(".copy-btn")) return;
                                const btn = createNode("button", "copy-btn", "Copy");
                                btn.type = "button";
                                btn.addEventListener("click", async () => {
                                    const ok = await copyText(pre.textContent || "");
                                    btn.textContent = ok ? "Copied ✓" : "Copy failed";
                                    setTimeout(() => { btn.textContent = "Copy"; }, 1600);
                                });
                                pre.appendChild(btn);
                            });
                        }
                    }
                } catch {
                    showLoadNotice(allBlogsEl || teasersEl, "Live article data could not load — showing the built-in articles.");
                }
            }

            const allBlogsElFinal = document.getElementById("cms-all-blogs");
            if (allBlogsElFinal && !allBlogsElFinal.dataset.searchWired) {
                initBlogSearch(allBlogsElFinal);
                allBlogsElFinal.dataset.searchWired = "1";
            }

            buildPaletteIndex(projects, blogs);
            document.querySelectorAll(".stat-num").forEach(animateOdometer);
        }

        hydrateFromRepoJson();
    });
})();
