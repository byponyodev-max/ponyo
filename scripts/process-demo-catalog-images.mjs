import { execFileSync } from "node:child_process";
import { mkdir, mkdtemp, readdir, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const sourceDirectory = path.join(root, "public/images/catalog/demo-seed");
const hdDirectory = path.join(sourceDirectory, "hd");
const transparentDirectory = path.join(sourceDirectory, "transparent");
const backgroundRemover = fileURLToPath(new URL("./remove-demo-catalog-backgrounds.py", import.meta.url));
const limitArgument = process.argv.find((argument) => argument.startsWith("--limit="));
const limit = limitArgument ? Number(limitArgument.slice("--limit=".length)) : Infinity;
const pythonExecutable = process.env.PYTHON ?? "python3";

if (limitArgument && (!Number.isInteger(limit) || limit < 1)) {
  throw new Error("--limit must be a positive number.");
}

const allSourceFiles = (await readdir(sourceDirectory))
  .filter((name) => name.endsWith(".webp"))
  .sort();
const sourceFiles = allSourceFiles.slice(0, limit);
if (sourceFiles.length === 0) {
  throw new Error(`No source WebP images found in ${sourceDirectory}`);
}

await mkdir(hdDirectory, { recursive: true });
await mkdir(transparentDirectory, { recursive: true });
const temporaryDirectory = await mkdtemp(path.join(os.tmpdir(), "ponyo-demo-catalog-"));

try {
  const hdFiles = [];
  for (const [index, name] of sourceFiles.entries()) {
    const sourcePath = path.join(sourceDirectory, name);
    const hdPath = path.join(hdDirectory, name);
    await sharp(sourcePath)
      .resize(1680, 1680, { fit: "fill", kernel: "lanczos3" })
      .flatten({ background: "#ffffff" })
      .webp({ quality: 92, effort: 6 })
      .toFile(hdPath);
    hdFiles.push(hdPath);
    console.log(`Upscaled ${index + 1}/${sourceFiles.length}: ${name}`);
  }

  execFileSync(pythonExecutable, [backgroundRemover, temporaryDirectory, ...hdFiles], { stdio: "inherit" });

  for (const name of sourceFiles) {
    const stem = path.basename(name, path.extname(name));
    const transparentPath = path.join(transparentDirectory, `${stem}.png`);
    const temporaryPath = path.join(temporaryDirectory, `${stem}.png`);
    await sharp(temporaryPath)
      .png({ compressionLevel: 9, adaptiveFiltering: true })
      .toFile(transparentPath);

    const image = sharp(transparentPath);
    const [metadata, stats] = await Promise.all([image.metadata(), image.stats()]);
    if (metadata.width !== 1680 || metadata.height !== 1680 || !metadata.hasAlpha || stats.channels[3].min === 255) {
      throw new Error(`Transparent output did not validate: ${transparentPath}`);
    }
    console.log(`Created transparent HD image: ${path.relative(root, transparentPath)}`);
  }
} finally {
  await rm(temporaryDirectory, { recursive: true, force: true });
}

console.log(`Processed ${sourceFiles.length} of ${allSourceFiles.length} demo seed catalog images.`);
