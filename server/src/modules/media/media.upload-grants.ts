import type { UploadGrantDocument } from "./media.models.js";
import { z } from "zod";
import QRCode from "qrcode";
import { httpError } from "../../middleware/error-handler.js";
import { Wedding } from "../weddings/wedding.models.js";
import { UploadGrant } from "./media.models.js";
import { accessToken, tokenHash } from "../site/access-token.js";
import type { uploadInput } from "./media.inputs.js";

export async function uploadGrant(values: z.infer<typeof uploadInput>) {
  const wedding = await Wedding.findOne({ publicId: values.publicId }).select(
    "brideName groomName publicId",
  );
  const grant =
    wedding &&
    (await UploadGrant.findOne({
      wedding: wedding._id,
      tokenHash: tokenHash(values.token),
      revoked: false,
      expiresAt: { $gt: new Date() },
    }).select("+nonce"));
  if (
    !grant ||
    !wedding ||
    accessToken("upload", grant.id, grant.nonce) !== values.token
  )
    throw httpError(
      404,
      "UPLOAD_LINK_UNAVAILABLE",
      "This upload link has expired or was withdrawn. Ask an organizer for a new one.",
    );
  return { grant, wedding };
}
export async function grantData(
  grant: UploadGrantDocument,
  publicId: string,
  includeQr = false,
) {
  const url =
    process.env.APP_ORIGIN! +
    "/upload/" +
    publicId +
    "#" +
    accessToken("upload", grant.id, grant.nonce);
  let qrDataUrl: string | undefined;
  if (includeQr) {
    qrDataUrl = await QRCode.toDataURL(url, { width: 280, margin: 2 });
  }
  return {
    id: grant.id,
    url,
    expiresAt: grant.expiresAt.toISOString(),
    limit: grant.limit,
    used: grant.used,
    revoked: grant.revoked,
    qrDataUrl,
  };
}
