import { describe, expect, it, vi } from "vitest";
import worker from "../worker/index";
import { signMediaGrant } from "../src/lib/upload-grant";

const SECRET = "a-test-only-secret-with-at-least-32-characters";
const PHOTO_KEY = "photos/11111111-1111-1111-1111-111111111111/display.webp";
const SAMPLE_WEBP = new Uint8Array([
  0x52, 0x49, 0x46, 0x46, 0x0c, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50,
]);

function makeEnv(objects: Map<string, Uint8Array>) {
  const get = vi.fn(async (key: string) => {
    const bytes = objects.get(key);
    if (!bytes) return null;
    return {
      key,
      size: bytes.byteLength,
      body: new ReadableStream({
        start(controller) {
          controller.enqueue(bytes);
          controller.close();
        },
      }),
    };
  });
  const head = vi.fn(async (key: string) => {
    const bytes = objects.get(key);
    return bytes ? { key, size: bytes.byteLength } : null;
  });
  const del = vi.fn(async (key: string) => {
    objects.delete(key);
  });
  const env = {
    APP_ORIGIN: "https://globealbum.com",
    LOCAL_APP_ORIGIN: "http://127.0.0.1:3000",
    IMAGE_WORKER_SECRET: SECRET,
    PHOTOS: { get, head, delete: del },
  } as unknown as Env;
  return { env, get, head, del };
}

describe("Cloudflare Worker image delivery", () => {
  it("streams private photos with Content-Length and strict no-store headers", async () => {
    const objects = new Map([[PHOTO_KEY, SAMPLE_WEBP]]);
    const { env, get } = makeEnv(objects);
    const grant = await signMediaGrant(PHOTO_KEY, SECRET);
    const response = await worker.fetch(
      new Request(
        `https://worker.example/image?grant=${encodeURIComponent(grant)}`,
      ),
      env,
    );

    expect(response.status).toBe(200);
    expect(get).toHaveBeenCalledWith(PHOTO_KEY);
    expect(response.headers.get("Content-Type")).toBe("image/webp");
    expect(response.headers.get("Content-Length")).toBe(
      String(SAMPLE_WEBP.byteLength),
    );
    expect(response.headers.get("Cache-Control")).toBe(
      "private, no-store, max-age=0",
    );
    expect(response.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(response.headers.get("Referrer-Policy")).toBe("no-referrer");
    expect(response.headers.get("Last-Modified")).toBeNull();
    expect(new Uint8Array(await response.arrayBuffer())).toEqual(SAMPLE_WEBP);
  });

  it("handles HEAD /image with PHOTOS.head without reading the object body", async () => {
    const objects = new Map([[PHOTO_KEY, SAMPLE_WEBP]]);
    const { env, get, head } = makeEnv(objects);
    const grant = await signMediaGrant(PHOTO_KEY, SECRET);
    const response = await worker.fetch(
      new Request(
        `https://worker.example/image?grant=${encodeURIComponent(grant)}`,
        { method: "HEAD" },
      ),
      env,
    );

    expect(response.status).toBe(200);
    expect(head).toHaveBeenCalledWith(PHOTO_KEY);
    expect(get).not.toHaveBeenCalled();
    expect(response.headers.get("Content-Type")).toBe("image/webp");
    expect(response.headers.get("Content-Length")).toBe(
      String(SAMPLE_WEBP.byteLength),
    );
    expect(response.headers.get("Cache-Control")).toBe(
      "private, no-store, max-age=0",
    );
    expect(await response.text()).toBe("");
  });

  it("rejects missing, invalid, and expired grants before touching R2", async () => {
    const objects = new Map([[PHOTO_KEY, SAMPLE_WEBP]]);
    const { env, get, head } = makeEnv(objects);
    const expired = await signMediaGrant(
      PHOTO_KEY,
      SECRET,
      Date.now() - 120_000,
    );

    for (const url of [
      "https://worker.example/image",
      "https://worker.example/image?grant=invalid",
      `https://worker.example/image?grant=${encodeURIComponent(expired)}`,
    ]) {
      const response = await worker.fetch(new Request(url), env);
      expect(response.status).toBe(403);
      expect(response.headers.get("Cache-Control")).toBe("no-store");
    }
    expect(get).not.toHaveBeenCalled();
    expect(head).not.toHaveBeenCalled();
  });

  it("returns 405 with Allow header for unsupported methods on /image", async () => {
    const { env, get } = makeEnv(new Map());
    const response = await worker.fetch(
      new Request("https://worker.example/image", { method: "POST" }),
      env,
    );
    expect(response.status).toBe(405);
    expect(response.headers.get("Allow")).toBe("GET, HEAD");
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(get).not.toHaveBeenCalled();
  });

  it("returns 404 with no-store when a valid grant points to a missing object", async () => {
    const { env } = makeEnv(new Map());
    const grant = await signMediaGrant(PHOTO_KEY, SECRET);
    const response = await worker.fetch(
      new Request(
        `https://worker.example/image?grant=${encodeURIComponent(grant)}`,
      ),
      env,
    );
    expect(response.status).toBe(404);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
  });
});
