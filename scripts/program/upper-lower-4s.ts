// Fichas, semanas, nutrição e recuperação do bloco Upper/Lower de 4 semanas.
// Sem dado pessoal: nome, peso, observações e cargas de partida ficam no perfil do atleta (private/).
// Portado de legacy/build_program.py + enrich.py. Edite aqui e rode `npm run program:build`.
import type { ProgramBase } from "@/domain/program/schema";

export const UPPER_LOWER_4S: ProgramBase = {
  version: 1,
  weekPattern: ["UA", "LA", "EX", null, null, "UB", "LB"],
  weeks: [
    {
      n: 1,
      theme: "Base",
      rpe: "RPE 7",
      note: "Carga que você controla com folga. Aprenda o ritmo, anote todas as cargas.",
    },
    {
      n: 2,
      theme: "Volume",
      rpe: "RPE 7–8",
      note: "Mais séries nos exercícios principais. Mesma carga ou um pouco mais se a semana 1 foi fácil.",
    },
    {
      n: 3,
      theme: "Intensidade",
      rpe: "RPE 8",
      note: "Menos reps, mais carga. É a semana mais dura do bloco.",
    },
    {
      n: 4,
      theme: "Deload",
      rpe: "RPE 5–6",
      note: "Cerca de 55% do volume da semana 3. Mesma técnica, cargas moderadas. Cai na semana do Natal de propósito.",
    },
  ],
  templates: {
    UA: {
      name: "Upper A",
      title: "Upper A: costas, ombro e bíceps",
      kind: "upper",
      cns: "médio",
      main: [
        {
          id: "ua1",
          name: "Puxada frente pegada aberta (ou barra fixa)",
          rest: "2 min",
          pr: "pulldown",
          cue: "Peito alto, puxe com os cotovelos até a barra passar o queixo.",
          w: [
            {
              s: 3,
              r: "8",
              rpe: 7,
            },
            {
              s: 4,
              r: "8",
              rpe: 7,
            },
            {
              s: 4,
              r: "8",
              rpe: 8,
            },
            {
              s: 2,
              r: "8",
              rpe: 6,
            },
          ],
          g: "Costas",
          ico: "cable",
        },
        {
          id: "ua7",
          name: "Remada baixa na polia (pegada neutra)",
          rest: "2 min",
          cue: "Tronco parado, puxe o triângulo até o umbigo e segure 1 s. Sem embalar com a lombar.",
          w: [
            {
              s: 3,
              r: "10",
              rpe: 7,
            },
            {
              s: 4,
              r: "10",
              rpe: 7,
            },
            {
              s: 3,
              r: "8",
              rpe: 8,
            },
            {
              s: 2,
              r: "10",
              rpe: 6,
            },
          ],
          g: "Costas",
          ico: "cable",
        },
        {
          id: "ua3",
          name: "Desenvolvimento com halteres sentado",
          rest: "2 min",
          pr: "ohp",
          cue: "Costas no banco, costelas para baixo, halteres sobem em linha com as orelhas.",
          w: [
            {
              s: 3,
              r: "10",
              rpe: 7,
            },
            {
              s: 3,
              r: "10",
              rpe: 8,
            },
            {
              s: 4,
              r: "8",
              rpe: 8,
            },
            {
              s: 2,
              r: "10",
              rpe: 6,
            },
          ],
          g: "Ombros",
          ico: "dumbbell",
        },
      ],
      acc: [
        {
          id: "ua4",
          name: "Remada unilateral com halter (comece pelo braço esquerdo)",
          rest: "60 s",
          uni: true,
          w: [
            {
              s: 3,
              r: "12 por braço",
              rpe: 8,
            },
            {
              s: 3,
              r: "12 por braço",
              rpe: 8,
            },
            {
              s: 3,
              r: "10 por braço",
              rpe: 8,
            },
            {
              s: 2,
              r: "12 por braço",
              rpe: 6,
            },
          ],
          g: "Costas",
          ico: "dumbbell",
        },
        {
          id: "ua5",
          name: "Elevação lateral com halteres",
          rest: "60 s",
          w: [
            {
              s: 3,
              r: "15",
              rpe: 8,
            },
            {
              s: 3,
              r: "15",
              rpe: 8,
            },
            {
              s: 3,
              r: "12",
              rpe: 9,
            },
            {
              s: 2,
              r: "15",
              rpe: 6,
            },
          ],
          g: "Ombros",
          ico: "dumbbell",
        },
        {
          id: "ua8",
          name: "Rosca direta com barra W",
          rest: "60 s",
          cue: "Cotovelos colados no corpo, sobe sem jogar o tronco para trás.",
          w: [
            {
              s: 3,
              r: "10",
              rpe: 8,
            },
            {
              s: 3,
              r: "12",
              rpe: 8,
            },
            {
              s: 3,
              r: "10",
              rpe: 8,
            },
            {
              s: 2,
              r: "10",
              rpe: 6,
            },
          ],
          g: "Bíceps",
          ico: "barbell",
        },
      ],
      warmup: [
        "3 min de remo ergômetro ou bike leve",
        "Rotação torácica deitado de lado: 8 por lado",
        "Band pull-apart com elástico: 15",
        "Rotação externa de ombro com elástico: 12 por lado",
        "Aproximação no 1º exercício: 50% × 8, depois 70% × 5",
      ],
      cooldown: [
        "10 min de cardio leve: esteira inclinada ou bike (zona 2)",
        "Alongamento de peitoral na porta: 30 s por lado",
        "Alongamento de dorsal segurando no rack: 30 s por lado",
        "Postura da criança: 45 s",
      ],
    },
    LA: {
      name: "Lower A",
      title: "Lower A: quadríceps e panturrilha",
      kind: "lower",
      cns: "alto",
      main: [
        {
          id: "la1",
          name: "Agachamento livre",
          rest: "2–3 min",
          pr: "squat",
          cue: "Use os pinos de segurança do rack na altura certa. Pés iguais, desça na mesma profundidade toda rep.",
          w: [
            {
              s: 3,
              r: "8",
              rpe: 7,
            },
            {
              s: 4,
              r: "8",
              rpe: 7,
            },
            {
              s: 4,
              r: "6",
              rpe: 8,
            },
            {
              s: 2,
              r: "8",
              rpe: 6,
            },
          ],
          g: "Quadríceps",
          ico: "barbell",
        },
        {
          id: "la2",
          name: "Leg press unilateral (esquerda primeiro)",
          rest: "90 s",
          uni: true,
          cue: "A esquerda define o teto de reps; a direita não passa dela. Mesma carga nas duas.",
          w: [
            {
              s: 3,
              r: "10–12 por perna",
              rpe: 7,
              xl: 1,
            },
            {
              s: 3,
              r: "10–12 por perna",
              rpe: 8,
              xl: 1,
            },
            {
              s: 3,
              r: "10 por perna",
              rpe: 8,
              xl: 1,
            },
            {
              s: 2,
              r: "12 por perna",
              rpe: 6,
            },
          ],
          g: "Quadríceps",
          ico: "machine",
        },
      ],
      acc: [
        {
          id: "la3",
          name: "Cadeira extensora unilateral (esquerda primeiro)",
          rest: "60 s",
          uni: true,
          w: [
            {
              s: 3,
              r: "12–15 por perna",
              rpe: 8,
            },
            {
              s: 3,
              r: "12–15 por perna",
              rpe: 8,
            },
            {
              s: 3,
              r: "12 por perna",
              rpe: 8,
            },
            {
              s: 2,
              r: "12 por perna",
              rpe: 6,
            },
          ],
          g: "Quadríceps",
          ico: "machine",
        },
        {
          id: "la4",
          name: "Mesa flexora",
          rest: "75 s",
          w: [
            {
              s: 3,
              r: "12",
              rpe: 8,
            },
            {
              s: 3,
              r: "12",
              rpe: 8,
            },
            {
              s: 4,
              r: "10",
              rpe: 8,
            },
            {
              s: 2,
              r: "12",
              rpe: 6,
            },
          ],
          g: "Posterior",
          ico: "machine",
        },
        {
          id: "la7",
          name: "Panturrilha sentada",
          rest: "45 s",
          cue: "Desça até alongar bem e segure 1 s embaixo. Sem quicar.",
          w: [
            {
              s: 3,
              r: "15",
              rpe: 8,
            },
            {
              s: 3,
              r: "15",
              rpe: 8,
            },
            {
              s: 4,
              r: "12",
              rpe: 8,
            },
            {
              s: 2,
              r: "15",
              rpe: 6,
            },
          ],
          g: "Panturrilha",
          ico: "machine",
        },
        {
          id: "la6",
          name: "Roda abdominal (ou prancha com alcance)",
          rest: "60 s",
          w: [
            {
              s: 3,
              r: "8",
              rpe: 7,
            },
            {
              s: 3,
              r: "10",
              rpe: 8,
            },
            {
              s: 3,
              r: "12",
              rpe: 8,
            },
            {
              s: 2,
              r: "8",
              rpe: 6,
            },
          ],
          g: "Abdômen",
          ico: "body",
        },
      ],
      warmup: [
        "3 min de bike leve",
        "90/90 de quadril: 5 por lado",
        "Ponte de glúteo: 12",
        "Mobilidade de tornozelo na parede: 8 por lado",
        "Aproximação no 1º exercício: barra vazia × 10, 50% × 5, 70% × 3",
      ],
      cooldown: [
        "5 min de caminhada leve",
        "Flexor de quadril meio-ajoelhado: 30 s por lado",
        "Posterior de coxa deitado com faixa: 30 s por lado",
        "Pombo no banco: 30 s por lado",
      ],
    },
    EX: {
      name: "Extra",
      title: "Extra: braços, abdômen e cardio",
      kind: "extra",
      cns: "baixo",
      bonus: true,
      main: [
        {
          id: "ex1",
          name: "Puxada supinada",
          rest: "90 s",
          w: [
            {
              s: 3,
              r: "12",
              rpe: 7,
            },
            {
              s: 3,
              r: "12",
              rpe: 7,
            },
            {
              s: 3,
              r: "10",
              rpe: 8,
            },
            {
              s: 2,
              r: "12",
              rpe: 6,
            },
          ],
          g: "Costas",
          ico: "cable",
        },
      ],
      acc: [
        {
          id: "ex7",
          name: "Rosca alternada com halteres (comece pelo braço esquerdo)",
          rest: "60 s",
          uni: true,
          w: [
            {
              s: 3,
              r: "10 por braço",
              rpe: 8,
            },
            {
              s: 3,
              r: "12 por braço",
              rpe: 8,
            },
            {
              s: 3,
              r: "10 por braço",
              rpe: 8,
            },
            {
              s: 2,
              r: "10 por braço",
              rpe: 6,
            },
          ],
          g: "Bíceps",
          ico: "dumbbell",
        },
        {
          id: "ex8",
          name: "Tríceps testa com barra W",
          rest: "60 s",
          cue: "Cotovelos apontados para o teto; desça a barra até a testa sem abrir os braços.",
          w: [
            {
              s: 3,
              r: "12",
              rpe: 8,
            },
            {
              s: 3,
              r: "12",
              rpe: 8,
            },
            {
              s: 3,
              r: "10",
              rpe: 8,
            },
            {
              s: 2,
              r: "12",
              rpe: 6,
            },
          ],
          g: "Tríceps",
          ico: "barbell",
        },
        {
          id: "ex3",
          name: "Crucifixo inverso no peck deck",
          rest: "60 s",
          w: [
            {
              s: 3,
              r: "15",
              rpe: 8,
            },
            {
              s: 3,
              r: "15",
              rpe: 8,
            },
            {
              s: 3,
              r: "15",
              rpe: 8,
            },
            {
              s: 1,
              r: "15",
              rpe: 6,
            },
          ],
          g: "Ombros",
          ico: "machine",
        },
        {
          id: "ex9",
          name: "Abdominal na polia (crunch ajoelhado)",
          rest: "60 s",
          w: [
            {
              s: 3,
              r: "12",
              rpe: 8,
            },
            {
              s: 3,
              r: "15",
              rpe: 8,
            },
            {
              s: 3,
              r: "15",
              rpe: 8,
            },
            {
              s: 1,
              r: "15",
              rpe: 6,
            },
          ],
          g: "Abdômen",
          ico: "cable",
        },
        {
          id: "ex6",
          name: "Cardio zona 2: esteira inclinada ou bike",
          rest: "—",
          cardio: true,
          cue: "Ritmo em que dá para conversar em frases curtas.",
          w: [
            {
              s: 1,
              r: "20 min",
              rpe: 6,
            },
            {
              s: 1,
              r: "25 min",
              rpe: 6,
            },
            {
              s: 1,
              r: "25 min",
              rpe: 6,
            },
            {
              s: 1,
              r: "20 min",
              rpe: 5,
            },
          ],
          g: "Cardio",
          ico: "cardio",
        },
      ],
      warmup: [
        "5 min de esteira caminhando",
        "Gato-camelo: 8",
        "Dead bug: 8 por lado",
        "Band pull-apart com elástico: 15",
      ],
      cooldown: [
        "3 min de caminhada desacelerando",
        "Alongamento de dorsal segurando no rack: 30 s por lado",
        "Extensão de tronco no chão (cobra): 30 s",
      ],
    },
    UB: {
      name: "Upper B",
      title: "Upper B: peito, ombro e tríceps",
      kind: "upper",
      cns: "alto",
      main: [
        {
          id: "ub1",
          name: "Supino reto com barra",
          rest: "2–3 min",
          pr: "bench",
          cue: "Banco com barras de segurança ou com alguém de olho. Nunca até a falha.",
          w: [
            {
              s: 3,
              r: "8",
              rpe: 7,
            },
            {
              s: 4,
              r: "8",
              rpe: 7,
            },
            {
              s: 4,
              r: "6",
              rpe: 8,
            },
            {
              s: 2,
              r: "8",
              rpe: 6,
            },
          ],
          g: "Peito",
          ico: "barbell",
        },
        {
          id: "ub7",
          name: "Supino inclinado com halteres",
          rest: "2 min",
          cue: "Banco a 30°, halteres descem até a linha do peito, cotovelos a 45° do tronco.",
          w: [
            {
              s: 3,
              r: "10",
              rpe: 7,
            },
            {
              s: 3,
              r: "10",
              rpe: 8,
            },
            {
              s: 3,
              r: "8",
              rpe: 8,
            },
            {
              s: 2,
              r: "10",
              rpe: 6,
            },
          ],
          g: "Peito",
          ico: "dumbbell",
        },
        {
          id: "ub3",
          name: "Desenvolvimento na máquina",
          rest: "90 s",
          w: [
            {
              s: 3,
              r: "10",
              rpe: 7,
            },
            {
              s: 3,
              r: "10",
              rpe: 8,
            },
            {
              s: 3,
              r: "10",
              rpe: 8,
            },
            {
              s: 2,
              r: "10",
              rpe: 6,
            },
          ],
          g: "Ombros",
          ico: "machine",
        },
      ],
      acc: [
        {
          id: "ub8",
          name: "Crucifixo na polia (ou peck deck)",
          rest: "60 s",
          w: [
            {
              s: 3,
              r: "12",
              rpe: 8,
            },
            {
              s: 3,
              r: "15",
              rpe: 8,
            },
            {
              s: 3,
              r: "12",
              rpe: 8,
            },
            {
              s: 1,
              r: "12",
              rpe: 6,
            },
          ],
          g: "Peito",
          ico: "cable",
        },
        {
          id: "ub4",
          name: "Elevação lateral unilateral no cabo (comece pelo esquerdo)",
          rest: "45 s",
          uni: true,
          w: [
            {
              s: 3,
              r: "12–15 por braço",
              rpe: 8,
            },
            {
              s: 3,
              r: "12–15 por braço",
              rpe: 8,
            },
            {
              s: 3,
              r: "12 por braço",
              rpe: 9,
            },
            {
              s: 2,
              r: "12 por braço",
              rpe: 6,
            },
          ],
          g: "Ombros",
          ico: "cable",
        },
        {
          id: "ub6",
          name: "Tríceps na corda",
          rest: "60 s",
          w: [
            {
              s: 3,
              r: "12",
              rpe: 8,
            },
            {
              s: 3,
              r: "12",
              rpe: 8,
            },
            {
              s: 3,
              r: "10",
              rpe: 8,
            },
            {
              s: 2,
              r: "12",
              rpe: 6,
            },
          ],
          g: "Tríceps",
          ico: "cable",
        },
      ],
      warmup: [
        "3 min de remo ergômetro ou bike leve",
        "Rotação torácica deitado de lado: 8 por lado",
        "Band pull-apart com elástico: 15",
        "Rotação externa de ombro com elástico: 12 por lado",
        "Aproximação no 1º exercício: 50% × 8, depois 70% × 5",
      ],
      cooldown: [
        "10 min de cardio leve: esteira inclinada ou bike (zona 2)",
        "Alongamento de peitoral na porta: 30 s por lado",
        "Alongamento de dorsal segurando no rack: 30 s por lado",
        "Postura da criança: 45 s",
      ],
    },
    LB: {
      name: "Lower B",
      title: "Lower B: glúteo, posterior e panturrilha",
      kind: "lower",
      cns: "médio",
      main: [
        {
          id: "lb1",
          name: "Hip thrust com barra",
          rest: "2 min",
          pr: "hipthrust",
          cue: "Queixo para baixo, costelas fechadas, trave 1 s em cima apertando o glúteo.",
          w: [
            {
              s: 3,
              r: "10",
              rpe: 7,
            },
            {
              s: 4,
              r: "10",
              rpe: 7,
            },
            {
              s: 4,
              r: "8",
              rpe: 8,
            },
            {
              s: 2,
              r: "10",
              rpe: 6,
            },
          ],
          g: "Glúteo",
          ico: "barbell",
        },
        {
          id: "lb2",
          name: "Levantamento romeno com halteres (técnica)",
          rest: "2 min",
          pr: "rdl",
          cue: "RPE baixo de propósito: você está aprendendo o movimento. Quadril vai para trás, halteres rentes à coxa. Desconforto na lombar = pare e anote.",
          w: [
            {
              s: 3,
              r: "10",
              rpe: 6,
            },
            {
              s: 3,
              r: "10",
              rpe: 6,
            },
            {
              s: 3,
              r: "10",
              rpe: 7,
            },
            {
              s: 2,
              r: "10",
              rpe: 5,
            },
          ],
          g: "Posterior",
          ico: "dumbbell",
        },
      ],
      acc: [
        {
          id: "lb3",
          name: "Afundo búlgaro (esquerda primeiro)",
          rest: "90 s",
          uni: true,
          cue: "Série extra só da perna esquerda.",
          w: [
            {
              s: 3,
              r: "10 por perna",
              rpe: 7,
              xl: 1,
            },
            {
              s: 3,
              r: "10 por perna",
              rpe: 8,
              xl: 1,
            },
            {
              s: 3,
              r: "8 por perna",
              rpe: 8,
              xl: 1,
            },
            {
              s: 2,
              r: "10 por perna",
              rpe: 6,
            },
          ],
          g: "Glúteo",
          ico: "dumbbell",
        },
        {
          id: "lb4",
          name: "Cadeira flexora sentada",
          rest: "60 s",
          w: [
            {
              s: 3,
              r: "12",
              rpe: 8,
            },
            {
              s: 3,
              r: "12",
              rpe: 8,
            },
            {
              s: 4,
              r: "10",
              rpe: 8,
            },
            {
              s: 2,
              r: "12",
              rpe: 6,
            },
          ],
          g: "Posterior",
          ico: "machine",
        },
        {
          id: "lb5",
          name: "Panturrilha em pé",
          rest: "60 s",
          w: [
            {
              s: 3,
              r: "15",
              rpe: 8,
            },
            {
              s: 4,
              r: "15",
              rpe: 8,
            },
            {
              s: 4,
              r: "12",
              rpe: 8,
            },
            {
              s: 2,
              r: "15",
              rpe: 6,
            },
          ],
          g: "Panturrilha",
          ico: "machine",
        },
        {
          id: "lb7",
          name: "Abdominal bicicleta (rotação lenta)",
          rest: "45 s",
          cue: "Cotovelo vai em direção ao joelho oposto, sem puxar o pescoço. Devagar, 2 s por lado.",
          w: [
            {
              s: 3,
              r: "20 (10 por lado)",
              rpe: 7,
            },
            {
              s: 3,
              r: "24 (12 por lado)",
              rpe: 8,
            },
            {
              s: 3,
              r: "30 (15 por lado)",
              rpe: 8,
            },
            {
              s: 2,
              r: "20 (10 por lado)",
              rpe: 6,
            },
          ],
          g: "Abdômen",
          ico: "body",
        },
      ],
      warmup: [
        "3 min de bike leve",
        "90/90 de quadril: 5 por lado",
        "Ponte de glúteo: 12",
        "Mobilidade de tornozelo na parede: 8 por lado",
        "Aproximação no 1º exercício: barra vazia × 10, 50% × 5, 70% × 3",
      ],
      cooldown: [
        "5 min de caminhada leve",
        "Flexor de quadril meio-ajoelhado: 30 s por lado",
        "Posterior de coxa deitado com faixa: 30 s por lado",
        "Pombo no banco: 30 s por lado",
      ],
    },
  } as ProgramBase["templates"],
  rpeExplain:
    "RPE é a nota de esforço da série, de 1 a 10. RPE 7 quer dizer que sobraram 3 repetições no tanque; RPE 8, sobraram 2; RPE 6, sobraram 4. Se o dia está ruim, baixe a carga para acertar o RPE. Se está ótimo, suba.",
  prs: [
    {
      key: "squat",
      name: "Agachamento livre",
    },
    {
      key: "bench",
      name: "Supino reto",
    },
    {
      key: "ohp",
      name: "Desenvolvimento",
    },
    {
      key: "hipthrust",
      name: "Hip thrust",
    },
    {
      key: "pulldown",
      name: "Puxada frente",
    },
    {
      key: "rdl",
      name: "Romeno com halteres",
    },
  ],
  nutrition: {
    protein: 160,
    proteinRange: "150–175 g",
    kcal: "2.000 a 2.200 kcal por dia",
    kcalNote:
      "Déficit leve sobre a manutenção estimada (a balança indicou 2.195 kcal). Meta: perder 0,3 a 0,5 kg por semana. Perdendo mais rápido que isso, coma mais: o músculo vai junto.",
    water: 12,
    waterUnit: "copos de 250 ml (3 litros)",
    steps: "8 a 10 mil passos por dia",
    pre: "1h30 a 2h antes: carboidrato com proteína e pouca gordura. Exemplo: arroz ou pão com frango ou ovos, ou iogurte com aveia e banana. Se for treinar logo depois de acordar, uma banana e uma dose de whey 30 min antes já resolvem.",
    post: "Até 2h depois: 30 a 40 g de proteína com carboidrato. A refeição normal serve: arroz, feijão, frango ou carne e salada. Sem tempo, whey com fruta e pão. Não precisa ser shake na porta da academia.",
    always: [
      "Ovos",
      "Frango, peixe e carne magra",
      "Iogurte natural ou grego",
      "Arroz, feijão e aveia",
      "Frutas e legumes",
    ],
    rarely: [
      "Refrigerante e suco adoçado",
      "Fritura",
      "Doce industrializado",
      "Álcool (atenção nas festas de fim de ano)",
    ],
    targets: {
      kcal: 2100,
      kcalMin: 2000,
      kcalMax: 2200,
      p: 160,
      c: 215,
      g: 65,
    },
    stepsGoal: 9000,
    mealsNote:
      "Plano sugerido a partir da meta do bloco. Um nutricionista pode ajustar ao seu caso.",
    meals: [
      {
        id: "cafe",
        name: "Café da manhã",
        time: "07:00",
        opts: [
          {
            n: "Ovos, pão integral e banana",
            i: "3 ovos mexidos, 2 fatias de pão integral, 1 banana",
            kcal: 455,
            p: 26,
            c: 52,
            g: 17,
          },
          {
            n: "Iogurte, aveia e whey",
            i: "170 g de iogurte natural, 40 g de aveia, 30 g de whey, frutas vermelhas",
            kcal: 405,
            p: 35,
            c: 47,
            g: 9,
          },
          {
            n: "Tapioca com frango",
            i: "60 g de tapioca, 80 g de frango desfiado, 30 g de queijo branco, café com leite",
            kcal: 450,
            p: 36,
            c: 42,
            g: 14,
          },
        ],
      },
      {
        id: "almoco",
        name: "Almoço",
        time: "12:30",
        opts: [
          {
            n: "Arroz, feijão, frango e salada",
            i: "150 g de arroz, 100 g de feijão, 150 g de frango grelhado, salada com 1 colher de azeite",
            kcal: 605,
            p: 55,
            c: 56,
            g: 16,
          },
          {
            n: "Arroz, feijão e carne magra",
            i: "150 g de arroz, 100 g de feijão, 150 g de patinho, salada",
            kcal: 630,
            p: 51,
            c: 59,
            g: 18,
          },
          {
            n: "Batata, peixe e legumes",
            i: "250 g de batata, 180 g de tilápia, legumes com azeite",
            kcal: 565,
            p: 52,
            c: 53,
            g: 14,
          },
        ],
      },
      {
        id: "lanche",
        name: "Lanche",
        time: "16:30",
        opts: [
          {
            n: "Sanduíche de frango e fruta",
            i: "1 pão francês, 80 g de frango, 20 g de requeijão light, 1 maçã",
            kcal: 400,
            p: 31,
            c: 49,
            g: 8,
          },
          {
            n: "Whey, banana e aveia",
            i: "30 g de whey, 1 banana, 30 g de aveia, 15 g de pasta de amendoim",
            kcal: 425,
            p: 33,
            c: 52,
            g: 11,
          },
          {
            n: "Crepioca de queijo e fruta",
            i: "2 ovos, 30 g de tapioca, 30 g de queijo, 1 fruta",
            kcal: 380,
            p: 20,
            c: 37,
            g: 17,
          },
        ],
      },
      {
        id: "jantar",
        name: "Jantar",
        time: "20:00",
        opts: [
          {
            n: "Frango, mandioca e legumes",
            i: "150 g de frango, 150 g de mandioca, legumes, 1 colher de azeite",
            kcal: 600,
            p: 50,
            c: 63,
            g: 15,
          },
          {
            n: "Carne, arroz e brócolis",
            i: "120 g de patinho, 120 g de arroz, brócolis, fio de azeite",
            kcal: 500,
            p: 40,
            c: 40,
            g: 18,
          },
          {
            n: "Omelete com arroz e salada",
            i: "3 ovos + 2 claras, 100 g de arroz, salada com azeite",
            kcal: 490,
            p: 28,
            c: 33,
            g: 25,
          },
        ],
      },
    ],
  },
  recovery: {
    sleep: "7 a 9 horas por noite (mire em 8)",
    offDay:
      "Quinta e sexta são descanso ativo: 30 a 40 min de caminhada e uma das sequências abaixo, 10 a 15 min.",
    flows: [
      {
        name: "Quadril e lombar",
        min: 12,
        items: [
          "90/90 de quadril: 2 min",
          "Flexor de quadril meio-ajoelhado: 1 min por lado",
          "Gato-camelo: 10",
          "Ponte de glúteo: 2 × 15",
          "Perdigueiro (bird dog): 8 por lado",
        ],
      },
      {
        name: "Ombro e torácica",
        min: 12,
        items: [
          "Rotação torácica deitado de lado: 10 por lado",
          "Deslizamento na parede: 12",
          "Band pull-apart: 2 × 15",
          "Alongamento de peitoral na porta: 45 s por lado",
          "Pendurar na barra: 3 × 20 s",
        ],
      },
      {
        name: "Tornozelo e pernas",
        min: 10,
        items: [
          "Mobilidade de tornozelo na parede: 10 por lado",
          "Agachamento profundo segurando no rack: 3 × 30 s",
          "Alongamento de panturrilha: 45 s por lado",
          "Pombo no chão: 1 min por lado",
        ],
      },
    ],
    deload:
      "A semana 4 tem cerca de metade das séries da semana 3, com RPE 5 a 6. É nela que o corpo absorve o que você construiu nas três semanas anteriores: a fadiga baixa, as articulações respiram e a força aparece de novo. Faça todos os treinos, com a técnica de sempre, e saia da academia sentindo que daria para fazer mais. Não compense com cardio extra nem com séries a mais, e não aproveite para testar carga máxima. Se o Natal tirar um dia, tudo bem: não empilhe dois treinos no dia seguinte.",
  },
};
