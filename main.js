(() => {
    "use strict";

    document.addEventListener("DOMContentLoaded", () => {
        // ---------------- SHARED HELPERS ----------------
        function createNode(tag, className, text) {
            const node = document.createElement(tag);
            if (className) node.className = className;
            if (text !== undefined) node.textContent = text;
            return node;
        }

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
            close.addEventListener("click", () => dismissToast(toast));
            window.setTimeout(() => dismissToast(toast), 3600);
        }

        function dismissToast(toast) {
            if (!toast || toast.classList.contains("is-leaving")) return;
            toast.classList.add("is-leaving");
            window.setTimeout(() => toast.remove(), 200);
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
                const res = await fetch(url, { cache: "force-cache", signal: controller.signal });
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

        // ---------------- THEME (saved choice wins, else system) ----------------
        const themeToggle = document.getElementById("theme-toggle");
        const savedTheme = localStorage.getItem("theme");
        const startDark = savedTheme
            ? savedTheme === "dark"
            : window.matchMedia("(prefers-color-scheme: dark)").matches;
        document.body.classList.toggle("dark", startDark);
        if (themeToggle) {
            const syncThemeButton = () => {
                const dark = document.body.classList.contains("dark");
                themeToggle.setAttribute("aria-pressed", String(dark));
                themeToggle.setAttribute("aria-label", dark ? "Switch to light theme" : "Switch to dark theme");
            };
            syncThemeButton();
            themeToggle.addEventListener("click", () => {
                const nextIsDark = !document.body.classList.contains("dark");
                document.body.classList.toggle("dark", nextIsDark);
                localStorage.setItem("theme", nextIsDark ? "dark" : "light");
                const meta = document.querySelector('meta[name="theme-color"]');
                if (meta) meta.setAttribute("content", nextIsDark ? "#14181f" : "#f3f0ea");
                syncThemeButton();
                showToast(`${nextIsDark ? "Dark" : "Light"} theme`, "success");
            });
        }

        // ---------------- ORBIT CATCH MINI GAME ----------------
        const startGame = document.getElementById("orbit-start");
        const target = document.getElementById("game-satellite");
        const field = document.getElementById("orbit-playfield");
        if (startGame && target && field) {
            let score = 0, remaining = 30, timer, active = false;
            const scoreEl = document.getElementById("orbit-score");
            const timeEl = document.getElementById("orbit-time");
            const hint = document.getElementById("game-hint");
            startGame.addEventListener("click", () => {
                clearInterval(timer);
                score = 0; remaining = 30; active = true;
                scoreEl.textContent = "0";
                timeEl.textContent = "30s";
                hint.textContent = "Catch it";
                target.hidden = false;
                startGame.textContent = "Restart game";
                timer = setInterval(() => {
                    remaining--;
                    timeEl.textContent = `${remaining}s`;
                    if (remaining <= 0) {
                        active = false;
                        clearInterval(timer);
                        target.hidden = true;
                        hint.textContent = `Time. You caught ${score}.`;
                        startGame.textContent = "Play again";
                    }
                }, 1000);
            });
            target.addEventListener("click", () => {
                if (!active) return;
                score++;
                scoreEl.textContent = String(score);
                target.style.left = `${12 + Math.random() * 76}%`;
                target.style.top = `${18 + Math.random() * 64}%`;
            });
        }

        // ---------------- HILLCREST DRIVE EMBED ----------------
        const gameEmbed = document.getElementById("game-embed");
        if (gameEmbed) {
            const frame = gameEmbed.querySelector("iframe");
            const loadFrame = () => {
                if (!frame || frame.src) return;
                const src = frame.dataset.src;
                if (src) frame.src = src;
            };
            if ("IntersectionObserver" in window) {
                const frameObserver = new IntersectionObserver((entries, observer) => {
                    if (entries.some((entry) => entry.isIntersecting)) {
                        loadFrame();
                        observer.disconnect();
                    }
                }, { rootMargin: "600px 0px" });
                frameObserver.observe(gameEmbed);
            } else {
                loadFrame();
            }
            window.addEventListener("message", (event) => {
                if (!frame || event.source !== frame.contentWindow || !event.data) return;
                if (event.data.type === "hillcrest-ready") gameEmbed.classList.add("is-ready");
            });
            const startBtn = document.getElementById("game-start-btn");
            if (startBtn && frame) {
                startBtn.addEventListener("click", () => {
                    loadFrame();
                    if (frame.contentWindow) {
                        frame.contentWindow.postMessage({ type: "hillcrest-start" }, "*");
                    }
                    gameEmbed.classList.add("is-playing");
                    frame.focus();
                });
            }
            window.addEventListener("blur", () => {
                if (frame && document.activeElement === frame) gameEmbed.classList.add("is-playing");
            });
        }

        // ---------------- COPY BUTTONS ----------------
        const copyEmailButton = document.getElementById("copy-email");
        if (copyEmailButton) {
            const label = copyEmailButton.textContent;
            copyEmailButton.addEventListener("click", async () => {
                const copied = await copyText("sahiledu2007@gmail.com");
                copyEmailButton.textContent = copied ? "Email copied" : "Copy failed";
                window.setTimeout(() => { copyEmailButton.textContent = label; }, 1800);
            });
        }

        function addCopyButton(pre) {
            if (pre.querySelector(".copy-btn")) return;
            const btn = createNode("button", "copy-btn", "Copy");
            btn.type = "button";
            btn.setAttribute("aria-label", "Copy this code");
            btn.addEventListener("click", async () => {
                const ok = await copyText(pre.textContent || "");
                btn.textContent = ok ? "Copied" : "Copy failed";
                setTimeout(() => { btn.textContent = "Copy"; }, 1600);
            });
            pre.appendChild(btn);
        }

        document.querySelectorAll("pre").forEach(addCopyButton);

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
        input.placeholder = "Search pages, projects, articles, actions";
        input.setAttribute("aria-label", "Search the site");
        input.setAttribute("autocomplete", "off");
        const list = createNode("ul", "cmdk-list");
        const help = createNode("p", "cmdk-help", "Enter opens, arrows move, Esc closes");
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
        helpPanel.appendChild(createNode("p", "cmdk-help", "Ctrl or Cmd + K opens the command palette"));
        helpPanel.appendChild(createNode("p", "cmdk-help", "? shows this shortcut list"));
        helpPanel.appendChild(createNode("p", "cmdk-help", "Esc closes a menu, palette, or dialog"));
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
                        showToast(ok ? "Link copied" : "Copy failed", ok ? "success" : "info");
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
            if (!typing && e.key === "?") {
                e.preventDefault();
                helpDialog.classList.toggle("open");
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
                error = "Add a little more detail, at least 20 characters.";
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
                    message.textContent = "Incorrect math answer. Please try again.";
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
                        message.textContent = "Message sent. I will reply within 24 hours.";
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
            img.src = isSafeAssetUrl(proj.image) ? proj.image : "Images/sahildevwebpage-640.jpg";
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
                if (links.children.length) body.appendChild(links);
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

            let filterFrame = 0;
            searchInput.addEventListener("input", () => {
                cancelAnimationFrame(filterFrame);
                filterFrame = requestAnimationFrame(applyFilters);
            });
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
                btn.setAttribute("aria-label", "Copy a link to this article");
                btn.addEventListener("click", async () => {
                    const ok = await copyText(`${window.location.origin}${window.location.pathname}#${card.id}`);
                    btn.textContent = ok ? "Copied" : "Copy failed";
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

            const sitePromise = hasSite
                ? fetchJSON("data/site.json").then((site) => {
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
                }).catch(() => {
                    // Built-in copy is complete.
                })
                : Promise.resolve();

            const projectsPromise = (featuredEl || allProjectsEl)
                ? fetchJSON("data/projects.json").then((loaded) => {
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
                }).catch(() => {
                    showLoadNotice(featuredEl || allProjectsEl, "Live project data could not load. Showing the built-in projects.");
                })
                : Promise.resolve();

            const blogsPromise = (teasersEl || allBlogsEl)
                ? fetchJSON("data/blogs.json").then((loaded) => {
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
                            allBlogsEl.querySelectorAll("pre").forEach(addCopyButton);
                        }
                    }
                }).catch(() => {
                    showLoadNotice(allBlogsEl || teasersEl, "Live article data could not load. Showing the built-in articles.");
                })
                : Promise.resolve();

            await Promise.all([sitePromise, projectsPromise, blogsPromise]);

            const allBlogsElFinal = document.getElementById("cms-all-blogs");
            if (allBlogsElFinal && !allBlogsElFinal.dataset.searchWired) {
                initBlogSearch(allBlogsElFinal);
                allBlogsElFinal.dataset.searchWired = "1";
            }

            buildPaletteIndex(projects, blogs);
        }

        hydrateFromRepoJson();
    });
})();
