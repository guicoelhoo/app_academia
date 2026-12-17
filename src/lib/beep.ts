// Aviso sonoro do fim do descanso. O iPhone não deixa um app web vibrar, então o som é o único
// sinal lá. O navegador só libera áudio a partir de um toque: unlockSound() é chamado ao marcar a
// série, e beep() toca depois, quando o tempo acaba (com o app aberto na tela).
let ctx: AudioContext | null = null;

export function unlockSound() {
  try {
    ctx ??= new AudioContext();
    // "transient": abaixa a música por um instante em vez de parar (Safari 16.4+).
    const session = (navigator as unknown as { audioSession?: { type: string } }).audioSession;
    if (session) session.type = "transient";
    if (ctx.state !== "running") void ctx.resume().catch(() => {});
  } catch {
    // sem áudio neste navegador: o aviso continua na tela
  }
}

export function beep() {
  if (!ctx || ctx.state !== "running") return;
  const t0 = ctx.currentTime;
  for (const [at, hz] of [
    [0, 880],
    [0.18, 880],
    [0.36, 1175],
  ]) {
    const osc = ctx.createOscillator(),
      gain = ctx.createGain();
    osc.frequency.value = hz;
    gain.gain.setValueAtTime(0.0001, t0 + at);
    gain.gain.exponentialRampToValueAtTime(0.5, t0 + at + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + at + 0.15);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t0 + at);
    osc.stop(t0 + at + 0.16);
  }
}
