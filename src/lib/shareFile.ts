/**
 * Abre a folha de compartilhar do celular com um arquivo; onde o navegador não deixa, baixa. Chamar
 * direto do toque, com o arquivo já pronto: o iPhone recusa se houver espera no meio.
 */
export async function shareFile(blob: Blob, name: string): Promise<"shared" | "saved" | "cancel"> {
  const file = new File([blob], name, { type: blob.type });
  // No computador, "compartilhar" atrapalha: o que se espera é o download.
  const touch = matchMedia("(pointer: coarse)").matches;
  if (touch && navigator.canShare?.({ files: [file] })) {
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
