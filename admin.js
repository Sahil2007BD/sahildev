(() => {
    "use strict";

    const VAULT_KEY = "sahildev_vault_v1";
    const PBKDF2_ITERATIONS = 310000;
    const INACTIVITY_LIMIT_MS = 15 * 60 * 1000;

    const root = document.getElementById("admin-root");
    if (!root) return;

    // Session state lives ONLY in closure memory — never in localStorage or URL
    let session = {
        token: null,
        owner: "Sahil2007BD",
        repo: "sahildev",
        branch: "main",
        userLogin: null,
        activeTab: "projects",
        site: null,
        projects: [],
        blogs: [],
        shas: {},
        editingProjectIndex: -1,
        editingBlogIndex: -1
    };

    let failedAttempts = 0;
    let lockedUntil = 0;
    let inactivityTimer = null;

    // ---------------- CRYPTO HELPERS (PBKDF2 + AES-GCM-256) ----------------
    function bufToBase64(buf) {
        const bytes = new Uint8Array(buf);
        let bin = "";
        for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
        return btoa(bin);
    }

    function base64ToBuf(b64) {
        const bin = atob(b64);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        return bytes.buffer;
    }

    async function deriveKey(password, saltBytes) {
        const enc = new TextEncoder();
        const keyMaterial = await crypto.subtle.importKey(
            "raw",
            enc.encode(password),
            "PBKDF2",
            false,
            ["deriveKey"]
        );
        return crypto.subtle.deriveKey(
            {
                name: "PBKDF2",
                salt: saltBytes,
                iterations: PBKDF2_ITERATIONS,
                hash: "SHA-256"
            },
            keyMaterial,
            { name: "AES-GCM", length: 256 },
            false,
            ["encrypt", "decrypt"]
        );
    }

    async function encryptVault(payloadObj, password) {
        const salt = crypto.getRandomValues(new Uint8Array(16));
        const iv = crypto.getRandomValues(new Uint8Array(12));
        const key = await deriveKey(password, salt);
        const plaintext = new TextEncoder().encode(JSON.stringify(payloadObj));
        const ciphertext = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, plaintext);
        return {
            v: 1,
            salt: bufToBase64(salt.buffer),
            iv: bufToBase64(iv.buffer),
            data: bufToBase64(ciphertext)
        };
    }

    async function decryptVault(vaultObj, password) {
        const salt = new Uint8Array(base64ToBuf(vaultObj.salt));
        const iv = new Uint8Array(base64ToBuf(vaultObj.iv));
        const data = base64ToBuf(vaultObj.data);
        const key = await deriveKey(password, salt);
        const decrypted = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, data);
        return JSON.parse(new TextDecoder().decode(decrypted));
    }

    // ---------------- SAFE DOM & URL HELPERS ----------------
    function el(tag, attrs = {}, children = []) {
        const node = document.createElement(tag);
        for (const [k, v] of Object.entries(attrs)) {
            if (k === "class") node.className = v;
            else if (k === "text") node.textContent = v;
            else if (k.startsWith("on") && typeof v === "function") node.addEventListener(k.slice(2), v);
            else node.setAttribute(k, v);
        }
        for (const child of children) {
            if (typeof child === "string") node.appendChild(document.createTextNode(child));
            else if (child) node.appendChild(child);
        }
        return node;
    }

    function isSafeUrl(url) {
        if (!url) return true;
        const trimmed = url.trim();
        if (trimmed.startsWith("Images/") || trimmed.startsWith("./Images/")) return true;
        try {
            const parsed = new URL(trimmed);
            return parsed.protocol === "https:" || parsed.protocol === "http:";
        } catch {
            return false;
        }
    }

    // ---------------- CONTENT VALIDATION (matches data/SCHEMA.md & tools/validate_data.py) ----------------
    function textLen(value) {
        return typeof value === "string" ? value.trim().length : 0;
    }

    function rangeProblem(label, value, lo, hi) {
        const n = textLen(value);
        if (n < lo) return `${label} must be at least ${lo} characters.`;
        if (n > hi) return `${label} must be at most ${hi} characters.`;
        return "";
    }

    function validateProjectItem(item) {
        if (!/^[a-z0-9-]{2,60}$/.test(item.id || "")) {
            return "Project id must be 2-60 characters: lowercase letters, numbers, and dashes.";
        }
        return rangeProblem("Project title", item.title, 2, 90)
            || rangeProblem("Project description", item.description, 20, 400)
            || rangeProblem("Project role", item.role, 0, 160)
            || rangeProblem("Project status", item.status, 0, 24)
            || rangeProblem("Image path", item.image, 1, 300)
            || ((item.tags || []).length > 8 ? "Use at most 8 tech tags." : "")
            || ((item.tags || []).some((t) => textLen(t) > 24 || !t.trim()) ? "Each tag must be 1-24 characters." : "")
            || ((item.highlights || []).length > 5 ? "Use at most 5 highlight bullets." : "")
            || ((item.highlights || []).some((h) => textLen(h) > 160 || textLen(h) < 4) && (item.highlights || []).length > 0
                ? "Each highlight must be 4-160 characters." : "");
    }

    function validateBlogPost(post) {
        if (!/^[a-z0-9-]{2,60}$/.test(post.id || "")) {
            return "Post id must be 2-60 characters: lowercase letters, numbers, and dashes.";
        }
        if (post.updated && !/^\d{4}-\d{2}-\d{2}$/.test(post.updated)) {
            return "Updated date must look like YYYY-MM-DD.";
        }
        return rangeProblem("Post title", post.title, 2, 90)
            || rangeProblem("Category badge", post.category, 2, 48)
            || rangeProblem("Read time", post.readTime, 2, 24)
            || rangeProblem("Summary", post.summary, 20, 200)
            || rangeProblem("Article body", post.body, 40, 1200)
            || rangeProblem("Code snippet", post.codeSnippet, 0, 800)
            || rangeProblem("Highlight quote", post.quote, 0, 240);
    }

    function validateSiteSettings(site) {
        return rangeProblem("Availability status", site.hero && site.hero.status, 3, 80)
            || rangeProblem("Hero lead copy", site.hero && site.hero.lead, 20, 320)
            || rangeProblem("Shipped stat", site.stats && site.stats.shipped, 1, 16)
            || rangeProblem("Active stat", site.stats && site.stats.active, 1, 16)
            || rangeProblem("Reply stat", site.stats && site.stats.reply, 1, 16)
            || rangeProblem("Home quote", site.quote && site.quote.text, 10, 320)
            || rangeProblem("Quote author", site.quote && site.quote.author, 0, 80);
    }

    function utf8ToBase64(str) {
        const bytes = new TextEncoder().encode(str);
        let bin = "";
        for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
        return btoa(bin);
    }

    function base64ToUtf8(b64) {
        const bin = atob(b64.replace(/\n/g, ""));
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        return new TextDecoder().decode(bytes);
    }

    // ---------------- INACTIVITY LOCK ----------------
    function resetInactivityTimer() {
        if (!session.token) return;
        clearTimeout(inactivityTimer);
        inactivityTimer = setTimeout(() => {
            lockSession("Locked automatically after 15 minutes of inactivity.");
        }, INACTIVITY_LIMIT_MS);
    }

    ["click", "keydown", "mousemove", "scroll"].forEach((evt) => {
        window.addEventListener(evt, resetInactivityTimer, { passive: true });
    });

    function lockSession(notice = "") {
        clearTimeout(inactivityTimer);
        session.token = null;
        session.userLogin = null;
        session.shas = {};
        renderAuthScreen(notice);
    }

    // ---------------- GITHUB REST API ----------------
    async function ghFetch(path, options = {}) {
        if (!session.token) throw new Error("Not authenticated.");
        const res = await fetch(`https://api.github.com${path}`, {
            ...options,
            headers: {
                Accept: "application/vnd.github+json",
                Authorization: `Bearer ${session.token}`,
                "X-GitHub-Api-Version": "2022-11-28",
                ...(options.headers || {})
            }
        });
        if (!res.ok) {
            const errBody = await res.json().catch(() => ({}));
            throw new Error(errBody.message || `GitHub API error (${res.status})`);
        }
        return res.json();
    }

    async function verifyRepoAccess(owner, repo, token) {
        const prev = session.token;
        session.token = token;
        try {
            const [user, repoData] = await Promise.all([
                ghFetch("/user"),
                ghFetch(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`)
            ]);
            if (!repoData.permissions || !repoData.permissions.push) {
                throw new Error("Token does not have write (Contents: Read & Write) permission on this repository.");
            }
            return user.login;
        } catch (err) {
            session.token = prev;
            throw err;
        }
    }

    async function loadRepoFile(filePath) {
        const data = await ghFetch(
            `/repos/${encodeURIComponent(session.owner)}/${encodeURIComponent(session.repo)}/contents/${filePath}?ref=${encodeURIComponent(session.branch)}`
        );
        session.shas[filePath] = data.sha;
        return JSON.parse(base64ToUtf8(data.content));
    }

    async function saveRepoFile(filePath, jsonValue, commitMessage) {
        const contentStr = JSON.stringify(jsonValue, null, 2) + "\n";
        const body = {
            message: commitMessage,
            content: utf8ToBase64(contentStr),
            branch: session.branch
        };
        if (session.shas[filePath]) {
            body.sha = session.shas[filePath];
        }
        const res = await ghFetch(
            `/repos/${encodeURIComponent(session.owner)}/${encodeURIComponent(session.repo)}/contents/${filePath}`,
            {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(body)
            }
        );
        if (res.content && res.content.sha) {
            session.shas[filePath] = res.content.sha;
        }
    }

    async function loadAllData() {
        const [site, projects, blogs] = await Promise.all([
            loadRepoFile("data/site.json"),
            loadRepoFile("data/projects.json"),
            loadRepoFile("data/blogs.json")
        ]);
        session.site = site;
        session.projects = Array.isArray(projects) ? projects : [];
        session.blogs = Array.isArray(blogs) ? blogs : [];
    }

    // ---------------- AUTH / VAULT UI ----------------
    function renderAuthScreen(notice = "") {
        root.innerHTML = "";
        const storedVaultRaw = localStorage.getItem(VAULT_KEY);
        const hasVault = Boolean(storedVaultRaw);

        const statusBox = el("p", {
            class: notice ? "form-status" : "form-status hidden",
            text: notice,
            role: "status"
        });

        const card = el("section", { class: "card highlight vault-card" });
        card.appendChild(el("span", { class: "section-eyebrow", text: "Encrypted GitHub Vault" }));
        card.appendChild(el("h1", { text: hasVault ? "Unlock Admin Panel" : "Initialize Admin Vault" }));
        card.appendChild(el("p", {
            text: hasVault
                ? "Enter your master password to decrypt your GitHub token in memory. Nothing can be bypassed via URL."
                : "Set a strong password to AES-256-GCM encrypt your GitHub Fine-Grained PAT locally in this browser. No secrets are stored in the repository."
        }));
        card.appendChild(statusBox);

        if (hasVault) {
            const passInput = el("input", {
                id: "vault-pass",
                type: "password",
                autocomplete: "current-password",
                placeholder: "Enter admin password",
                required: "true"
            });

            const form = el("form", {
                class: "contact-form",
                onsubmit: async (e) => {
                    e.preventDefault();
                    const now = Date.now();
                    if (now < lockedUntil) {
                        const waitSec = Math.ceil((lockedUntil - now) / 1000);
                        statusBox.textContent = `Too many failed attempts. Wait ${waitSec}s before trying again.`;
                        statusBox.classList.remove("hidden");
                        return;
                    }

                    const password = passInput.value;
                    statusBox.textContent = "Decrypting vault & verifying with GitHub...";
                    statusBox.classList.remove("hidden");

                    try {
                        const vault = JSON.parse(storedVaultRaw);
                        const decrypted = await decryptVault(vault, password);
                        const login = await verifyRepoAccess(decrypted.owner, decrypted.repo, decrypted.token);
                        failedAttempts = 0;
                        session.owner = decrypted.owner;
                        session.repo = decrypted.repo;
                        session.branch = decrypted.branch || "main";
                        session.userLogin = login;
                        await loadAllData();
                        resetInactivityTimer();
                        renderDashboard();
                    } catch (err) {
                        failedAttempts += 1;
                        if (failedAttempts >= 3) {
                            const delay = Math.min(30000, 2000 * Math.pow(2, failedAttempts - 3));
                            lockedUntil = Date.now() + delay;
                        }
                        session.token = null;
                        statusBox.textContent = err.name === "OperationError"
                            ? "Incorrect password."
                            : `Access denied: ${err.message}`;
                        statusBox.classList.remove("hidden");
                    }
                }
            }, [
                el("div", { class: "field" }, [
                    el("label", { for: "vault-pass", text: "Master Password" }),
                    passInput
                ]),
                el("div", { class: "hero-actions" }, [
                    el("button", { type: "submit", class: "btn", text: "Unlock Vault" }),
                    el("button", {
                        type: "button",
                        class: "btn-outline",
                        text: "Reset Browser Vault",
                        onclick: () => {
                            if (confirm("Remove the encrypted vault from this browser? You will need your GitHub PAT to set it up again.")) {
                                localStorage.removeItem(VAULT_KEY);
                                renderAuthScreen("Browser vault cleared.");
                            }
                        }
                    })
                ])
            ]);

            card.appendChild(form);
        } else {
            const repoInput = el("input", { id: "setup-repo", type: "text", value: "Sahil2007BD/sahildev", required: "true" });
            const branchInput = el("input", { id: "setup-branch", type: "text", value: "main", required: "true" });
            const patInput = el("input", {
                id: "setup-pat",
                type: "password",
                autocomplete: "off",
                placeholder: "github_pat_...",
                required: "true"
            });
            const passInput = el("input", {
                id: "setup-pass",
                type: "password",
                autocomplete: "new-password",
                placeholder: "At least 10 characters",
                minlength: "10",
                required: "true"
            });

            const form = el("form", {
                class: "contact-form",
                onsubmit: async (e) => {
                    e.preventDefault();
                    const [owner, repo] = repoInput.value.trim().split("/");
                    const branch = branchInput.value.trim() || "main";
                    const token = patInput.value.trim();
                    const password = passInput.value;

                    if (!owner || !repo) {
                        statusBox.textContent = "Repository must be in owner/repo format.";
                        statusBox.classList.remove("hidden");
                        return;
                    }
                    if (password.length < 10) {
                        statusBox.textContent = "Use a password of at least 10 characters.";
                        statusBox.classList.remove("hidden");
                        return;
                    }

                    statusBox.textContent = "Verifying GitHub token permissions...";
                    statusBox.classList.remove("hidden");

                    try {
                        const login = await verifyRepoAccess(owner, repo, token);
                        const encrypted = await encryptVault({ owner, repo, branch, token }, password);
                        localStorage.setItem(VAULT_KEY, JSON.stringify(encrypted));
                        session.owner = owner;
                        session.repo = repo;
                        session.branch = branch;
                        session.userLogin = login;
                        await loadAllData();
                        resetInactivityTimer();
                        renderDashboard();
                    } catch (err) {
                        session.token = null;
                        statusBox.textContent = `Setup failed: ${err.message}`;
                        statusBox.classList.remove("hidden");
                    }
                }
            }, [
                el("div", { class: "field" }, [
                    el("label", { for: "setup-repo", text: "GitHub Repository (owner/repo)" }),
                    repoInput
                ]),
                el("div", { class: "field" }, [
                    el("label", { for: "setup-branch", text: "Branch" }),
                    branchInput
                ]),
                el("div", { class: "field" }, [
                    el("label", { for: "setup-pat", text: "GitHub Fine-Grained PAT (Contents: Read & Write)" }),
                    patInput
                ]),
                el("div", { class: "field" }, [
                    el("label", { for: "setup-pass", text: "Create Admin Password (min 10 chars)" }),
                    passInput
                ]),
                el("div", {}, [
                    el("button", { type: "submit", class: "btn", text: "Verify & Encrypt Vault" })
                ])
            ]);

            card.appendChild(form);
        }

        root.appendChild(card);
    }

    // ---------------- DASHBOARD UI ----------------
    function renderDashboard(toast = "", isError = false) {
        if (!session.token) {
            renderAuthScreen();
            return;
        }
        root.innerHTML = "";

        const topbar = el("div", { class: "admin-topbar" }, [
            el("div", {}, [
                el("span", { class: "section-eyebrow", text: `Authenticated · @${session.userLogin}` }),
                el("h1", { text: "Content & Repo Manager" })
            ]),
            el("div", { class: "hero-actions" }, [
                el("button", {
                    type: "button",
                    class: "btn-sm outline",
                    text: "Refresh From GitHub",
                    onclick: async () => {
                        try {
                            await loadAllData();
                            renderDashboard("Synced latest data from GitHub.");
                        } catch (err) {
                            renderDashboard(`Sync failed: ${err.message}`, true);
                        }
                    }
                }),
                el("button", {
                    type: "button",
                    class: "btn-sm",
                    text: "Lock Panel",
                    onclick: () => lockSession("Admin panel locked.")
                })
            ])
        ]);

        root.appendChild(topbar);

        if (toast) {
            root.appendChild(el("p", {
                class: "form-status",
                text: toast,
                role: "status",
                style: isError ? "margin-bottom: 1.5rem; border-color: var(--accent);" : "margin-bottom: 1.5rem;"
            }));
        }

        const tabs = el("div", { class: "admin-tabs" }, [
            el("button", {
                type: "button",
                class: `tab-btn ${session.activeTab === "projects" ? "active" : ""}`,
                text: `Projects (${session.projects.length})`,
                onclick: () => { session.activeTab = "projects"; renderDashboard(); }
            }),
            el("button", {
                type: "button",
                class: `tab-btn ${session.activeTab === "blogs" ? "active" : ""}`,
                text: `Blogs (${session.blogs.length})`,
                onclick: () => { session.activeTab = "blogs"; renderDashboard(); }
            }),
            el("button", {
                type: "button",
                class: `tab-btn ${session.activeTab === "site" ? "active" : ""}`,
                text: "Site Settings",
                onclick: () => { session.activeTab = "site"; renderDashboard(); }
            })
        ]);
        root.appendChild(tabs);

        if (session.activeTab === "projects") renderProjectsTab();
        else if (session.activeTab === "blogs") renderBlogsTab();
        else renderSiteTab();
    }

    function renderProjectsTab() {
        const grid = el("div", { class: "contact-grid" });

        // List column
        const listCard = el("div", { class: "card" }, [
            el("h2", { text: "Saved Projects (data/projects.json)" })
        ]);

        session.projects.forEach((proj, idx) => {
            const item = el("div", { class: "admin-item" }, [
                el("div", {}, [
                    el("strong", { text: proj.title }),
                    el("p", { class: "meta", text: proj.featured ? "Featured on Home" : "Projects Page" })
                ]),
                el("div", { class: "admin-item-actions" }, [
                    el("button", {
                        type: "button",
                        class: "btn-sm outline",
                        text: "Edit",
                        onclick: () => {
                            session.editingProjectIndex = idx;
                            renderDashboard();
                            const formEl = document.getElementById("admin-editor-form");
                            if (formEl) formEl.scrollIntoView({ behavior: "smooth", block: "nearest" });
                        }
                    }),
                    el("button", {
                        type: "button",
                        class: "btn-sm outline",
                        text: "Delete",
                        onclick: async () => {
                            if (!confirm(`Delete "${proj.title}" and commit to GitHub?`)) return;
                            item.classList.add("is-collapsing");
                            await new Promise((resolve) => setTimeout(resolve, 240));
                            try {
                                session.projects.splice(idx, 1);
                                await saveRepoFile("data/projects.json", session.projects, `chore(admin): remove project ${proj.id}`);
                                session.editingProjectIndex = -1;
                                renderDashboard("Project deleted and committed to GitHub.");
                            } catch (err) {
                                await loadAllData().catch(() => {});
                                renderDashboard(`Delete failed: ${err.message}`, true);
                            }
                        }
                    })
                ])
            ]);
            listCard.appendChild(item);
        });

        // Form column
        const editing = session.editingProjectIndex >= 0 ? session.projects[session.editingProjectIndex] : null;
        const titleIn = el("input", { type: "text", required: "true", maxlength: "90", value: editing ? editing.title : "" });
        const descIn = el("textarea", { rows: "3", required: "true", maxlength: "400" });
        descIn.value = editing ? editing.description : "";
        const roleIn = el("input", { type: "text", maxlength: "160", placeholder: "What you personally built and tested", value: editing ? (editing.role || "") : "" });
        const statusIn = el("input", { type: "text", maxlength: "24", placeholder: "Live demo / Live site / Source code", value: editing ? (editing.status || "") : "Live demo" });
        const hlIn = el("textarea", { rows: "3", maxlength: "800", placeholder: "One evidence bullet per line (max 5)" });
        hlIn.value = editing ? (editing.highlights || []).join("\n") : "";
        const imgIn = el("input", { type: "text", maxlength: "300", placeholder: "Images/project.png or https://...", value: editing ? editing.image : "Images/sahildevwebpage-640.jpg" });
        const ghIn = el("input", { type: "url", maxlength: "300", placeholder: "https://github.com/...", value: editing ? editing.github : "" });
        const demoIn = el("input", { type: "url", maxlength: "300", placeholder: "https://...", value: editing ? editing.demo : "" });
        const tagsIn = el("input", { type: "text", maxlength: "200", placeholder: "JavaScript, HTML5, CSS3", value: editing ? (editing.tags || []).join(", ") : "" });
        const featIn = el("input", { type: "checkbox" });
        featIn.checked = editing ? Boolean(editing.featured) : true;

        const submitBtn = el("button", { type: "submit", class: "btn", text: editing ? "Save & Commit" : "Add & Commit to GitHub" });
        const formCard = el("div", { class: "card highlight", id: "admin-editor-form" }, [
            el("h2", { text: editing ? `Edit: ${editing.title}` : "Add New Project" }),
            el("form", {
                class: "contact-form",
                onsubmit: async (e) => {
                    e.preventDefault();
                    const imgVal = imgIn.value.trim();
                    const ghVal = ghIn.value.trim();
                    const demoVal = demoIn.value.trim();
                    if (!isSafeUrl(imgVal) || !isSafeUrl(ghVal) || !isSafeUrl(demoVal)) {
                        renderDashboard("URLs must use https://, http://, or a relative Images/ path.", true);
                        return;
                    }
                    const item = {
                        id: editing ? editing.id : titleIn.value.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""),
                        title: titleIn.value.trim(),
                        description: descIn.value.trim(),
                        role: roleIn.value.trim(),
                        status: statusIn.value.trim(),
                        highlights: hlIn.value.split("\n").map((line) => line.trim()).filter(Boolean).slice(0, 5),
                        image: imgVal || "Images/sahildevwebpage-640.jpg",
                        github: ghVal,
                        demo: demoVal,
                        tags: tagsIn.value.split(",").map((t) => t.trim()).filter(Boolean),
                        featured: featIn.checked
                    };
                    const duplicate = !editing && session.projects.some((p) => p.id === item.id);
                    const problem = validateProjectItem(item)
                        || (duplicate ? `A project with id "${item.id}" already exists.` : "");
                    if (problem) {
                        renderDashboard(problem, true);
                        return;
                    }
                    submitBtn.disabled = true;
                    submitBtn.textContent = "Committing to GitHub...";
                    try {
                        if (editing) session.projects[session.editingProjectIndex] = item;
                        else session.projects.unshift(item);

                        await saveRepoFile("data/projects.json", session.projects, `chore(admin): ${editing ? "update" : "add"} project ${item.id}`);
                        session.editingProjectIndex = -1;
                        renderDashboard("Project saved and committed to GitHub!");
                    } catch (err) {
                        submitBtn.disabled = false;
                        submitBtn.textContent = editing ? "Save & Commit" : "Add & Commit to GitHub";
                        renderDashboard(`Save failed: ${err.message}`, true);
                    }
                }
            }, [
                el("div", { class: "field" }, [el("label", { text: "Project Title" }), titleIn]),
                el("div", { class: "field" }, [el("label", { text: "Description" }), descIn]),
                el("div", { class: "field" }, [el("label", { text: "Your Exact Role" }), roleIn]),
                el("div", { class: "field" }, [el("label", { text: "Status Badge" }), statusIn]),
                el("div", { class: "field" }, [el("label", { text: "Evidence Highlights (one per line)" }), hlIn]),
                el("div", { class: "field" }, [el("label", { text: "Image Path or URL" }), imgIn]),
                el("div", { class: "field" }, [el("label", { text: "GitHub URL" }), ghIn]),
                el("div", { class: "field" }, [el("label", { text: "Live Demo URL (optional)" }), demoIn]),
                el("div", { class: "field" }, [el("label", { text: "Tech Tags (comma-separated)" }), tagsIn]),
                el("label", { class: "checkbox-row" }, [featIn, el("span", { text: "Feature on Home page" })]),
                el("div", { class: "hero-actions" }, [
                    submitBtn,
                    editing ? el("button", {
                        type: "button",
                        class: "btn-outline",
                        text: "Cancel",
                        onclick: () => { session.editingProjectIndex = -1; renderDashboard(); }
                    }) : null
                ])
            ])
        ]);

        grid.appendChild(listCard);
        grid.appendChild(formCard);
        root.appendChild(grid);
    }

    function renderBlogsTab() {
        const grid = el("div", { class: "contact-grid" });
        const listCard = el("div", { class: "card" }, [
            el("h2", { text: "Saved Blog Posts (data/blogs.json)" })
        ]);

        session.blogs.forEach((post, idx) => {
            listCard.appendChild(el("div", { class: "admin-item" }, [
                el("div", {}, [
                    el("strong", { text: post.title }),
                    el("p", { class: "meta", text: `${post.category} · ${post.readTime}` })
                ]),
                el("div", { class: "admin-item-actions" }, [
                    el("button", {
                        type: "button",
                        class: "btn-sm outline",
                        text: "Edit",
                        onclick: () => {
                            session.editingBlogIndex = idx;
                            renderDashboard();
                            const formEl = document.getElementById("admin-editor-form");
                            if (formEl) formEl.scrollIntoView({ behavior: "smooth", block: "nearest" });
                        }
                    }),
                    el("button", {
                        type: "button",
                        class: "btn-sm outline",
                        text: "Delete",
                        onclick: async () => {
                            if (!confirm(`Delete "${post.title}" and commit to GitHub?`)) return;
                            const row = listCard.querySelectorAll(".admin-item")[idx];
                            if (row) row.classList.add("is-collapsing");
                            await new Promise((resolve) => setTimeout(resolve, 240));
                            try {
                                session.blogs.splice(idx, 1);
                                await saveRepoFile("data/blogs.json", session.blogs, `chore(admin): remove blog ${post.id}`);
                                session.editingBlogIndex = -1;
                                renderDashboard("Blog post deleted and committed to GitHub.");
                            } catch (err) {
                                await loadAllData().catch(() => {});
                                renderDashboard(`Delete failed: ${err.message}`, true);
                            }
                        }
                    })
                ])
            ]));
        });

        const editing = session.editingBlogIndex >= 0 ? session.blogs[session.editingBlogIndex] : null;
        const titleIn = el("input", { type: "text", required: "true", maxlength: "90", value: editing ? editing.title : "" });
        const catIn = el("input", { type: "text", maxlength: "48", placeholder: "04 · Engineering", required: "true", value: editing ? editing.category : "" });
        const timeIn = el("input", { type: "text", maxlength: "24", placeholder: "4 min read", required: "true", value: editing ? editing.readTime : "4 min read" });
        const sumIn = el("textarea", { rows: "2", required: "true", maxlength: "200" });
        sumIn.value = editing ? editing.summary : "";
        const bodyIn = el("textarea", { rows: "4", required: "true", maxlength: "1200" });
        bodyIn.value = editing ? editing.body : "";
        const codeIn = el("textarea", { rows: "3", class: "mono", maxlength: "800", placeholder: "Optional code snippet" });
        codeIn.value = editing ? (editing.codeSnippet || "") : "";
        const quoteIn = el("input", { type: "text", maxlength: "240", placeholder: "Optional hanging quote", value: editing ? (editing.quote || "") : "" });

        const blogSubmitBtn = el("button", { type: "submit", class: "btn", text: editing ? "Save & Commit" : "Publish to GitHub" });
        const formCard = el("div", { class: "card highlight", id: "admin-editor-form" }, [
            el("h2", { text: editing ? `Edit: ${editing.title}` : "Publish New Blog Post" }),
            el("form", {
                class: "contact-form",
                onsubmit: async (e) => {
                    e.preventDefault();
                    const post = {
                        id: editing ? editing.id : titleIn.value.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""),
                        category: catIn.value.trim(),
                        readTime: timeIn.value.trim(),
                        updated: editing && editing.updated ? editing.updated : new Date().toISOString().slice(0, 10),
                        title: titleIn.value.trim(),
                        summary: sumIn.value.trim(),
                        body: bodyIn.value.trim(),
                        codeSnippet: codeIn.value,
                        quote: quoteIn.value.trim()
                    };
                    const duplicatePost = !editing && session.blogs.some((p) => p.id === post.id);
                    const postProblem = validateBlogPost(post)
                        || (duplicatePost ? `A post with id "${post.id}" already exists.` : "");
                    if (postProblem) {
                        renderDashboard(postProblem, true);
                        return;
                    }
                    blogSubmitBtn.disabled = true;
                    blogSubmitBtn.textContent = "Committing to GitHub...";
                    try {
                        if (editing) session.blogs[session.editingBlogIndex] = post;
                        else session.blogs.unshift(post);

                        await saveRepoFile("data/blogs.json", session.blogs, `chore(admin): ${editing ? "update" : "publish"} blog ${post.id}`);
                        session.editingBlogIndex = -1;
                        renderDashboard("Blog post saved and committed to GitHub!");
                    } catch (err) {
                        blogSubmitBtn.disabled = false;
                        blogSubmitBtn.textContent = editing ? "Save & Commit" : "Publish to GitHub";
                        renderDashboard(`Save failed: ${err.message}`, true);
                    }
                }
            }, [
                el("div", { class: "field" }, [el("label", { text: "Post Title" }), titleIn]),
                el("div", { class: "field" }, [el("label", { text: "Category Badge" }), catIn]),
                el("div", { class: "field" }, [el("label", { text: "Read Time" }), timeIn]),
                el("div", { class: "field" }, [el("label", { text: "Short Summary (Home teaser)" }), sumIn]),
                el("div", { class: "field" }, [el("label", { text: "Article Body" }), bodyIn]),
                el("div", { class: "field" }, [el("label", { text: "Code Snippet (optional)" }), codeIn]),
                el("div", { class: "field" }, [el("label", { text: "Highlight Quote (optional)" }), quoteIn]),
                el("div", { class: "hero-actions" }, [
                    blogSubmitBtn,
                    editing ? el("button", {
                        type: "button",
                        class: "btn-outline",
                        text: "Cancel",
                        onclick: () => { session.editingBlogIndex = -1; renderDashboard(); }
                    }) : null
                ])
            ])
        ]);

        grid.appendChild(listCard);
        grid.appendChild(formCard);
        root.appendChild(grid);
    }

    function renderSiteTab() {
        const site = session.site || { hero: {}, stats: {}, quote: {} };
        const statusIn = el("input", { type: "text", required: "true", maxlength: "80", value: site.hero.status || "" });
        const leadIn = el("textarea", { rows: "3", required: "true", maxlength: "320" });
        leadIn.value = site.hero.lead || "";
        const shippedIn = el("input", { type: "text", maxlength: "16", value: site.stats.shipped || "05+" });
        const activeIn = el("input", { type: "text", maxlength: "16", value: site.stats.active || "2026" });
        const replyIn = el("input", { type: "text", maxlength: "16", value: site.stats.reply || "<24h" });
        const quoteTextIn = el("textarea", { rows: "2", maxlength: "320" });
        quoteTextIn.value = site.quote.text || "";
        const quoteAuthorIn = el("input", { type: "text", maxlength: "80", value: site.quote.author || "" });

        const siteSubmitBtn = el("button", { type: "submit", class: "btn", text: "Save Site Settings to GitHub" });
        const card = el("div", { class: "card highlight" }, [
            el("h2", { text: "Site Copy & Stats (data/site.json)" }),
            el("form", {
                class: "contact-form",
                onsubmit: async (e) => {
                    e.preventDefault();
                    siteSubmitBtn.disabled = true;
                    siteSubmitBtn.textContent = "Committing to GitHub...";
                    try {
                        session.site = {
                            repo: site.repo || { owner: session.owner, name: session.repo, branch: session.branch },
                            hero: { status: statusIn.value.trim(), lead: leadIn.value.trim() },
                            stats: { shipped: shippedIn.value.trim(), active: activeIn.value.trim(), reply: replyIn.value.trim() },
                            quote: { text: quoteTextIn.value.trim(), author: quoteAuthorIn.value.trim() }
                        };
                        const siteProblem = validateSiteSettings(session.site);
                        if (siteProblem) {
                            siteSubmitBtn.disabled = false;
                            siteSubmitBtn.textContent = "Save Site Settings to GitHub";
                            renderDashboard(siteProblem, true);
                            return;
                        }
                        await saveRepoFile("data/site.json", session.site, "chore(admin): update site settings");
                        renderDashboard("Site settings saved and committed to GitHub!");
                    } catch (err) {
                        siteSubmitBtn.disabled = false;
                        siteSubmitBtn.textContent = "Save Site Settings to GitHub";
                        renderDashboard(`Save failed: ${err.message}`, true);
                    }
                }
            }, [
                el("div", { class: "field" }, [el("label", { text: "Availability Status Pill" }), statusIn]),
                el("div", { class: "field" }, [el("label", { text: "Hero Lead Copy" }), leadIn]),
                el("div", { class: "grid-3" }, [
                    el("div", { class: "field" }, [el("label", { text: "Stat: Shipped" }), shippedIn]),
                    el("div", { class: "field" }, [el("label", { text: "Stat: Active Year" }), activeIn]),
                    el("div", { class: "field" }, [el("label", { text: "Stat: Reply Time" }), replyIn])
                ]),
                el("div", { class: "field" }, [el("label", { text: "Home Quote" }), quoteTextIn]),
                el("div", { class: "field" }, [el("label", { text: "Quote Author" }), quoteAuthorIn]),
                el("div", {}, [siteSubmitBtn])
            ])
        ]);

        root.appendChild(card);
    }

    renderAuthScreen();
})();
