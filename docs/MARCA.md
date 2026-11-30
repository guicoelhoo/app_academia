# Brasa · guia de marca

**Ideia:** uma chama inclinada para a frente, com o miolo vazado. Remete ao déficit que queima, à ofensiva acesa
(o 🔥 do app) e ao avanço. É um identificador, não uma ilustração de academia.

![Imagem de compartilhamento](../brand/export/og-image.png)

## Arquivos

| Uso | Arquivo |
|---|---|
| Símbolo (mestre, laranja) | `brand/master/brasa-symbol.svg` |
| Símbolo para tamanhos pequenos (miolo maior) | `brand/master/brasa-symbol-small.svg` |
| Horizontal, fundo escuro / claro | `brand/master/brasa-horizontal.svg` / `-light.svg` |
| Empilhado, fundo escuro / claro | `brand/master/brasa-stacked.svg` / `-light.svg` |
| Só o nome | `brand/master/brasa-wordmark.svg` |
| Uma cor: preto, branco, laranja | `brand/export/brasa-symbol-{black,white,mono-ff5722}.svg` |
| Favicon, ícone do iPhone, ícones do PWA | `app/favicon.ico`, `app/icon.svg`, `app/apple-icon.png`, `public/brand/icon-*.png`, `public/brand/maskable-512.png` |
| Imagem de compartilhamento (1200×630) | `app/opengraph-image.png` |

Tudo é regerado por `python brand/build_kit.py brand/fonts/inter-latin-var.woff2` e pelos scripts da skill
`logo-design` (`export_variants.py --web-icons`).

## Cores

| Nome | HEX | RGB | Uso |
|---|---|---|---|
| Brasa | `#FF5722` | 255 87 34 | Símbolo, ação principal, destaques |
| Brasa clara | `#FF7A4D` | 255 122 77 | Texto de destaque sobre escuro |
| Carvão | `#0A0A0A` | 10 10 10 | Fundo do app, tile do ícone |
| Cinza-claro | `#FAFAFA` | 250 250 250 | Nome sobre fundo escuro |

Fundos aprovados: carvão (padrão), cards `#18181B` e branco (com a versão `-light`). O laranja sobre branco
não passa em contraste para texto pequeno; use-o só no símbolo.

## Tipografia

Nome: **Inter Black (900)**, tracking −3,5%, convertido em curvas. Interface: Inter 400–900, números tabulares.
Inter é licenciada pela SIL Open Font License, que permite uso em logotipo.

## Regras de uso

- **Área de proteção:** em volta do símbolo, deixe livre no mínimo a largura do miolo vazado.
- **Tamanho mínimo:** símbolo 16 px (use a versão pequena abaixo de 48 px); horizontal 96 px de largura.
- **Não faça:** mudar a cor do símbolo fora das 4 cores acima; aplicar sombra, contorno ou gradiente no símbolo;
  girar ou espelhar; esticar; colocar o laranja sobre fundo laranja ou sobre foto movimentada; reescrever o nome
  em outra fonte.

## Testes feitos

- `svg_audit.py`: símbolo 99/100, lockups 96–97/100, sem texto vivo, sem raster, 1 cor.
- `preview_sheet.py`: furo do miolo aberto a 32 px na versão pequena; leitura em uma cor e invertida.
- Não foi feita busca de marca registrada. Antes de qualquer uso comercial, consulte o INPI.
