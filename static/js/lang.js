(function () {
    const STORAGE_KEY = "biosync_lang";

    function getLang() {
        return localStorage.getItem(STORAGE_KEY) || "en";
    }

    function setLang(lang) {
        localStorage.setItem(STORAGE_KEY, lang);
    }

    function applyPageTranslations(map) {
        const lang = getLang();
        if (lang !== "hi") {
            return;
        }

        Object.entries(map).forEach(([key, translations]) => {
            const value = translations[lang];
            if (!value) {
                return;
            }

            document.querySelectorAll(`[data-i18n="${key}"]`).forEach((node) => {
                node.textContent = value;
            });
        });
    }

    function applySelectorTranslations(map) {
        const lang = getLang();
        if (lang !== "hi") {
            return;
        }

        Object.entries(map).forEach(([selector, value]) => {
            const nodes = document.querySelectorAll(selector);
            nodes.forEach((node) => {
                if (value && typeof value === "object" && !Array.isArray(value)) {
                    if (Object.prototype.hasOwnProperty.call(value, "text")) {
                        node.textContent = value.text;
                    }
                    if (Object.prototype.hasOwnProperty.call(value, "html")) {
                        node.innerHTML = value.html;
                    }
                    if (Object.prototype.hasOwnProperty.call(value, "placeholder")) {
                        node.setAttribute("placeholder", value.placeholder);
                    }
                } else {
                    node.textContent = value;
                }
            });
        });
    }

    window.BioSyncLang = {
        getLang,
        setLang,
        applyPageTranslations,
        applySelectorTranslations
    };
})();
