import QRCode from "qrcode";

export function buildBuildingPublicUrl(
  slug: string,
  requestOrigin?: string,
): string {
  const configuredOrigin = process.env.NEXT_PUBLIC_APP_URL?.trim().replace(
    /\/+$/,
    "",
  );
  const baseUrl =
    configuredOrigin || requestOrigin || "https://jarak-five.vercel.app";
  return `${baseUrl}/b/${slug}`;
}

export async function generateBuildingQrSvg(url: string): Promise<string> {
  return QRCode.toString(url, {
    type: "svg",
    margin: 2,
    width: 320,
    errorCorrectionLevel: "M",
  });
}

export async function generateBuildingQrPng(url: string): Promise<Buffer> {
  return QRCode.toBuffer(url, {
    type: "png",
    margin: 2,
    width: 512,
    errorCorrectionLevel: "M",
  });
}
