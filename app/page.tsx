import Image from "next/image";

// Página provisória da fase 1. É substituída pela tela Início na fase 5.
export default function Home() {
  return (
    <main className="mx-auto grid w-full max-w-[520px] flex-1 content-center gap-4 px-5 py-16">
      <Image src="/brand/brasa-horizontal.svg" alt="Brasa" width={220} height={56} priority />
      <p className="text-mute">
        O site novo está sendo montado. Enquanto isso, o treino continua no app antigo.
      </p>
    </main>
  );
}
