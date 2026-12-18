// Runs only for requests that match no static file (wrangler.jsonc: assets.run_worker_first is off), so the
// game's own files never invoke it. It serves the page for "/" and logs what is missing, so that old
// links and missing files can be found in Workers Logs.
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if ((request.method === "GET" || request.method === "HEAD") && url.pathname === "/") {
      return env.ASSETS.fetch(new Request(new URL("/index.html", url), request));
    }
    const status = request.method === "GET" || request.method === "HEAD" ? 404 : 405;
    console.log(JSON.stringify({ miss: status, method: request.method, path: url.pathname, query: url.search.slice(0, 120),
      ua: (request.headers.get("User-Agent") || "").slice(0, 160), ref: request.headers.get("Referer") || "", country: request.cf?.country || "" }));
    return status === 405
      ? new Response("Method not allowed", { status, headers: { Allow: "GET, HEAD" } })
      : new Response("Not found", { status, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  },
};
