(() => {
    if (window.__waitButtonInit) return;
    window.__waitButtonInit = true;

    const pendingTimers = new WeakMap();

    const clearPending = (el) => {
        const timerId = pendingTimers.get(el);
        if (timerId !== undefined) {
            clearTimeout(timerId);
            pendingTimers.delete(el);
        }
    };

    window.waitButton = {
        lock(el, showSpinner = true) {
            if (!el || el.dataset.busy === "1") return false;
            clearPending(el);

            el.dataset.busy = "1";
            el.classList.remove("is-busy", "is-locked");
            el.classList.add(showSpinner ? "is-busy" : "is-locked");
            el.setAttribute("aria-busy", showSpinner ? "true" : "false");

            // Rimanda disabled al tick successivo per non annullare il click/submit in corso
            const timerId = setTimeout(() => {
                pendingTimers.delete(el);
                if (el.dataset.busy === "1") {
                    el.disabled = true;
                }
            }, 0);

            pendingTimers.set(el, timerId);
            return true;
        },

        lockForm(form, activeBtn) {
            if (!form || form.dataset.busy === "1") return false;
            form.dataset.busy = "1";

            form.querySelectorAll("[data-wait-btn]").forEach((btn) => {
                if (btn.disabled && btn.dataset.busy !== "1") return;
                this.lock(btn, btn === activeBtn);
            });

            return true;
        },

        unlock(el) {
            if (!el) return;
            clearPending(el);

            delete el.dataset.busy;
            el.classList.remove("is-busy", "is-locked");
            el.removeAttribute("aria-busy");
            el.disabled = false;
        },

        unlockForm(form) {
            if (!form) return;
            delete form.dataset.busy;

            form.querySelectorAll("[data-wait-btn][data-busy='1']").forEach((btn) => {
                this.unlock(btn);
            });
        },

        unlockOwner(el) {
            if (!el) return;
            const form = el.closest("form");
            if (form && form.dataset.busy === "1") {
                this.unlockForm(form);
            } else {
                this.unlock(el);
            }
        }
    };

    // Capture phase: gira prima dei listener delegati di Blazor
    document.addEventListener("click", (e) => {
        if (!(e.target instanceof Element)) return;
        const btn = e.target.closest("[data-wait-btn]");
        if (!btn) return;

        const form = btn.closest("form");
        if (btn.dataset.busy === "1" || form?.dataset.busy === "1") {
            e.preventDefault();
            e.stopImmediatePropagation();
            return;
        }

        // I submit veri passano dall'evento "submit"
        if (btn.type === "submit") return;

        const confirmMsg = btn.dataset.confirm;
        if (confirmMsg && !window.confirm(confirmMsg)) {
            e.preventDefault();
            e.stopImmediatePropagation();
            return;
        }

        if (form) {
            window.waitButton.lockForm(form, btn);
        } else {
            window.waitButton.lock(btn, true);
        }
    }, true);

    document.addEventListener("submit", (e) => {
        const form = e.target;
        if (!(form instanceof HTMLFormElement)) return;

        // Se un WaitButton ha già bloccato il form, blocca anche eventuali invii con tasto Invio
        if (form.dataset.busy === "1") {
            e.preventDefault();
            e.stopImmediatePropagation();
            return;
        }

        const activeBtn =
            (e.submitter instanceof HTMLElement &&
                e.submitter.matches("button[type='submit'][data-wait-btn], input[type='submit'][data-wait-btn]")
                ? e.submitter
                : null) ||
            form.querySelector("button[type='submit'][data-wait-btn], input[type='submit'][data-wait-btn]");

        // Blocca su submit solo i form che hanno esplicitamente data-wait-form o un WaitButton submit
        if (!activeBtn && !form.matches("form[data-wait-form]")) return;

        const confirmMsg = activeBtn?.dataset.confirm;
        if (confirmMsg && !window.confirm(confirmMsg)) {
            e.preventDefault();
            e.stopImmediatePropagation();
            return;
        }

        window.waitButton.lockForm(form, activeBtn);
    }, true);

    // Sblocca eventuali form congelati tornando indietro via bfcache (Safari/iOS, PWA)
    window.addEventListener("pageshow", (e) => {
        if (!e.persisted) return;

        document.querySelectorAll("form[data-busy='1']").forEach((form) => {
            window.waitButton.unlockForm(form);
        });
        document.querySelectorAll("[data-wait-btn][data-busy='1']").forEach((btn) => {
            window.waitButton.unlock(btn);
        });
    });
})();