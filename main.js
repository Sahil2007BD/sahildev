document.addEventListener("DOMContentLoaded", () => {
    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    // ---------------- TYPING EFFECT ----------------
    const typingElement = document.getElementById("typing");
    if (typingElement) {
        const texts = [
            "Shipping Fast Web Apps",
            "CSE Student · Prime University",
            "Building With JS & Python"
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
    }

    // ---------------- DARK MODE ----------------
    const themeToggle = document.getElementById("theme-toggle");
    if (themeToggle) {
        if (localStorage.getItem("theme") === "dark") {
            document.body.classList.add("dark");
            themeToggle.textContent = "☀️";
        }

        themeToggle.addEventListener("click", () => {
            const isDark = document.body.classList.toggle("dark");
            themeToggle.textContent = isDark ? "☀️" : "🌙";
            localStorage.setItem("theme", isDark ? "dark" : "light");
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

    // ---------------- PARTICLE BACKGROUND (>= 24fps, DPR-aware) ----------------
    const canvas = document.getElementById("particles");
    if (canvas && !prefersReducedMotion) {
        const ctx = canvas.getContext("2d");
        let width = 0;
        let height = 0;
        let particles = [];

        function resizeCanvas() {
            const dpr = Math.min(window.devicePixelRatio || 1, 2);
            width = window.innerWidth;
            height = window.innerHeight;
            canvas.width = Math.floor(width * dpr);
            canvas.height = Math.floor(height * dpr);
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

            const count = width < 768 ? 28 : 52;
            particles = Array.from({ length: count }, () => ({
                x: Math.random() * width,
                y: Math.random() * height,
                size: Math.random() * 1.8 + 0.8,
                speedX: (Math.random() - 0.5) * 0.45,
                speedY: (Math.random() - 0.5) * 0.45
            }));
        }

        resizeCanvas();
        window.addEventListener("resize", resizeCanvas, { passive: true });

        function animateParticles() {
            ctx.clearRect(0, 0, width, height);
            ctx.fillStyle = "hsla(224, 100%, 62%, 0.42)";

            for (let i = 0; i < particles.length; i++) {
                const p = particles[i];
                p.x += p.speedX;
                p.y += p.speedY;

                if (p.x < 0) p.x = width;
                else if (p.x > width) p.x = 0;
                if (p.y < 0) p.y = height;
                else if (p.y > height) p.y = 0;

                ctx.beginPath();
                ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
                ctx.fill();
            }

            requestAnimationFrame(animateParticles);
        }

        requestAnimationFrame(animateParticles);
    }

    // ---------------- MATH CAPTCHA & CONTACT FORM ----------------
    const captchaQuestion = document.getElementById("captcha-question");
    const form = document.getElementById("contactForm");
    const message = document.getElementById("form-message");
    let correctAnswer = 0;

    function generateCaptcha() {
        if (!captchaQuestion) return;
        const num1 = Math.floor(Math.random() * 10) + 1;
        const num2 = Math.floor(Math.random() * 10) + 1;
        correctAnswer = num1 + num2;
        captchaQuestion.textContent = `Quick check: What is ${num1} + ${num2}?`;
    }

    if (captchaQuestion) {
        generateCaptcha();
    }

    if (form && message) {
        form.addEventListener("submit", async (e) => {
            e.preventDefault();
            const captchaInput = document.getElementById("captcha-input");
            const userAnswer = captchaInput ? parseInt(captchaInput.value, 10) : NaN;

            if (userAnswer !== correctAnswer) {
                message.textContent = "Incorrect math answer — please try again.";
                message.classList.remove("hidden");
                generateCaptcha();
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

    function createNode(tag, className, text) {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (text !== undefined) node.textContent = text;
        return node;
    }

    function buildProjectCard(proj, includeBottomLinks) {
        const article = createNode("article", "project-card");
        const media = createNode("div", "project-media");

        const img = document.createElement("img");
        img.className = "project-img";
        img.src = isSafeAssetUrl(proj.image) ? proj.image : "Images/sahildevwebpage.jpg";
        img.alt = proj.title || "Project preview";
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
        body.appendChild(createNode("p", "", proj.description || ""));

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

    async function hydrateFromRepoJson() {
        if (window.location.protocol === "file:") return;

        const hasSite = document.getElementById("cms-hero-status") || document.getElementById("cms-quote");
        const featuredEl = document.getElementById("cms-featured-projects");
        const allProjectsEl = document.getElementById("cms-all-projects");
        const teasersEl = document.getElementById("cms-blog-teasers");
        const allBlogsEl = document.getElementById("cms-all-blogs");

        if (hasSite) {
            try {
                const res = await fetch("data/site.json", { cache: "no-cache" });
                if (res.ok) {
                    const site = await res.json();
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
                }
            } catch { /* keep static fallback */ }
        }

        if (featuredEl || allProjectsEl) {
            try {
                const res = await fetch("data/projects.json", { cache: "no-cache" });
                if (res.ok) {
                    const projects = await res.json();
                    if (Array.isArray(projects) && projects.length > 0) {
                        if (featuredEl) {
                            const featured = projects.filter((p) => p.featured).slice(0, 3);
                            const list = featured.length > 0 ? featured : projects.slice(0, 3);
                            featuredEl.innerHTML = "";
                            list.forEach((p) => featuredEl.appendChild(buildProjectCard(p, false)));
                        }
                        if (allProjectsEl) {
                            allProjectsEl.innerHTML = "";
                            projects.forEach((p) => allProjectsEl.appendChild(buildProjectCard(p, true)));
                        }
                    }
                }
            } catch { /* keep static fallback */ }
        }

        if (teasersEl || allBlogsEl) {
            try {
                const res = await fetch("data/blogs.json", { cache: "no-cache" });
                if (res.ok) {
                    const blogs = await res.json();
                    if (Array.isArray(blogs) && blogs.length > 0) {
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
                        }
                    }
                }
            } catch { /* keep static fallback */ }
        }
    }

    hydrateFromRepoJson();
});
