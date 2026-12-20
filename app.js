(function () {
  "use strict";

  const config = window.AUTOVAULT_CONFIG || {};
  const reviewBank = window.AUTOVAULT_REVIEWS || {};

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

  const shopName = (config.shopName || "Our Shop").trim();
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
  let lastPickedByBucket = Object.create(null);
  let lastLangUsed = null;
  let copyResetTimer = null;
  let redirectTimer = null;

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
      'Honest reviews help ' +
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
    // Random English or Hinglish, slightly favoring variety over repeats
    const options = ["english", "hinglish"];
    if (lastLangUsed && Math.random() < 0.65) {
      return lastLangUsed === "english" ? "hinglish" : "english";
    }
    return options[Math.floor(Math.random() * options.length)];
  }

  function pickSuggestion(rating) {
    const ratingGroup = reviewBank[rating];
    if (!ratingGroup) return null;

    let chosenLang = pickLanguage();
    let pool = Array.isArray(ratingGroup[chosenLang]) ? ratingGroup[chosenLang] : [];

    // Fallback to the other language if the chosen bucket happens to be empty
    if (!pool.length) {
      chosenLang = chosenLang === "english" ? "hinglish" : "english";
      pool = Array.isArray(ratingGroup[chosenLang]) ? ratingGroup[chosenLang] : [];
    }
    if (!pool.length) return null;

    const bucketKey = rating + ":" + chosenLang;
    const prevIndex = lastPickedByBucket[bucketKey];
    let nextIndex = Math.floor(Math.random() * pool.length);

    if (pool.length > 1 && nextIndex === prevIndex) {
      nextIndex = (nextIndex + 1 + Math.floor(Math.random() * (pool.length - 1))) % pool.length;
    }

    lastPickedByBucket[bucketKey] = nextIndex;
    lastLangUsed = chosenLang;

    const text = pool[nextIndex].replace(/\{shop\}/g, shopName);
    return { text, language: chosenLang };
  }

  function animateTextareaUpdate() {
    reviewText.classList.remove("is-updated");
    // Force reflow so rapid star clicks replay the highlight smoothly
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
    if (!suggestion) return;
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
