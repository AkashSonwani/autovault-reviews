/**
 * AutoVault Reviews — Shop Configuration
 * --------------------------------------
 * Edit the values below to connect this page to your Google Business Profile.
 */
window.AUTOVAULT_CONFIG = {
  // Displayed at the top of the review page and inside review templates that use {shop}.
  shopName: "Royal Car Shringar",

  // Short subtitle shown below your shop name.
  tagline: "Tap a rating below to get a quick draft you can customize & post on Google.",

  // REQUIRED FOR LIVE USE: Paste your exact Google Maps review URL here.
  // Accepted formats:
  //   1. From Google Business Profile -> "Ask for reviews":
  //      "https://g.page/r/YOUR_CODE/review"
  //   2. From Google Place ID Finder:
  //      "https://search.google.com/local/writereview?placeid=YOUR_PLACE_ID"
  googleReviewUrl:
    "https://search.google.com/local/writereview?placeid=ChIJTbkNu7JFKToRRpTGp_cNcXs&source=g.page.m._&laa=merchant-review-solicitation",

  // Default suggestion language: "random" | "english" | "hinglish"
  defaultLanguage: "random",

  // Automatically redirect to Google Reviews after copying (ms).
  // Set to 0 to let the customer tap the manual "Open Google Reviews" link instead.
  redirectDelayMs: 900,

  // Optional custom accent color (leave empty string to use the default theme).
  accentColor: "",

  // Show a short reminder encouraging customers to edit the draft in their own words.
  showEditHint: true,
};
