import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { listImages } from "../../scripts/images/build-static-images.mjs";

const tempDirs: string[] = [];

async function makeTempDir(): Promise<string> {
  const dir = await mkdtemp(path.join(os.tmpdir(), "himi-images-"));
  tempDirs.push(dir);
  return dir;
}

afterEach(async () => {
  await Promise.all(tempDirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })));
});

describe("static images build source scan", () => {
  it("treats a missing assets/images directory as an empty source", async () => {
    const root = await makeTempDir();
    await expect(listImages(path.join(root, "public", "assets", "images"))).resolves.toEqual([]);
  });

  it("lists supported image files recursively with relative POSIX paths", async () => {
    const root = await makeTempDir();
    const images = path.join(root, "images");
    await mkdir(path.join(images, "banner", "desktop"), { recursive: true });
    await writeFile(path.join(images, "banner", "desktop", "one.webp"), "webp");
    await writeFile(path.join(images, "himi-avatar.PNG"), "png");
    await writeFile(path.join(images, "notes.txt"), "txt");

    const files = await listImages(images);
    expect(files).toEqual(["banner/desktop/one.webp", "himi-avatar.PNG"]);
  });
});
