// Renders assets/og/<election>.jpg, the link-preview card of each election, from scripts/og/card.html.
// Needs Playwright; serves the repository itself, so run it from a checkout:  node scripts/og/make.cjs
const { chromium } = require("playwright");
const http = require("http"), fs = require("fs"), path = require("path");
const root = path.resolve(__dirname, "../..");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json" };
const server = http.createServer((q, r) => {
  const p = path.join(root, decodeURIComponent(q.url.split("?")[0]));
  if (!p.startsWith(root) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { "Content-Type": TYPES[path.extname(p)] || "application/octet-stream" }); fs.createReadStream(p).pipe(r);
}).listen(0, async () => {
  const port = server.address().port;
  const ids = JSON.parse(fs.readFileSync(path.join(root, "data/index.json"), "utf8")).scenarios.map((s) => s.id);
  const b = await chromium.launch();
  const page = await b.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  fs.mkdirSync(path.join(root, "assets/og"), { recursive: true });
  for (const id of ids) {
    await page.goto(`http://localhost:${port}/scripts/og/card.html?e=${id}`);
    await page.waitForFunction(() => document.title === "ready");
    await page.screenshot({ path: path.join(root, `assets/og/${id}.jpg`), type: "jpeg", quality: 82 });
    process.stdout.write(`${id} `);
  }
  await b.close(); server.close(); console.log("done");
});
