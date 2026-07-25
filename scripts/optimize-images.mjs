import { readdir, stat } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const productsDirectory = path.resolve("public/products");
const files = await readdir(productsDirectory);

for (const file of files) {
  if (!/\.(png|jpe?g)$/i.test(file)) {
    continue;
  }

  const source = path.join(productsDirectory, file);
  const destination = path.join(
    productsDirectory,
    file.replace(/\.(png|jpe?g)$/i, ".webp"),
  );

  await sharp(source)
    .resize({
      width: 640,
      height: 640,
      fit: "inside",
      withoutEnlargement: true,
    })
    .webp({ quality: 84, alphaQuality: 90, effort: 6 })
    .toFile(destination);

  const [before, after] = await Promise.all([
    stat(source),
    stat(destination),
  ]);
  const reduction = Math.round((1 - after.size / before.size) * 100);
  console.log(
    `${path.basename(destination)}: ${before.size} -> ${after.size} bytes (${reduction}% smaller)`,
  );
}

const faviconSource = path.join(
  productsDirectory,
  "wyze-cam-v4-white.webp",
);
const faviconProduct = await sharp(faviconSource)
  .resize({
    width: 52,
    height: 52,
    fit: "contain",
  })
  .png()
  .toBuffer();

await sharp({
  create: {
    width: 64,
    height: 64,
    channels: 4,
    background: "#f1edff",
  },
})
  .composite([{ input: faviconProduct, gravity: "center" }])
  .png({ compressionLevel: 9 })
  .toFile(path.resolve("public/favicon.png"));

console.log("favicon.png: generated from the optimized Wyze Cam v4 asset");
