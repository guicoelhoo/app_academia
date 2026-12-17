// Desenha no aparelho a imagem de compartilhar (1080 × 1350, formato de post) e abre a folha de
// compartilhar do celular. Sempre no tema escuro da marca. Só recebe o que vai aparecer: nunca
// passar peso corporal, medidas ou notas, porque a imagem é feita para outras pessoas verem.
import { figurePaths } from "@/components/MuscleFigure";
import type { MuscleGroup } from "@/domain/program/schema";

export type CardData = {
  eyebrow: string;
  title: string;
  stats: { value: string; label: string }[];
  /** Linhas de destaque (recordes, cargas que subiram). Até 3. */
  lines: { label: string; value: string }[];
  linesTitle?: string;
  groups: readonly MuscleGroup[];
};

const W = 1080,
  H = 1350,
  PAD = 84;
const C = { bg: "#000000", ink: "#fafafa", mute: "#8f8f8f", line: "#262626", fig: "#333333" };
const ACC = "#ff5722";
const FLAME =
  "M12.6 2.2c.4 3 2.3 4.6 3.8 6.3 1.5 1.7 2.6 3.6 2.6 6A7 7 0 0 1 5 14.7c0-2.3 1-4.2 2.6-5.6.2 1.6.9 2.8 2.1 3.4-.4-3.9.8-7.6 2.9-10.3z";

/** Nome real da fonte do app (next/font gera um nome próprio, guardado na variável CSS). */
const family = (v: string, fallback: string) =>
  getComputedStyle(document.documentElement).getPropertyValue(v).trim() || fallback;

export async function drawCard(d: CardData): Promise<Blob> {
  const display = family("--font-barlow", "Arial Narrow, sans-serif");
  const sans = family("--font-inter", "system-ui, sans-serif");
  const big = (px: number) => `700 ${px}px ${display}`;
  const text = (px: number, w = 500) => `${w} ${px}px ${sans}`;
  // O canvas não espera a fonte: sem isto, o primeiro desenho sai na fonte do sistema.
  await Promise.all(
    [big(100), text(30), text(30, 700)].map((f) => document.fonts.load(f, "Ção 1").catch(() => [])),
  );

  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const g = canvas.getContext("2d")!;
  g.fillStyle = C.bg;
  g.fillRect(0, 0, W, H);
  g.textBaseline = "alphabetic";
  const write = (s: string, x: number, y: number, font: string, color: string, align = "left") => {
    g.font = font;
    g.fillStyle = color;
    g.textAlign = align as CanvasTextAlign;
    g.fillText(s, x, y);
  };
  /** Maior tamanho em que o texto cabe na largura. */
  const fit = (s: string, max: number, px: number, font: (px: number) => string) => {
    for (; px > 24; px -= 2) {
      g.font = font(px);
      if (g.measureText(s).width <= max) break;
    }
    return px;
  };

  // Marca
  g.save();
  g.translate(PAD - 8, PAD - 18);
  g.scale(2.7, 2.7);
  g.fillStyle = ACC;
  g.fill(new Path2D(FLAME));
  g.restore();
  write("Brasa", PAD + 64, PAD + 34, text(44, 700), C.ink);
  write(d.eyebrow, W - PAD, PAD + 32, text(30), C.mute, "right");

  // Título
  const title = d.title.toUpperCase();
  const px = fit(title, W - 2 * PAD, 190, big);
  write(title, PAD - 4, 330, big(px), C.ink);

  // Figura: frente e costas
  const fh = 470,
    fw = (fh * 48) / 100;
  for (const [n, view] of (["front", "back"] as const).entries()) {
    g.save();
    g.translate(W / 2 + (n ? 24 : -24 - fw), 390);
    g.scale(fh / 100, fh / 100);
    for (const p of figurePaths(d.groups, view)) {
      g.fillStyle = p.on ? ACC : C.fig;
      g.fill(new Path2D(p.d));
    }
    g.restore();
  }

  // Números
  const col = (W - 2 * PAD) / Math.max(1, d.stats.length);
  d.stats.forEach((s, n) => {
    const x = PAD + n * col;
    const size = fit(s.value, col - 24, 92, big);
    write(s.value, x, 985, big(size), C.ink);
    write(s.label, x, 1028, text(28), C.mute);
  });

  // Destaques
  const lines = d.lines.slice(0, 3);
  if (lines.length) {
    let y = 1100;
    if (d.linesTitle) write(d.linesTitle, PAD, y, text(28, 700), ACC);
    y += 14;
    for (const l of lines) {
      g.fillStyle = C.line;
      g.fillRect(PAD, y, W - 2 * PAD, 2);
      y += 44;
      g.font = text(32, 700);
      const vw = g.measureText(l.value).width;
      const lp = fit(l.label, W - 2 * PAD - vw - 30, 32, (p) => text(p));
      write(l.label, PAD, y, text(lp), C.ink);
      write(l.value, W - PAD, y, text(32, 700), C.ink, "right");
      y += 10;
    }
  }

  return new Promise((ok, fail) =>
    canvas.toBlob((b) => (b ? ok(b) : fail(new Error("imagem vazia"))), "image/png"),
  );
}

/**
 * Compartilha a imagem; onde o navegador não deixa, baixa o arquivo. Chamar direto do toque, com a
 * imagem já pronta: o iPhone recusa se houver espera no meio.
 */
export async function shareCard(blob: Blob, name: string): Promise<"shared" | "saved" | "cancel"> {
  const file = new File([blob], name, { type: "image/png" });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return "shared";
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return "cancel";
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return "saved";
}
