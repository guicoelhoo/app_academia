import { describe, expect, it } from "vitest";
import { candidates, parseReport } from "./scanReport";

// Texto no formato que o OCR devolve para cada bloco do relatório do Unique Health, com números
// inventados (a medição real fica fora do repositório). Contas fecham: 40,1 + 10,9 + 3,6 + 19,6 =
// 74,2 kg; 19,6 / 74,2 = 26,4 %; 74,2 − 19,6 = 54,6 kg.
const BLOCKS = {
  header: "03/11/2026 07:41:02",
  composition: `[5] Total Body Water(kg) 40.1 Standard(38.0~46.2)
@ Fat Mass(kg) 19.6 Overweight(7.4-14.8)
® Protein Mass(kg) 10.9 Standard(10.1-12.3)
[<] Minerals(kg) 3.6 Standard(3.5-4.3)`,
  weight: "Weight\n74.20kg",
  physical: `BMI Body Mass index) 18.5 = 25 23.5
Heart Rate(bpm) 55 80 100 71
BMR (Basal Metabolic Rate)(kcal) 1655 1925 1580
Obesity Level 3) 90 110 104`,
  muscle: `Muscle Mass(kg) 48.0 66.0 51.2
Skeletal Muscle Mass(kg) 28.4 34.8 30.5
Skeletal Muscle Ratio(%) 37.7 46.1 41.1`,
  fat: `Fat Ratio(%) 10 20 26.4
Subcutaneous Fat Mass(kg) 5.6 10.9 17.4
Subcutaneous Fat Ratio(%) 8.6 16.7 23.4
Visceral Fat 1 9 8
Fat- free Mass(kg) 48 60.1 54.6`,
  segFatL: `Left arm
Left Arm Fat Mass1.1kg
Fat standard ratio170.2%
Trunk
Trunk Fat Mass10.2kg
Left leg
Left Leg Fat Mass2.9kg`,
  segFatR: `Right arm
Right Arm Fat Mass1.0kg
Right leg
Right Leg Fat Mass2.8kg`,
  segMuscleL: `Left Arm Muscle Mass2.8kg
Trunk Muscle Mass24.1kg
Left leg Muscle Mass8.2kg`,
  segMuscleR: `Right Arm Muscle Mass2.9kg
Right Leg Muscle Mass8.4kg`,
};
const CELLS = {
  weight: "74.20",
  water: "40.1",
  fat: "19.6",
  protein: "10.9",
  mineral: "3.6",
  bmi: "23.5",
  bmr: "1580",
  muscle: "30.5",
  fatPct: "26.4",
  subcut: "17.4",
  visceral: "8",
  fatFree: "54.6",
};
const TODAY = "2026-12-07";

describe("leitura do relatório do Unique Health", () => {
  it("leitura limpa: tudo preenchido e nada para conferir", () => {
    const r = parseReport(BLOCKS, CELLS, TODAY);
    expect(r.date).toBe("2026-11-03");
    expect(r.scan).toMatchObject({
      weight: 74.2,
      water: 40.1,
      fat: 19.6,
      protein: 10.9,
      mineral: 3.6,
      bmi: 23.5,
      bmr: 1580,
      muscle: 30.5,
      fatPct: 26.4,
      subcut: 17.4,
      visceral: 8,
      fatFree: 54.6,
    });
    expect(r.scan.segments).toEqual({
      fat: { la: 1.1, ra: 1, tr: 10.2, ll: 2.9, rl: 2.8 },
      muscle: { la: 2.8, ra: 2.9, tr: 24.1, ll: 8.2, rl: 8.4 },
    });
    expect(r.review).toEqual([]);
  });

  it("rótulos parecidos não se confundem", () => {
    // Só os blocos: Fat Mass ≠ Subcutaneous Fat Mass, Skeletal ≠ Muscle Mass, Fat Ratio ≠ Subcutaneous.
    const r = parseReport(BLOCKS, {}, TODAY);
    expect(r.scan.fat).toBe(19.6);
    expect(r.scan.subcut).toBe(17.4);
    expect(r.scan.muscle).toBe(30.5);
    expect(r.scan.fatPct).toBe(26.4);
  });

  it("ponto decimal perdido volta pela faixa e pelas casas do relatório", () => {
    const r = parseReport(
      { ...BLOCKS, composition: BLOCKS.composition.replace("40.1", "401") },
      { ...CELLS, water: ["401", "40.1"], fatPct: "264", subcut: ["174", "17.4"] },
      TODAY,
    );
    expect(r.scan.water).toBe(40.1);
    expect(r.scan.fatPct).toBe(26.4);
    expect(r.scan.subcut).toBe(17.4);
    expect(r.review).not.toContain("water");
  });

  it("'10.9' lido '0.9': a conta do peso põe o 1 de volta, marcado para conferir", () => {
    const r = parseReport(
      { ...BLOCKS, composition: BLOCKS.composition.replace("10.9", "0.9") },
      { ...CELLS, protein: ["0.9", ""] },
      TODAY,
    );
    expect(r.scan.protein).toBe(10.9);
    expect(r.review).toContain("protein");
  });

  it("letras no lugar de dígitos ('10.lkg') são corrigidas", () => {
    const r = parseReport(
      { ...BLOCKS, segMuscleR: "Right Arm Muscle Mass2.9kg\nRight Leg Muscle Mass8.lkg" },
      CELLS,
      TODAY,
    );
    expect(r.scan.segments?.muscle?.rl).toBe(8.1);
  });

  it("conta que não fecha marca os campos envolvidos", () => {
    const r = parseReport(BLOCKS, { ...CELLS, water: "48.1" }, TODAY);
    expect(r.review).toEqual(expect.arrayContaining(["water", "protein", "mineral", "fat"]));
  });

  it("data no futuro ou ausente fica para a pessoa escolher", () => {
    expect(parseReport({ ...BLOCKS, header: "03/11/2027 07:41" }, CELLS, TODAY).date).toBeNull();
    const r = parseReport({ ...BLOCKS, header: "Guilherme" }, CELLS, TODAY);
    expect(r.date).toBeNull();
    expect(r.review).toContain("date");
  });

  it("campo ilegível fica vazio e marcado", () => {
    const r = parseReport(
      { ...BLOCKS, fat: BLOCKS.fat.replace("Visceral Fat 1 9 8", "Visc ~ —") },
      { ...CELLS, visceral: "" },
      TODAY,
    );
    expect(r.scan.visceral).toBeUndefined();
    expect(r.review).toContain("visceral");
  });
});

describe("candidatos de um número lido", () => {
  const kg = { lo: 10, hi: 120, dec: 1 as const };
  it("com ponto vale como está; sem ponto tenta as casas do relatório", () => {
    expect(candidates("43.5", kg)).toEqual([43.5]);
    expect(candidates("435", kg)).toEqual([43.5]);
    expect(candidates("43", kg)).toEqual([43]);
    expect(candidates("4.35", kg)).toEqual([]);
    expect(candidates("", kg)).toEqual([]);
    expect(candidates("1..2", kg)).toEqual([]);
  });
});
