// Sintaxe antiga de propósito: precisa rodar até em versões velhas do Node para
// conseguir avisar que elas são velhas.
var partes = process.versions.node.split(".").map(Number);

if (partes[0] < 22 || (partes[0] === 22 && partes[1] < 13)) {
  console.error("\nO Node.js deste computador é antigo (versão " + process.versions.node + ").");
  console.error("Instale a versão LTS mais recente em https://nodejs.org e tente de novo.");
  process.exit(1);
}
