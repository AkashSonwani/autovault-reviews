(function () {
  "use strict";

  const config = window.AUTOVAULT_CONFIG || {};
  const reviewBank = window.AUTOVAULT_REVIEWS || {};
  const reviewParts = window.AUTOVAULT_REVIEW_PARTS || {};

  const STORAGE_KEY = "rcs_review_history_v1";
  const MAX_USED_TEXTS = 5000;

  const RATING_LABELS = {
    1: "1 star · Needs serious improvement",
    2: "2 stars · Below expectations",
    3: "3 stars · Average experience",
    4: "4 stars · Very good experience",
    5: "5 stars · Awesome experience!",
  };

  const LANGUAGE_LABELS = {
    english: "English",
    hinglish: "Hinglish",
  };

  const shopName = (config.shopName || "Royal Car Shringar").trim();
  const googleReviewUrl = (config.googleReviewUrl || "").trim();
  const redirectDelayMs =
    typeof config.redirectDelayMs === "number" ? config.redirectDelayMs : 900;

  // Apply optional custom accent color from config.js
  if (config.accentColor) {
    document.documentElement.style.setProperty("--accent", config.accentColor);
    document.documentElement.style.setProperty("--accent-hover", config.accentColor);
  }

  // DOM references
  const brandBadge = document.getElementById("brandBadge");
  const brandTitle = document.getElementById("brandTitle");
  const brandSubtitle = document.getElementById("brandSubtitle");
  const setupNotice = document.getElementById("setupNotice");
  const starButtons = Array.from(document.querySelectorAll(".star-btn"));
  const ratingStatus = document.getElementById("ratingStatus");
  const langPills = Array.from(document.querySelectorAll(".lang-pill"));
  const langBadge = document.getElementById("langBadge");
  const reviewText = document.getElementById("reviewText");
  const editHint = document.getElementById("editHint");
  const shuffleBtn = document.getElementById("shuffleBtn");
  const copyBtn = document.getElementById("copyBtn");
  const copyBtnLabel = document.getElementById("copyBtnLabel");
  const submitBtn = document.getElementById("submitBtn");
  const submitBtnLabel = document.getElementById("submitBtnLabel");
  const feedbackPanel = document.getElementById("feedbackPanel");
  const footerMeta = document.getElementById("footerMeta");

  // App state
  let selectedRating = null;
  let languageMode = normalizeLanguageMode(
    getQueryParam("lang") || config.defaultLanguage || "random"
  );
  let lastLangUsed = null;
  let copyResetTimer = null;
  let redirectTimer = null;
  let history = loadHistory();

  function createEmptyHistory() {
    return {
      usedHandcrafted: {},
      usedTexts: [],
    };
  }

  function loadHistory() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return createEmptyHistory();
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object") return createEmptyHistory();
      return {
        usedHandcrafted:
          parsed.usedHandcrafted && typeof parsed.usedHandcrafted === "object"
            ? parsed.usedHandcrafted
            : {},
        usedTexts: Array.isArray(parsed.usedTexts) ? parsed.usedTexts : [],
      };
    } catch (_err) {
      return createEmptyHistory();
    }
  }

  function saveHistory() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(history));
    } catch (_err) {
      // Ignore storage quota / private browsing errors; in-memory history still prevents repeats
    }
  }

  function normalizeTextKey(text) {
    return String(text || "")
      .toLowerCase()
      .replace(/\s+/g, " ")
      .trim();
  }

  function recordUsedText(text) {
    const key = normalizeTextKey(text);
    if (!key) return;
    if (!history.usedTexts.includes(key)) {
      history.usedTexts.push(key);
      if (history.usedTexts.length > MAX_USED_TEXTS) {
        history.usedTexts = history.usedTexts.slice(
          history.usedTexts.length - MAX_USED_TEXTS
        );
      }
    }
    saveHistory();
  }

  function hasUsedText(text) {
    return history.usedTexts.includes(normalizeTextKey(text));
  }

  function applyShopPlaceholder(text) {
    return String(text || "").replace(/\{shop\}/g, shopName);
  }

  function randomItem(list) {
    return list[Math.floor(Math.random() * list.length)];
  }

  function getQueryParam(name) {
    try {
      return new URLSearchParams(window.location.search).get(name) || "";
    } catch (_err) {
      return "";
    }
  }

  function normalizeLanguageMode(value) {
    const v = String(value || "").toLowerCase();
    if (v === "en" || v === "english") return "english";
    if (v === "hi" || v === "hinglish") return "hinglish";
    return "random";
  }

  function computeInitials(name) {
    const parts = name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2);
    if (!parts.length) return "★";
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }

  function isValidHttpUrl(url) {
    try {
      const parsed = new URL(url);
      return parsed.protocol === "https:" || parsed.protocol === "http:";
    } catch (_err) {
      return false;
    }
  }

  function initBranding() {
    document.title = shopName + " · Quick Review";
    brandBadge.textContent = computeInitials(shopName);
    brandTitle.textContent = shopName;
    if (config.tagline) {
      brandSubtitle.textContent = config.tagline;
    }
    if (config.showEditHint === false) {
      editHint.classList.add("hidden");
    }
    if (!isValidHttpUrl(googleReviewUrl)) {
      setupNotice.classList.remove("hidden");
      submitBtnLabel.textContent = "Copy Review (Setup Pending)";
    }
    footerMeta.innerHTML =
      "Honest reviews help " +
      escapeHtml(shopName) +
      ' improve · <a href="qr.html">Owner QR Setup</a>';
  }

  function escapeHtml(text) {
    const el = document.createElement("span");
    el.textContent = text;
    return el.innerHTML;
  }

  function pickLanguage() {
    if (languageMode === "english" || languageMode === "hinglish") {
      return languageMode;
    }
    const options = ["english", "hinglish"];
    if (lastLangUsed && Math.random() < 0.65) {
      return lastLangUsed === "english" ? "hinglish" : "english";
    }
    return randomItem(options);
  }

  function pickUnusedHandcrafted(rating, lang) {
    const ratingGroup = reviewBank[rating];
    const pool =
      ratingGroup && Array.isArray(ratingGroup[lang]) ? ratingGroup[lang] : [];
    if (!pool.length) return null;

    const bucketKey = rating + ":" + lang;
    const usedSet = new Set(
      Array.isArray(history.usedHandcrafted[bucketKey])
        ? history.usedHandcrafted[bucketKey]
        : []
    );

    const available = [];
    for (let i = 0; i < pool.length; i += 1) {
      if (usedSet.has(i)) continue;
      const candidate = applyShopPlaceholder(pool[i]);
      if (!hasUsedText(candidate)) {
        available.push({ index: i, text: candidate });
      }
    }

    if (!available.length) return null;

    const picked = randomItem(available);
    usedSet.add(picked.index);
    history.usedHandcrafted[bucketKey] = Array.from(usedSet);
    recordUsedText(picked.text);
    return picked.text;
  }

  function composeUniqueFromParts(rating, lang) {
    const ratingParts = reviewParts[rating];
    const parts = ratingParts && ratingParts[lang];
    if (!parts) return null;

    const openers = Array.isArray(parts.openers) ? parts.openers : [];
    const details = Array.isArray(parts.details) ? parts.details : [];
    const closers = Array.isArray(parts.closers) ? parts.closers : [];
    if (!openers.length || !details.length || !closers.length) return null;

    // 1. Try random 3-part combinations first (hundreds per bucket)
    for (let attempt = 0; attempt < 80; attempt += 1) {
      const candidate = applyShopPlaceholder(
        randomItem(openers) + " " + randomItem(details) + " " + randomItem(closers)
      );
      if (!hasUsedText(candidate)) {
        recordUsedText(candidate);
        return candidate;
      }
    }

    // 2. Deterministic scan over all 3-part combinations so none is missed
    for (let i = 0; i < openers.length; i += 1) {
      for (let j = 0; j < details.length; j += 1) {
        for (let k = 0; k < closers.length; k += 1) {
          const candidate = applyShopPlaceholder(
            openers[i] + " " + details[j] + " " + closers[k]
          );
          if (!hasUsedText(candidate)) {
            recordUsedText(candidate);
            return candidate;
          }
        }
      }
    }

    // 3. Fallback: 2-part combinations (opener + detail, or detail + closer)
    for (let i = 0; i < openers.length; i += 1) {
      for (let j = 0; j < details.length; j += 1) {
        const candidate = applyShopPlaceholder(openers[i] + " " + details[j]);
        if (!hasUsedText(candidate)) {
          recordUsedText(candidate);
          return candidate;
        }
      }
    }
    for (let j = 0; j < details.length; j += 1) {
      for (let k = 0; k < closers.length; k += 1) {
        const candidate = applyShopPlaceholder(details[j] + " " + closers[k]);
        if (!hasUsedText(candidate)) {
          recordUsedText(candidate);
          return candidate;
        }
      }
    }

    return null;
  }

  function pickSuggestion(rating) {
    let primaryLang = pickLanguage();
    const fallbackLang = primaryLang === "english" ? "hinglish" : "english";
    const langsToTry =
      languageMode === "random" ? [primaryLang, fallbackLang] : [primaryLang];

    // Step 1: Never-used handcrafted review
    for (let i = 0; i < langsToTry.length; i += 1) {
      const lang = langsToTry[i];
      const text = pickUnusedHandcrafted(rating, lang);
      if (text) {
        lastLangUsed = lang;
        return { text, language: lang };
      }
    }

    // Step 2: Never-used dynamically composed review from modular parts
    for (let i = 0; i < langsToTry.length; i += 1) {
      const lang = langsToTry[i];
      const text = composeUniqueFromParts(rating, lang);
      if (text) {
        lastLangUsed = lang;
        return { text, language: lang };
      }
    }

    return null;
  }

  function animateTextareaUpdate() {
    reviewText.classList.remove("is-updated");
    void reviewText.offsetWidth;
    reviewText.classList.add("is-updated");
  }

  function updateLanguageBadge(language) {
    if (!language) {
      langBadge.classList.add("hidden");
      return;
    }
    langBadge.textContent = LANGUAGE_LABELS[language] || language;
    langBadge.classList.toggle("is-hinglish", language === "hinglish");
    langBadge.classList.remove("hidden");
  }

  function updateControlsEnabled() {
    const hasText = reviewText.value.trim().length > 0;
    shuffleBtn.disabled = !selectedRating;
    copyBtn.disabled = !hasText;
    submitBtn.disabled = !hasText;
  }

  function clearFeedback() {
    if (redirectTimer) {
      clearTimeout(redirectTimer);
      redirectTimer = null;
    }
    feedbackPanel.classList.add("hidden");
    feedbackPanel.classList.remove("is-warn");
    feedbackPanel.innerHTML = "";
  }

  function fillSuggestionForRating(rating) {
    const suggestion = pickSuggestion(rating);
    if (!suggestion) {
      feedbackPanel.classList.remove("hidden");
      feedbackPanel.classList.add("is-warn");
      feedbackPanel.innerHTML =
        "<strong>All unique drafts used on this device!</strong>" +
        "Please write a few words in your own voice above.";
      reviewText.value = "";
      updateLanguageBadge(null);
      updateControlsEnabled();
      return;
    }
    reviewText.value = suggestion.text;
    updateLanguageBadge(suggestion.language);
    animateTextareaUpdate();
    updateControlsEnabled();
  }

  function setRating(rating) {
    selectedRating = rating;
    clearFeedback();

    starButtons.forEach((btn) => {
      const value = Number(btn.dataset.rating);
      const isFilled = value <= rating;
      btn.classList.toggle("is-active", isFilled);
      btn.setAttribute("aria-pressed", String(value === rating));
    });

    ratingStatus.textContent = RATING_LABELS[rating] || "";
    fillSuggestionForRating(rating);
  }

  function setLanguageMode(mode) {
    languageMode = normalizeLanguageMode(mode);
    langPills.forEach((pill) => {
      const isActive = pill.dataset.lang === languageMode;
      pill.classList.toggle("is-active", isActive);
      pill.setAttribute("aria-pressed", String(isActive));
    });
    if (selectedRating) {
      clearFeedback();
      fillSuggestionForRating(selectedRating);
    }
  }

  function legacyCopy(text) {
    const helper = document.createElement("textarea");
    helper.value = text;
    helper.setAttribute("readonly", "");
    helper.style.position = "fixed";
    helper.style.top = "-9999px";
    helper.style.left = "-9999px";
    document.body.appendChild(helper);
    helper.focus();
    helper.select();
    helper.setSelectionRange(0, helper.value.length);
    let ok = false;
    try {
      ok = document.execCommand("copy");
    } catch (_err) {
      ok = false;
    }
    document.body.removeChild(helper);
    return ok;
  }

  async function copyToClipboard(text) {
    if (navigator.clipboard && window.isSecureContext) {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch (_err) {
        return legacyCopy(text);
      }
    }
    return legacyCopy(text);
  }

  function showCopiedButtonState() {
    if (copyResetTimer) clearTimeout(copyResetTimer);
    copyBtnLabel.textContent = "Copied!";
    copyResetTimer = setTimeout(() => {
      copyBtnLabel.textContent = "Copy Text";
    }, 1800);
  }

  async function handleCopyOnly() {
    const text = reviewText.value.trim();
    if (!text) return;
    const copied = await copyToClipboard(text);
    if (copied) {
      showCopiedButtonState();
      feedbackPanel.classList.remove("hidden", "is-warn");
      feedbackPanel.innerHTML =
        "<strong>Review copied to clipboard!</strong>" +
        "Paste it into the review box on Google Maps when you're ready.";
    } else {
      feedbackPanel.classList.remove("hidden");
      feedbackPanel.classList.add("is-warn");
      feedbackPanel.innerHTML =
        "<strong>Couldn't copy automatically.</strong>" +
        "Please select the text above and copy it manually.";
    }
  }

  async function handleCopyAndOpenGoogle() {
    const text = reviewText.value.trim();
    if (!text) return;

    const copied = await copyToClipboard(text);
    if (copied) showCopiedButtonState();

    if (!isValidHttpUrl(googleReviewUrl)) {
      feedbackPanel.classList.remove("hidden");
      feedbackPanel.classList.add("is-warn");
      feedbackPanel.innerHTML =
        (copied
          ? "<strong>Review copied! (Demo mode)</strong>"
          : "<strong>Demo mode — add your Google Review link</strong>") +
        "Open <code>config.js</code> and paste your Google Maps review URL into <code>googleReviewUrl</code> so this button opens your shop's Google review page.";
      return;
    }

    const safeHref = escapeHtml(googleReviewUrl);
    feedbackPanel.classList.remove("hidden");
    feedbackPanel.classList.toggle("is-warn", !copied);

    const starReminder = selectedRating
      ? "select " + selectedRating + (selectedRating === 1 ? " star" : " stars") + " & "
      : "";

    if (copied) {
      feedbackPanel.innerHTML =
        "<strong>Copied! Opening Google Reviews…</strong>" +
        "On Google, " +
        starReminder +
        "tap <b>Paste</b> in the review box." +
        '<div><a class="feedback-link" href="' +
        safeHref +
        '" rel="noopener noreferrer">Open Google Reviews now →</a></div>';
    } else {
      feedbackPanel.innerHTML =
        "<strong>Tap & hold the box above to copy manually.</strong>" +
        "Then open Google Reviews, " +
        starReminder +
        "paste your review." +
        '<div><a class="feedback-link" href="' +
        safeHref +
        '" rel="noopener noreferrer">Open Google Reviews →</a></div>';
      return;
    }

    if (redirectTimer) clearTimeout(redirectTimer);
    if (redirectDelayMs > 0) {
      redirectTimer = setTimeout(() => {
        window.location.href = googleReviewUrl;
      }, redirectDelayMs);
    }
  }

  // Event bindings
  starButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const rating = Number(btn.dataset.rating);
      if (rating >= 1 && rating <= 5) {
        setRating(rating);
      }
    });
  });

  langPills.forEach((pill) => {
    pill.addEventListener("click", () => {
      setLanguageMode(pill.dataset.lang);
    });
  });

  shuffleBtn.addEventListener("click", () => {
    if (!selectedRating) return;
    clearFeedback();
    fillSuggestionForRating(selectedRating);
  });

  copyBtn.addEventListener("click", handleCopyOnly);
  submitBtn.addEventListener("click", handleCopyAndOpenGoogle);

  reviewText.addEventListener("input", () => {
    updateControlsEnabled();
  });

  // Initialize UI
  initBranding();
  setLanguageMode(languageMode);
  updateControlsEnabled();
})();
