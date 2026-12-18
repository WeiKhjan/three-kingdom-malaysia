// Settings for the published pages (scripts/build_pages.mjs). Fill in the owner, contact and verification
// codes; anything left empty is simply left out of the pages.
export default {
  origin: "https://tiganegara.aitomate.it.com",
  owner: "",                 // the person or organisation shown on the About page and in the structured data
  email: "",                 // a public contact address for corrections (shown on the About page)
  sameAs: [],                // official profiles of the game, e.g. its itch.io page or social accounts
  verify: { google: "", bing: "" },   // Search Console / Bing Webmaster Tools HTML-tag codes, if not verified by DNS
  cfBeacon: "",              // Cloudflare Web Analytics site token: adds the cookieless beacon to every page
  analytics: false,          // true once page or game analytics are on: the Privacy page then says so
  indexNowKey: "84ca0bc118345ff5cd7c26906605198b",   // public by design: served as /<key>.txt so search engines accept IndexNow pings
};
