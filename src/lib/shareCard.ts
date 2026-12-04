import { SkFont, SkImage, Skia, SkTypeface } from '@shopify/react-native-skia';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { focusCropRect } from './cardCrop';

export interface ShareCardInfo {
  /** Formatted score */
  score: string;
  meters: number;
  /** Rank name (no emoji: the card draws with one display typeface) */
  rank: string;
  /** "Daily course …" line for daily runs, otherwise null */
  daily: string | null;
  /** App name */
  title: string;
}

const CARD_W = 1200;
const CARD_H = 630;
const BAND_H = 176;
const PAD = 48;
const INK = '#2B1630';
/** Share of the frame height shown around the flamingo */
const CROP_HEIGHT_SHARE = 0.55;

/** A canvas snapshot with the flamingo's focus point (canvas points) and the canvas size (points). */
export interface CardFrame {
  image: SkImage;
  focusX: number;
  focusY: number;
  width: number;
  height: number;
}

function paintOf(color: string) {
  const p = Skia.Paint();
  p.setAntiAlias(true);
  p.setColor(Skia.Color(color));
  return p;
}

/** A font of `size` shrunk until `text` fits `maxW`. */
function fitted(typeface: SkTypeface | null, size: number, text: string, maxW: number): SkFont {
  const font = Skia.Font(typeface ?? undefined, size);
  const w = font.getTextWidth(text);
  return w <= maxW ? font : Skia.Font(typeface ?? undefined, (size * maxW) / w);
}

/**
 * Share image (1200×630): the replay's freeze frame cropped around the flamingo, a bottom band with the score,
 * distance and rank, the app name and, for daily runs, the course day.
 */
export function composeShareCard(frame: CardFrame, info: ShareCardInfo, typeface: SkTypeface | null): SkImage {
  const surface = Skia.Surface.Make(CARD_W, CARD_H);
  if (!surface) throw new Error('share card: no surface');
  const canvas = surface.getCanvas();
  // Canvas snapshots can be GPU textures; the card surface is a CPU raster
  const img = frame.image.makeNonTextureImage();

  // Crop around the flamingo into the area above the band
  const ratio = img.width() / frame.width;
  const visH = CARD_H - BAND_H;
  const r = focusCropRect(img.width(), img.height(), frame.focusX * ratio, frame.focusY * ratio, CARD_W / visH, CROP_HEIGHT_SHARE);
  canvas.drawImageRect(img, Skia.XYWHRect(r.x, r.y, r.w, r.h), Skia.XYWHRect(0, 0, CARD_W, visH), paintOf('#FFFFFF'));

  // Bottom band
  const bandY = CARD_H - BAND_H;
  canvas.drawRect(Skia.XYWHRect(0, bandY, CARD_W, BAND_H), paintOf('rgba(35,20,48,0.9)'));
  canvas.drawRect(Skia.XYWHRect(0, bandY, CARD_W, 6), paintOf('#FF7AA8'));

  const ink = paintOf(INK);
  const shadowed = (text: string, x: number, y: number, font: SkFont, color: string) => {
    canvas.drawText(text, x, y + 4, ink, font);
    canvas.drawText(text, x, y, paintOf(color), font);
  };

  // Left: score, then distance and rank
  const leftW = CARD_W * 0.56;
  shadowed(info.score, PAD, bandY + 96, fitted(typeface, 88, info.score, leftW), '#FFFFFF');
  const sub = `${info.meters} m · ${info.rank}`;
  shadowed(sub, PAD, bandY + 148, fitted(typeface, 38, sub, leftW), '#FFC93C');

  // Right: app name and the daily course
  const rightW = CARD_W - leftW - PAD * 3;
  const titleFont = fitted(typeface, 76, info.title, rightW);
  shadowed(info.title, CARD_W - PAD - titleFont.getTextWidth(info.title), bandY + (info.daily ? 92 : 112), titleFont, '#FF6F9C');
  if (info.daily) {
    const dailyFont = fitted(typeface, 32, info.daily, rightW);
    shadowed(info.daily, CARD_W - PAD - dailyFont.getTextWidth(info.daily), bandY + 146, dailyFont, '#7FDBFF');
  }

  surface.flush();
  return surface.makeImageSnapshot();
}

/** Writes the card as a PNG to the cache directory and opens the system share sheet. */
export async function shareImage(img: SkImage): Promise<void> {
  const bytes = img.encodeToBytes();
  const file = new File(Paths.cache, 'wobby-fall.png');
  file.create({ overwrite: true });
  file.write(bytes);
  await Sharing.shareAsync(file.uri, { mimeType: 'image/png', UTI: 'public.png' });
}
