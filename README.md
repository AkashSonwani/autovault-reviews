# AutoVault Reviews — QR Review Helper

A lightweight, zero-dependency, mobile-first web page that sits between your shop's QR code and Google Maps.

## Why this approach?

Google Maps does **not** allow pre-filling the review text box via URL parameters or injecting code when a customer clicks 1–5 stars directly on Google's page.

Instead, this flow works reliably on every phone:
1. Customer scans your shop's QR code → opens this page.
2. Customer taps **1–5 stars** → a random matching draft (**English** or **Hinglish**) fills the text box immediately.
3. Customer can **shuffle** suggestions, pick **Random Mix / English / Hinglish**, or **edit** the text freely.
4. Customer taps **Copy & Open Google Reviews** → text is copied to clipboard and your Google Maps review box opens so they just select their stars and tap **Paste**.

> **Important:** All ratings (1 to 5 stars) show the exact same Google Reviews link to comply with Google's policy against review gating. Customers are also encouraged to edit the draft so their review reflects their real experience.

## Quick Setup (3 steps)

### 1. Add your Google Maps review link in `config.js`
Open `config.js` and fill in:
- `shopName`: Your exact shop name
- `googleReviewUrl`: Either:
  - Google Business Profile → **Ask for reviews** link (`https://g.page/r/.../review`), **or**
  - Place ID link (`https://search.google.com/local/writereview?placeid=YOUR_PLACE_ID`)

### 2. Customize review drafts (optional)
Open `reviews.js` to add or edit English and Hinglish drafts for ratings `1` through `5`.
Use `{shop}` anywhere you want `shopName` inserted automatically.

### 3. Host it for free & print the new QR code
Upload this entire folder to any static host (all free):
- **Netlify Drop**: drag-and-drop this folder at https://app.netlify.com/drop
- **Cloudflare Pages** / **Vercel** / **GitHub Pages**

Once you have your live `https://...` URL, open `qr.html`, paste the live URL, and print the standee card for your counter.

## URL Options
- `?lang=english` — default to English
- `?lang=hinglish` — default to Hinglish
- `?lang=random` — default to Random Mix (English + Hinglish)
