import { CanvasTexture, SRGBColorSpace } from "three";
import { initials, type Member } from "@/content/team";
import { hexOf, type Group } from "./data";

export const TILE_W = 480;
export const TILE_H = 620;

function fontFamily() {
  const v = getComputedStyle(document.documentElement).getPropertyValue("--font-flex").trim();
  return v || "sans-serif";
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

/** Fit text on one line by shrinking it, down to a floor; then ellipsise. */
function fitText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, size: number, min: number, weight: number, family: string) {
  let s = size;
  ctx.font = `${weight} ${s}px ${family}`;
  while (ctx.measureText(text).width > maxWidth && s > min) {
    s -= 1;
    ctx.font = `${weight} ${s}px ${family}`;
  }
  let t = text;
  while (ctx.measureText(t).width > maxWidth && t.length > 3) t = t.slice(0, -2) + "…";
  return t;
}

/**
 * Draws a member tile: a square in the member's domain colour (their photo once supplied),
 * then name and role. Organizers are white. Rendered once per member into a texture.
 */
export async function makeTileTexture(member: Member): Promise<CanvasTexture> {
  await document.fonts.ready;
  const family = fontFamily();
  const canvas = document.createElement("canvas");
  canvas.width = TILE_W;
  canvas.height = TILE_H;
  const ctx = canvas.getContext("2d")!;
  const pad = 22;
  const square = TILE_W - pad * 2;

  ctx.fillStyle = "#101010";
  ctx.beginPath();
  ctx.roundRect(0, 0, TILE_W, TILE_H, 26);
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(pad, pad, square, square, 16);
  ctx.clip();
  ctx.fillStyle = hexOf(member);
  ctx.fillRect(pad, pad, square, square);
  const photo = member.photo ? await loadImage(member.photo) : null;
  if (photo) {
    const scale = Math.max(square / photo.width, square / photo.height);
    const w = photo.width * scale;
    const h = photo.height * scale;
    ctx.drawImage(photo, pad + (square - w) / 2, pad + (square - h) / 2, w, h);
  } else {
    ctx.fillStyle = member.domain ? "#000000" : "#000000";
    ctx.font = `680 200px ${family}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(initials(member.name), TILE_W / 2, pad + square / 2 + 8);
  }
  ctx.restore();

  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "#ffffff";
  const name = fitText(ctx, member.name, square, 34, 24, 560, family);
  ctx.fillText(name, pad, pad + square + 56);
  ctx.fillStyle = "#9aa0a6";
  const role = fitText(ctx, member.role, square, 23, 17, 420, family);
  ctx.fillText(role, pad, pad + square + 92);

  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/** Wrap text into lines that fit `maxWidth`. */
function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(" ")) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

/** A group's title tile: solid in the group's colour, its name large, then what it does. */
export async function makeGroupTexture(group: Group): Promise<CanvasTexture> {
  await document.fonts.ready;
  const family = fontFamily();
  const canvas = document.createElement("canvas");
  canvas.width = TILE_W;
  canvas.height = TILE_H;
  const ctx = canvas.getContext("2d")!;
  const pad = 40;

  ctx.fillStyle = group.hex;
  ctx.beginPath();
  ctx.roundRect(0, 0, TILE_W, TILE_H, 26);
  ctx.fill();

  ctx.fillStyle = "#000000";
  ctx.textBaseline = "alphabetic";
  ctx.font = `640 64px ${family}`;
  const title = wrap(ctx, group.label, TILE_W - pad * 2);
  title.forEach((l, i) => ctx.fillText(l, pad, pad + 70 + i * 68));

  ctx.font = `440 26px ${family}`;
  ctx.globalAlpha = 0.78;
  wrap(ctx, group.tagline, TILE_W - pad * 2).forEach((l, i) => ctx.fillText(l, pad, pad + 70 + title.length * 68 + 26 + i * 34));

  ctx.globalAlpha = 1;
  ctx.font = `560 30px ${family}`;
  ctx.fillText(`${group.members.length} ${group.members.length === 1 ? "person" : "people"}`, pad, TILE_H - pad);

  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}
