// Cria um usuário (o cadastro pelo app é fechado) e manda o e-mail para ele criar a senha.
// Uso: npm run user:create -- <email> <usuario> "<Nome completo>" [--local]
// Nenhuma senha passa por aqui: a pessoa define a própria pelo link do e-mail.
import { target } from "./lib/target";

const { args, admin } = target(process.argv.slice(2));
const [email, username, ...nameParts] = args;
const name = nameParts.join(" ").trim();
if (!email?.includes("@") || !/^[a-z0-9._]{3,30}$/.test(username ?? "") || !name) {
  console.error('Uso: npm run user:create -- <email> <usuario> "<Nome completo>" [--local]');
  process.exit(1);
}

const { data, error } = await admin.auth.admin.createUser({
  email,
  email_confirm: true,
  user_metadata: { name, username },
});
if (error) {
  console.error("Erro ao criar:", error.message);
  process.exit(1);
}
console.log(`Usuário criado: @${username} (${data.user.id})`);
console.log("Para definir a senha: abra o site → Esqueci minha senha → digite o usuário.");
