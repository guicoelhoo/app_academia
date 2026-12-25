import type { Metadata } from "next";

export const metadata: Metadata = { title: "Política de privacidade" };

export default function Privacidade() {
  return (
    <>
      <h1>Política de privacidade</h1>
      <p className="text-sm text-mute">
        Versão de dezembro de 2026 · conforme a LGPD (Lei 13.709/2018)
      </p>

      <h2>O que guardamos</h2>
      <ul>
        <li>
          Conta: nome, usuário, e-mail e senha (a senha é guardada cifrada; ninguém consegue lê-la).
        </li>
        <li>
          Se você entrar com o Google: ele nos passa seu nome, seu e-mail e o endereço da sua foto
          (a foto não é usada). O Brasa não vê sua senha nem mais nada da sua conta Google.
        </li>
        <li>Foto de perfil, se você enviar, e o que você publicar para os amigos.</li>
        <li>Treinos, cargas, refeições, água, passos, recordes, vitórias e check-ins.</li>
        <li>
          <b>Dados de saúde</b>: peso e composição corporal (bioimpedância). A LGPD trata esses
          dados como sensíveis; eles só são usados com o seu consentimento, dado no cadastro.
        </li>
      </ul>

      <h2>Para que usamos</h2>
      <p>
        Só para o app funcionar para você: mostrar seus treinos, metas e evolução. Não vendemos, não
        compartilhamos com terceiros e não usamos para publicidade.
      </p>

      <h2>Quem vê</h2>
      <p>
        Só você, menos o que você escolhe mostrar aos amigos (abaixo). Cada conta enxerga apenas os
        próprios dados, regra aplicada no próprio banco de dados.
      </p>
      <p>
        <b>Ranking entre amigos</b> (opcional, desligado no começo): quando você participa, os
        amigos que você aceitou e que também participam veem seu nome, seu @usuário e quantos dias
        você treinou. Cargas, peso, composição corporal e comida nunca são mostrados. Quem você
        adiciona pelo @ vê seu nome no pedido; você só vê o nome da pessoa depois que ela aceita.
        Sair do ranking para de mostrar sua contagem na hora, e desfazer uma amizade vale para os
        dois lados.
      </p>
      <p>
        <b>Meta do mês em conjunto</b> (opcional, desligada no começo e separada do ranking): quando
        você escolhe uma meta, os amigos que você aceitou e que também participam veem seu nome, seu
        @usuário, sua meta, quantos dias você treinou no mês e em que dias da semana atual. Não veem
        qual foi o treino. Sair da meta para de mostrar tudo isso na hora.
      </p>
      <p>
        <b>Convite por link</b>: quem abre o link que você mandou vê seu primeiro nome e seu
        @usuário e, se aceitar, vira seu amigo na hora. O link vale por 14 dias, para até 20
        pessoas, e você pode trocá-lo quando quiser: o antigo para de funcionar.
      </p>

      <p>
        <b>Publicações</b>: só vai para os amigos o que você publica, com a foto, a legenda e, se
        quiser, o nome e a duração do treino do dia. Veem os amigos que você aceitou; eles também
        veem sua foto de perfil, as reações e os comentários. O local e os outros dados escondidos
        no arquivo da foto são retirados antes do envio. Você apaga a publicação quando quiser, e
        desfazer a amizade fecha o acesso na hora.
      </p>

      <h2>Onde ficam</h2>
      <p>
        No Supabase (banco de dados, login e fotos) e na Vercel (hospedagem do site), serviços que
        protegem os dados com conexão cifrada. Uma cópia fica no seu aparelho para o app funcionar
        sem internet; ela é apagada quando você sai da conta.
      </p>
      <p>
        <b>Cópias de segurança</b>: uma vez por semana, uma cópia do banco e das fotos é guardada em
        área privada no GitHub, para recuperar os dados se algo der errado. O banco fica até 90 dias
        e as fotos, até 28; depois a cópia é apagada sozinha.
      </p>
      <p>
        <b>Erros do app</b>: quando uma tela quebra, guardamos a mensagem do erro, a tela e o modelo
        do navegador por até 90 dias. Não vai seu nome nem o que você anotou.
      </p>

      <h2>Seus direitos</h2>
      <ul>
        <li>Ver e corrigir seus dados no próprio app.</li>
        <li>
          Levar seus dados com você: Perfil → Configurações → Exportar meus dados gera uma planilha.
        </li>
        <li>
          Excluir a conta e tudo o que é dela, a qualquer momento, em Perfil → Configurações →
          Excluir minha conta. A exclusão é imediata e não dá para desfazer. Nas cópias de
          segurança, os dados somem em até 90 dias.
        </li>
        <li>Retirar o consentimento: basta excluir a conta.</li>
      </ul>

      <h2>Dúvidas</h2>
      <p>Fale com quem convidou você para o Brasa ou com o responsável pelo app.</p>
    </>
  );
}
