export const imageTypes = ["image/png", "image/jpeg", "image/webp"];
const maxBytes = 20 * 1024 * 1024;
const maxSide = 8192;
const maxPixels = 16_000_000;

export type ImageSource = {
  file: File;
  url: string;
  image: HTMLImageElement;
};

function imageType(header: DataView) {
  if (header.byteLength >= 8 && header.getUint32(0) === 0x89504e47 && header.getUint32(4) === 0x0d0a1a0a) {
    return "image/png";
  }
  if (header.byteLength >= 3 && header.getUint16(0) === 0xffd8 && header.getUint8(2) === 0xff) {
    return "image/jpeg";
  }
  if (header.byteLength >= 12 && header.getUint32(0) === 0x52494646 && header.getUint32(8) === 0x57454250) {
    return "image/webp";
  }
}

export async function openImage(file: File, signal: AbortSignal): Promise<ImageSource> {
  if (!file.size) throw new Error("This file is empty. Choose another image.");
  if (file.size > maxBytes) throw new Error("Choose an image that’s 20 MiB or smaller.");

  const header = await file.slice(0, 12).arrayBuffer().catch(() => {
    throw new Error("This file couldn’t be read. Try choosing it again.");
  });
  signal.throwIfAborted();
  const type = imageType(new DataView(header));
  if (!type) throw new Error("Choose a PNG, JPEG or WebP image.");

  const image = new Image();
  const url = URL.createObjectURL(file.type === type ? file : file.slice(0, file.size, type));
  const cancel = () => image.removeAttribute("src");
  signal.addEventListener("abort", cancel, { once: true });
  try {
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error("This image couldn’t be opened. It may be damaged."));
      signal.addEventListener("abort", () => reject(signal.reason), { once: true });
      image.src = url;
    });
    const { naturalWidth: width, naturalHeight: height } = image;
    if (!width || !height) throw new Error("This image has no usable dimensions.");
    // shortcut: the browser may decode while loading, add header dimensions if memory profiling warrants it.
    if (width > maxSide || height > maxSide || width * height > maxPixels) {
      throw new Error("Choose an image within 8,192 px per side and 16 megapixels total.");
    }

    await image.decode().catch(() => {
      throw new Error("This image couldn’t be decoded. It may be damaged.");
    });
    signal.throwIfAborted();
    return { file, url, image };
  } catch (error) {
    cancel();
    URL.revokeObjectURL(url);
    throw error;
  } finally {
    image.onload = null;
    image.onerror = null;
    signal.removeEventListener("abort", cancel);
  }
}
