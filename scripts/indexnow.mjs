// Tells Bing, Yandex, Seznam and Naver (IndexNow) that the site's pages changed. Run after a deploy:
//   node scripts/indexnow.mjs              every URL in the live sitemap
//   node scripts/indexnow.mjs /en/ /ms/    only these paths
// The key file (<key>.txt at the site root) is written by scripts/build_site.mjs from pages/site.mjs.
// Google does not use IndexNow: submit the sitemap in Search Console instead.
import { SITE } from "../pages/site.mjs";

const origin = SITE.origin.replace(/\/$/, ""), key = SITE.indexNowKey;
let urls = process.argv.slice(2).map((p) => origin + p);
if (!urls.length) {
  const xml = await (await fetch(`${origin}/sitemap.xml`)).text();
  urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
}
const res = await fetch("https://api.indexnow.org/indexnow", {
  method: "POST",
  headers: { "Content-Type": "application/json; charset=utf-8" },
  body: JSON.stringify({ host: new URL(origin).host, key, keyLocation: `${origin}/${key}.txt`, urlList: urls.slice(0, 10000) }),
});
console.log(`IndexNow: ${urls.length} URLs, HTTP ${res.status}`, res.status >= 300 ? await res.text() : "");
