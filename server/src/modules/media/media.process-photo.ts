import sharp from "sharp";
import { httpError } from "../../middleware/error-handler.js";

export async function processPhoto(input: Buffer, contentType: string) {
  try {
    const image = sharp(input, {
      limitInputPixels: 40000000,
      animated: false,
      failOn: "warning",
    });
    const metadata = await image.metadata();
    let detectedType = "";
    if (metadata.format === "jpeg") detectedType = "image/jpeg";
    else if (metadata.format === "png") detectedType = "image/png";
    else if (metadata.format === "webp") detectedType = "image/webp";
    if (
      !detectedType ||
      detectedType !== contentType ||
      (metadata.pages || 1) > 1
    )
      throw httpError(
        422,
        "INVALID_PHOTO",
        "Only still JPEG, PNG and WebP photos are supported.",
      );
    return await image
      .rotate()
      .resize({
        width: 3200,
        height: 3200,
        fit: "inside",
        withoutEnlargement: true,
      })
      .webp({ quality: 85 })
      .timeout({ seconds: 30 })
      .toBuffer({ resolveWithObject: true });
  } catch {
    throw httpError(
      422,
      "INVALID_PHOTO",
      "This file could not be read as a supported photo. Choose another JPEG, PNG or WebP.",
    );
  }
}
