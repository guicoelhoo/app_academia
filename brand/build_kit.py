"""Gera os mestres da marca Brasa (símbolo, versão pequena, nome em curvas e lockups).

Uso:  python brand/build_kit.py <inter-variavel.woff2>
Saída: brand/master/*.svg

O nome é desenhado com a Inter (OFL, permite uso em logo) no peso 900, convertido em curvas:
nenhum arquivo final depende de fonte instalada.
"""

import math
import sys
from pathlib import Path

from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

OUT = Path(__file__).parent / "master"
OUT.mkdir(exist_ok=True)

ORANGE = "#FF5722"
INK = "#FAFAFA"  # texto sobre fundo escuro
BLACK = "#0A0A0A"  # texto sobre fundo claro


# ---------- símbolo ----------
def teardrop(ax, ay, cx, cy, r):
    dx, dy = cx - ax, cy - ay
    d = math.hypot(dx, dy)
    back = math.atan2(dy, dx) + math.pi
    off = math.acos(r / d)
    p1 = (cx + r * math.cos(back + off), cy + r * math.sin(back + off))
    p2 = (cx + r * math.cos(back - off), cy + r * math.sin(back - off))
    f = lambda p: f"{p[0]:.2f} {p[1]:.2f}"
    return f"M{ax:.2f} {ay:.2f} L{f(p1)} A{r} {r} 0 1 1 {f(p2)}"


def flame(ax, ay, cx, cy, r, concave_r):
    """Gota cujo lado esquerdo é um arco côncavo: a silhueta vira chama."""
    return teardrop(ax, ay, cx, cy, r) + f" A{concave_r} {concave_r} 0 0 0 {ax:.2f} {ay:.2f} Z"


# Mestre: chama inclinada para a frente com o miolo vazado (evenodd = furo real).
SYMBOL = flame(147, 16, 124, 164, 74, 170) + " " + flame(140, 110, 124, 190, 32, 80)
# Corte pequeno (favicon/16–32 px): miolo maior e mais baixo para o furo não fechar.
SYMBOL_SMALL = flame(147, 16, 124, 164, 74, 170) + " " + flame(138, 118, 124, 188, 40, 90)


def svg_doc(view_w, view_h, paths, title="Brasa"):
    body = "".join(
        f'<path fill="{fill}" fill-rule="evenodd" d="{d}"{f" transform={chr(34)}{tr}{chr(34)}" if tr else ""}/>'
        for d, fill, tr in paths
    )
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {view_w:g} {view_h:g}" role="img">'
        f"<title>{title}</title>{body}</svg>\n"
    )


# ---------- nome em curvas ----------
def wordmark_path(font_file, text="Brasa", tracking_em=-0.035, weight=900):
    font = TTFont(font_file)
    font = instancer.instantiateVariableFont(font, {"wght": weight})
    upm = font["head"].unitsPerEm
    cap = font["OS/2"].sCapHeight or int(upm * 0.727)
    gs = font.getGlyphSet()
    cmap = font.getBestCmap()
    hmtx = font["hmtx"]
    # escala para altura de maiúscula = 1 unidade; o lockup escala depois
    s = 1.0 / cap
    x = 0.0
    parts = []
    for ch in text:
        g = cmap[ord(ch)]
        pen = SVGPathPen(gs)
        gs[g].draw(TransformPen(pen, (s, 0, 0, -s, x, 1.0)))  # y para baixo; linha de base em y=1
        parts.append(pen.getCommands())
        x += hmtx[g][0] * s + tracking_em * upm * s
    width = x - tracking_em * upm * s
    return " ".join(parts), width


def main():
    font_file = sys.argv[1]
    word, word_w = wordmark_path(font_file)

    # símbolo: laranja (mestre), pequeno e de trabalho em preto
    (OUT / "brasa-symbol.svg").write_text(svg_doc(256, 256, [(SYMBOL, ORANGE, None)]), "utf-8")
    (OUT / "brasa-symbol-small.svg").write_text(
        svg_doc(256, 256, [(SYMBOL_SMALL, ORANGE, None)]), "utf-8"
    )

    # símbolo ocupa y 16..238 (altura 222). Nome: altura de maiúscula = 46% do símbolo.
    sym_top, sym_bot = 16, 238
    cap_h = 0.46 * (sym_bot - sym_top)
    # horizontal: nome alinhado ao centro óptico do símbolo (um pouco abaixo do meio, onde está a massa)
    gap = 14
    sym_right = 198  # borda direita útil da chama
    x0 = sym_right + gap
    base_y = 128 + cap_h / 2 + 14
    tr_h = f"translate({x0:.2f} {base_y - cap_h:.2f}) scale({cap_h:.4f})"
    total_w = x0 + word_w * cap_h + 24
    for name, ink in [("brasa-horizontal", INK), ("brasa-horizontal-light", BLACK)]:
        (OUT / f"{name}.svg").write_text(
            svg_doc(total_w, 256, [(SYMBOL, ORANGE, None), (word, ink, tr_h)]), "utf-8"
        )

    # empilhado: símbolo em cima, nome embaixo, centralizados
    cap_v = 0.34 * 222
    word_wv = word_w * cap_v
    W = max(256, word_wv + 48)
    sym_dx = (W - 256) / 2 + (128 - 125)  # chama tem massa levemente à esquerda
    y_word = 256 + 30
    H = y_word + cap_v + 24
    tr_v = f"translate({(W - word_wv) / 2:.2f} {y_word:.2f}) scale({cap_v:.4f})"
    for name, ink in [("brasa-stacked", INK), ("brasa-stacked-light", BLACK)]:
        (OUT / f"{name}.svg").write_text(
            svg_doc(
                W,
                H,
                [(SYMBOL, ORANGE, f"translate({sym_dx:.2f} 0)"), (word, ink, tr_v)],
            ),
            "utf-8",
        )

    # só o nome
    (OUT / "brasa-wordmark.svg").write_text(
        svg_doc(word_w * 100 + 8, 108, [(word, INK, "translate(4 4) scale(100)")]), "utf-8"
    )
    # imagem Open Graph 1200×630: fundo do app, brilho laranja discreto, lockup e linha de apoio
    tag, tag_w = wordmark_path(font_file, "Treinos, cargas e nutrição", tracking_em=-0.01, weight=600)
    sym_s = 1.25  # símbolo com 1,25× (≈ 278 px de altura)
    cap_og = 0.46 * 222 * sym_s
    lock_w = (198 + 14) * sym_s + word_w * cap_og
    ox = (1200 - lock_w) / 2 - 16 * sym_s
    oy = 315 - 128 * sym_s - 40
    tag_h = 30
    og = (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 630">'
        "<title>Brasa</title>"
        '<defs><radialGradient id="g" cx="0.85" cy="0" r="0.9">'
        '<stop offset="0" stop-color="#FF5722" stop-opacity=".32"/>'
        '<stop offset=".55" stop-color="#FF5722" stop-opacity=".06"/>'
        '<stop offset="1" stop-color="#FF5722" stop-opacity="0"/></radialGradient></defs>'
        '<rect width="1200" height="630" fill="#0A0A0A"/><rect width="1200" height="630" fill="url(#g)"/>'
        f'<g transform="translate({ox:.2f} {oy:.2f}) scale({sym_s})">'
        f'<path fill="{ORANGE}" fill-rule="evenodd" d="{SYMBOL}"/></g>'
        f'<path fill="{INK}" d="{word}" transform="translate({ox + (198 + 14) * sym_s:.2f} '
        f'{oy + (128 + 0.46 * 222 / 2 + 14) * sym_s - cap_og:.2f}) scale({cap_og:.4f})"/>'
        f'<path fill="#9CA3AF" d="{tag}" transform="translate({(1200 - tag_w * tag_h) / 2:.2f} 500) '
        f'scale({tag_h})"/></svg>\n'
    )
    (OUT / "og-image.svg").write_text(og, "utf-8")
    print("ok", OUT)


if __name__ == "__main__":
    main()
