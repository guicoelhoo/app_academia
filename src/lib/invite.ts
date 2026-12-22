// Convite por link: /convite/<código>. O código é sorteado no banco (my_invite) e viaja pelo
// cadastro até a confirmação do e-mail, que pode abrir em outro navegador.
const CODE = /^[0-9a-f]{32}$/;

/** O código, se tiver a forma certa; senão null. */
export const inviteCode = (v: unknown): string | null =>
  typeof v === "string" && CODE.test(v) ? v : null;

export const invitePath = (code: string) => `/convite/${code}`;

/** Tira o código de um caminho interno (o `de` do login). */
export const inviteFromPath = (path: unknown): string | null =>
  typeof path === "string" && path.startsWith("/convite/")
    ? inviteCode(path.slice("/convite/".length))
    : null;
