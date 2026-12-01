// Compartilhado entre o sistema (Next) e os scripts de linha de comando.
import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";

export const TAMANHO_MINIMO_SENHA = 6;

const TAMANHO_HASH = 64;
const OPCOES = { N: 2 ** 16, r: 8, p: 1, maxmem: 128 * 1024 * 1024 };

/**
 * @param {string} senha
 * @param {Buffer} sal
 * @returns {Promise<Buffer>}
 */
function derivar(senha, sal) {
  return new Promise((resolve, reject) => {
    scrypt(senha.normalize("NFKC"), sal, TAMANHO_HASH, OPCOES, (erro, chave) =>
      erro ? reject(erro) : resolve(chave),
    );
  });
}

/**
 * @param {string} senha
 * @returns {Promise<string>}
 */
export async function gerarHashSenha(senha) {
  const sal = randomBytes(16);
  const chave = await derivar(senha, sal);
  return `${sal.toString("hex")}:${chave.toString("hex")}`;
}

/**
 * Sem hash salvo (e-mail inexistente) faz o mesmo cálculo, para o tempo de
 * resposta não revelar quais e-mails têm conta.
 * @param {string} senha
 * @param {string | null} hashSalvo
 * @returns {Promise<boolean>}
 */
export async function conferirSenha(senha, hashSalvo) {
  const [sal, esperado] = (hashSalvo ?? "").split(":");
  if (!sal || !esperado) {
    await derivar(senha, randomBytes(16));
    return false;
  }
  const chave = await derivar(senha, Buffer.from(sal, "hex"));
  const chaveEsperada = Buffer.from(esperado, "hex");
  return chave.length === chaveEsperada.length && timingSafeEqual(chave, chaveEsperada);
}
