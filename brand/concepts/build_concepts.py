"""Gera os 3 conceitos de símbolo (preto sobre branco, viewBox 256).

A  Brasa  · pictórico abstrato: chama inclinada para a frente com o miolo vazado.
B  Forja  · monograma: F de lajes pesadas, com os braços cortados a 45° (golpe de martelo).
C  Bloco  · abstrato: 3 barras que sobem e a 4ª que desce (as 4 semanas, com o deload).
"""

import math
from pathlib import Path

OUT = Path(__file__).parent


def svg(body: str) -> str:
    return (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">'
        f'<path fill="#000" fill-rule="evenodd" d="{body}"/></svg>\n'
    )


def teardrop(ax: float, ay: float, cx: float, cy: float, r: float) -> str:
    """Gota: ápice (ax, ay) ligado por tangentes a um círculo (cx, cy, r)."""
    dx, dy = cx - ax, cy - ay
    d = math.hypot(dx, dy)
    base = math.atan2(dy, dx)  # direção ápice → centro
    off = math.acos(r / d)  # ângulo, no centro, entre a reta centro→ápice e o ponto de tangência
    back = base + math.pi  # direção centro → ápice
    p1 = (cx + r * math.cos(back + off), cy + r * math.sin(back + off))
    p2 = (cx + r * math.cos(back - off), cy + r * math.sin(back - off))
    f = lambda p: f"{p[0]:.2f} {p[1]:.2f}"
    # p1 → (arco grande pelo lado de baixo) → p2
    return f"M{ax:.2f} {ay:.2f} L{f(p1)} A{r} {r} 0 1 1 {f(p2)} Z"


def flame(ax, ay, cx, cy, r, R, sweep):
    """Gota com o lado esquerdo côncavo (arco de raio R): vira chama."""
    d = teardrop(ax, ay, cx, cy, r)
    # troca o fechamento reto (Z) pelo arco côncavo até o ápice
    return d.replace(" Z", f" A{R} {R} 0 0 {sweep} {ax:.2f} {ay:.2f} Z")


# A — Brasa: chama inclinada para a direita, lado esquerdo côncavo, miolo vazado.
brasa = flame(147, 16, 124, 164, 74, 170, 0) + " " + flame(140, 110, 124, 190, 32, 80, 0)

# B — Forja: F pesado; terminais dos braços cortados a 45°.
forja = " ".join(
    [
        "M58 28 H214 L166 76 H106 V112 H182 L138 156 H106 V228 H58 Z",
    ]
)

# C — Bloco: 4 barras arredondadas; alturas 100/140/180 e deload em 104 (~57%).
def bar(x: float, h: float, w: float = 40, base: float = 228, rx: float = 10) -> str:
    y = base - h
    return (
        f"M{x + rx} {y} H{x + w - rx} A{rx} {rx} 0 0 1 {x + w} {y + rx} V{base - rx} "
        f"A{rx} {rx} 0 0 1 {x + w - rx} {base} H{x + rx} A{rx} {rx} 0 0 1 {x} {base - rx} "
        f"V{y + rx} A{rx} {rx} 0 0 1 {x + rx} {y} Z"
    )


bloco = " ".join(bar(24 + i * 56, h, base=218) for i, h in enumerate([100, 140, 180, 104]))

for name, body in [("a-brasa", brasa), ("b-forja", forja), ("c-bloco", bloco)]:
    (OUT / f"{name}-v2.svg").write_text(svg(body), encoding="utf-8")
    print("ok", name)
