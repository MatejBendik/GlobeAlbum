import { chromium } from "@playwright/test";
const ports = process.argv.length > 2 ? process.argv.slice(2) : ["3211"];
const browser = await chromium.launch({
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const groups = new Map(ports.map((port) => [port, []]));
  for (let i = 0; i < 8; i++) {
    for (const port of i % 2 ? ports : [...ports].reverse()) {
      const base = `http://127.0.0.1:${Number(port)}`;
      const page = await browser.newPage({
        viewport: { width: 1440, height: 900 },
        reducedMotion: "reduce",
      });
      await page.goto(base, { waitUntil: "domcontentloaded" });
      const result = await page.evaluate(async () => {
        const start = performance.now();
        let globe;
        while (performance.now() - start < 20000) {
          const img = document.querySelector(
            '.hero-stage [data-facing="true"] img[src]',
          );
          if (img && document.querySelector(".hero-stage canvas")) {
            globe ??= performance.now();
            if (img.naturalWidth) {
              await img.decode();
              const photo = performance.now();
              const resource = performance.getEntriesByName(img.src).at(-1);
              return {
                globe,
                photo,
                imageRequest: resource.duration,
                ttfb: performance.getEntriesByType("navigation")[0]
                  .responseStart,
                fcp: performance.getEntriesByName("first-contentful-paint")[0]
                  ?.startTime,
                jsBytes: performance
                  .getEntriesByType("resource")
                  .filter(
                    (r) =>
                      new URL(r.name).pathname.endsWith(".js") &&
                      r.name.startsWith(location.origin),
                  )
                  .reduce((n, r) => n + r.encodedBodySize, 0),
              };
            }
          }
          await new Promise(requestAnimationFrame);
        }
        throw Error("No facing postcard");
      });
      console.log(port, result);
      if (i) groups.get(port).push(result);
      await page.close();
    }
  }
  for (const [port, samples] of groups)
    console.log(
      "Median",
      port,
      Object.fromEntries(
        Object.keys(samples[0]).map((k) => [
          k,
          samples.map((s) => s[k]).sort((a, b) => a - b)[3],
        ]),
      ),
    );
} finally {
  await browser.close();
}
