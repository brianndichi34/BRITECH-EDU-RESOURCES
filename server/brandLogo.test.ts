import { readFileSync, existsSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (path: string) => readFileSync(path, "utf8");
function pngSize(path: string) {
  const data = readFileSync(path);
  expect(data.subarray(1, 4).toString()).toBe("PNG");
  return { width: data.readUInt32BE(16), height: data.readUInt32BE(20) };
}

describe("BRITECH logo assets", () => {
  it("ships new logo PNGs at icon sizes with SVG fallback kept", () => {
    expect(pngSize("client/public/brand/britech-512.png")).toEqual({ width: 512, height: 512 });
    expect(pngSize("client/public/brand/britech-192.png")).toEqual({ width: 192, height: 192 });
    expect(pngSize("client/public/brand/britech-180.png")).toEqual({ width: 180, height: 180 });
    expect(existsSync("client/public/brand/britech-logo.png")).toBe(true);
    expect(existsSync("client/public/brand/britech-logo.svg")).toBe(true);
    expect(existsSync("client/public/brand/favicon.ico")).toBe(true);
  });
  it("wires logo into header, footer, cover, favicon, OG and manifest", () => {
    expect(read("client/src/components/BrandLogo.tsx")).toContain("/brand/britech-192.png");
    expect(read("client/src/pages/Home.tsx")).toContain('src="/brand/britech-logo.png"');
    expect(read("client/src/pages/Home.tsx")).toContain("site-footer-brand");
    const html = read("client/index.html");
    expect(html).toContain("/brand/favicon.ico");
    expect(html).toContain("/brand/britech-180.png");
    expect(html).toContain('og:image:width" content="1200"');
    const manifest = JSON.parse(read("client/public/manifest.webmanifest"));
    expect(manifest.icons.map((i: { src: string }) => i.src)).toContain("/brand/britech-512.png");
    expect(read("client/public/sw.js")).toContain("britech-shell-v3-stay-signed-in");
  });
});
