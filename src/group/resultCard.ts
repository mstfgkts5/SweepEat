// Grup Masası: a shareable result card (PNG drawn on a canvas) and the WhatsApp link.
//
// The card shows the table's pick, how many liked it and the runners-up, with
// "Kaydırak" and where to get the app. Photos come from the app's own images folder,
// so the canvas is never "tainted" and can be exported.

import { Capacitor } from "@capacitor/core";

export const PLAY_URL = "https://play.google.com/store/apps/details?id=com.mustafagoktas.sweepeat";
export const APP_STORE_URL = "https://apps.apple.com/tr/app/id6852038093";

// Shared from an iPhone, the link and the card point to the App Store (Apple does not allow
// an iPhone app to send people to another store); everywhere else to Google Play.
const onIphone = (): boolean => Capacitor.getPlatform() === "ios";
export const storeUrl = (): string => (onIphone() ? APP_STORE_URL : PLAY_URL);

export const whatsappUrl = (text: string): string => `https://wa.me/?text=${encodeURIComponent(text)}`;

export interface CardDish {
  name: string;
  imageUrl: string;
  likes: number;
}

export const resultShareText = (winner: CardDish | undefined, total: number, language: "tr" | "en"): string => {
  if (!winner) {
    return language === "tr"
      ? `Grup Masası'nda bu sefer ortak favori çıkmadı. Kaydırak'la tekrar deneyelim: ${storeUrl()}`
      : `No shared favourite at our Group Table this time. Let's try again on Kaydırak: ${storeUrl()}`;
  }
  return language === "tr"
    ? `Masanın seçimi: ${winner.name} (${winner.likes}/${total} kişi beğendi). Kaydırak'la birlikte seçtik: ${storeUrl()}`
    : `The table's pick: ${winner.name} (${winner.likes}/${total} liked it). We chose it together on Kaydırak: ${storeUrl()}`;
};

const loadImage = (src: string): Promise<HTMLImageElement | null> =>
  new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });

// Draw `img` to fill the box (like CSS object-fit: cover), with rounded corners.
const drawCover = (ctx: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, w: number, h: number, r: number) => {
  const scale = Math.max(w / img.width, h / img.height);
  const sw = w / scale;
  const sh = h / scale;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.clip();
  ctx.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, x, y, w, h);
  ctx.restore();
};

const fitText = (ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string => {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let t = text;
  while (t.length > 1 && ctx.measureText(`${t}…`).width > maxWidth) t = t.slice(0, -1);
  return `${t}…`;
};

export const drawResultCard = async (
  winner: CardDish,
  runnersUp: CardDish[],
  total: number,
  language: "tr" | "en"
): Promise<Blob | null> => {
  const W = 1080;
  const H = 1350;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const font = (weight: number, size: number) => `${weight} ${size}px Outfit, system-ui, sans-serif`;

  // background
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, "#1E2A44");
  bg.addColorStop(1, "#141C2F");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  ctx.textAlign = "center";
  ctx.fillStyle = "#F4A340";
  ctx.font = font(800, 44);
  ctx.fillText(language === "tr" ? "GRUP MASASI" : "GROUP TABLE", W / 2, 110);
  ctx.fillStyle = "#FFFFFF";
  ctx.font = font(800, 64);
  ctx.fillText(language === "tr" ? "Masanın seçimi" : "The table's pick", W / 2, 190);

  const photo = await loadImage(winner.imageUrl);
  if (photo) drawCover(ctx, photo, 140, 240, 800, 560, 48);
  else {
    ctx.fillStyle = "#2B3A5C";
    ctx.beginPath();
    ctx.roundRect(140, 240, 800, 560, 48);
    ctx.fill();
  }

  ctx.fillStyle = "#FFFFFF";
  ctx.font = font(900, 76);
  ctx.fillText(fitText(ctx, winner.name, 940), W / 2, 900);
  ctx.fillStyle = "#F4A340";
  ctx.font = font(700, 44);
  ctx.fillText(language === "tr" ? `${winner.likes}/${total} kişi beğendi` : `${winner.likes}/${total} liked it`, W / 2, 965);

  // runners-up
  ctx.textAlign = "left";
  let y = 1050;
  for (const d of runnersUp.slice(0, 2)) {
    ctx.fillStyle = "rgba(255,255,255,0.08)";
    ctx.beginPath();
    ctx.roundRect(140, y - 50, 800, 80, 24);
    ctx.fill();
    ctx.fillStyle = "#FFFFFF";
    ctx.font = font(700, 36);
    ctx.fillText(fitText(ctx, d.name, 560), 180, y + 2);
    ctx.textAlign = "right";
    ctx.fillStyle = "rgba(255,255,255,0.7)";
    ctx.fillText(`${d.likes}/${total}`, 900, y + 2);
    ctx.textAlign = "left";
    y += 100;
  }

  ctx.textAlign = "center";
  ctx.fillStyle = "#FFFFFF";
  ctx.font = font(900, 48);
  ctx.fillText("Kaydırak", W / 2, H - 90);
  ctx.fillStyle = "rgba(255,255,255,0.7)";
  ctx.font = font(600, 30);
  const store = onIphone() ? "App Store" : "Google Play";
  const storeTr = onIphone() ? "App Store'da" : "Google Play'de";
  ctx.fillText(language === "tr" ? `${storeTr} ücretsiz` : `Free on ${store}`, W / 2, H - 45);

  return new Promise((resolve) => canvas.toBlob((b) => resolve(b), "image/png"));
};
