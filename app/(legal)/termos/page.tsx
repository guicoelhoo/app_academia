import type { Metadata } from "next";

export const metadata: Metadata = { title: "Termos de uso" };

export default function Termos() {
  return (
    <>
      <h1>Termos de uso</h1>
      <p className="text-sm text-mute">Versão de dezembro de 2026</p>

      <h2>O que é o Brasa</h2>
      <p>
        Um app gratuito para registrar treinos, cargas, alimentação, peso e composição corporal,
        feito para uso pessoal entre amigos. Não há cobrança nem anúncios.
      </p>

      <h2>Não é orientação de saúde</h2>
      <p>
        O Brasa registra e mostra os seus números. Ele não substitui médico, nutricionista ou
        profissional de educação física. Metas sugeridas pelo app são só um ponto de partida: ajuste
        com quem acompanha você. Pare e procure ajuda se sentir dor.
      </p>

      <h2>Sua conta</h2>
      <ul>
        <li>Use dados verdadeiros e guarde sua senha. A conta é pessoal.</li>
        <li>Você pode excluir a conta quando quiser, em Perfil → Configurações.</li>
        <li>Contas usadas para atrapalhar o app ou outras pessoas podem ser removidas.</li>
      </ul>

      <h2>Publicações entre amigos</h2>
      <ul>
        <li>Publique só fotos suas, ou de quem concordou em aparecer.</li>
        <li>Quem publicou pode apagar a publicação e os comentários que estão nela.</li>
        <li>Conteúdo ofensivo ou ilegal pode ser removido, junto com a conta.</li>
      </ul>

      <h2>Disponibilidade</h2>
      <p>
        O app roda em serviços gratuitos e pode ficar fora do ar de vez em quando. Os registros
        feitos sem internet ficam no aparelho e sobem quando a conexão volta, mas guarde o que for
        importante para você.
      </p>

      <h2>Mudanças</h2>
      <p>
        Se estes termos mudarem de forma importante, o app avisa antes. Usar o app depois do aviso
        significa concordar com a nova versão.
      </p>
    </>
  );
}
