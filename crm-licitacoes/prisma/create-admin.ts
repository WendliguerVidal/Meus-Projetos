import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

// Cria (ou atualiza a senha de) um administrador real em qualquer banco, inclusive
// produção — substitui o antigo fluxo de "db:deploy" que criava um admin com senha
// fixa documentada publicamente (ver histórico do README.md). Sempre pede os dados por
// variável de ambiente na hora de rodar, nunca hardcoded no código.
async function main() {
  const name = process.env.ADMIN_NAME;
  const email = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;

  if (!name || !email || !password) {
    console.error(
      "Defina ADMIN_NAME, ADMIN_EMAIL e ADMIN_PASSWORD antes de rodar. Exemplo:\n" +
        '  ADMIN_NAME="Seu Nome" ADMIN_EMAIL="voce@empresa.com" ADMIN_PASSWORD="uma-senha-forte" npm run db:create-admin'
    );
    process.exit(1);
  }
  if (password.length < 10) {
    console.error("ADMIN_PASSWORD deve ter pelo menos 10 caracteres.");
    process.exit(1);
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const user = await prisma.user.upsert({
    where: { email: email.toLowerCase() },
    update: { name, passwordHash, role: "ADMIN", active: true },
    create: { name, email: email.toLowerCase(), passwordHash, role: "ADMIN", allowedStates: "[]", active: true },
  });

  console.log(`Administrador pronto: ${user.email} (ADMIN, todos os estados).`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
