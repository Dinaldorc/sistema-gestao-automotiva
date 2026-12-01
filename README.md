# Sistema de Gestão Automotiva (SGA)

Controle de estoque, compras, vendas, clientes e parcelas para revendedoras de veículos.

O sistema roda no seu próprio computador com Windows. Não precisa de mensalidade nem de conta em outro serviço. A internet só é necessária para instalar e atualizar.

## Instalar

Você só faz isto uma vez.

1. **Instale o Node.js:** entre em [nodejs.org](https://nodejs.org), baixe a versão **LTS** e instale com as opções padrão.
2. **Baixe o sistema:** nesta página do GitHub, clique em **Code** e depois em **Download ZIP**.
3. **Extraia o ZIP:** clique nele com o botão direito e escolha **Extrair tudo**. Use uma pasta fixa, como `C:\SGA`, e não a pasta Downloads.
4. **Instale:** abra a pasta extraída e dê dois cliques em **`instalar.bat`**. Espere aparecer "Instalacao concluida!". Pode levar alguns minutos.

Se aparecer o aviso "O Windows protegeu o computador", clique em **Mais informações** e depois em **Executar assim mesmo**. Faça isso só se você baixou o sistema desta página.

O Windows pode esconder o final `.bat` dos arquivos. Nesse caso, eles aparecem apenas como `instalar`, `iniciar`, `backup` e `redefinir-senha`.

## Usar no dia a dia

1. Dê dois cliques em **`iniciar.bat`**. O navegador abre o sistema em <http://localhost:3000>.
2. **Deixe a janela preta aberta** enquanto usa o sistema. Para encerrar, feche essa janela.

**No primeiro acesso**, crie a sua conta. Ela será a de **administrador**. Depois, o cadastro é fechado e só um administrador pode criar contas, em **Vendedores → Novo Vendedor**. Para mudar o nome da revendedora, entre em **Configurações**.

O sistema só abre neste computador. Outros aparelhos da rede não conseguem acessá-lo.

## Fazer backup

> **Os dados ficam só neste computador.** Se ele quebrar ou for roubado e não houver backup em outro lugar, os dados serão perdidos.

1. Dê dois cliques em **`backup.bat`**. O sistema pode estar aberto.
2. A pasta `SGA-Backups` será aberta com o novo arquivo, que tem a data e a hora no nome.
3. **Copie esse arquivo para um pendrive ou para o Google Drive.**

Faça isso pelo menos uma vez por semana e sempre antes de atualizar. O arquivo contém dados dos seus clientes, então guarde-o em um lugar seguro.

### Restaurar um backup

Restaurar um backup **substitui todos os dados atuais**. Tudo o que foi cadastrado depois dele deixa de aparecer no sistema.

1. Feche a janela preta do sistema.
2. Aperte **Windows + R**, digite `%LOCALAPPDATA%` e aperte Enter.
3. Abra a pasta `SGA`. Se ela não existir (em um computador novo, por exemplo), crie uma pasta com esse nome.
4. Se houver arquivos na pasta `SGA`, **mova todos** para outra pasta e guarde-os até conferir a restauração.
5. Copie o arquivo de backup para a pasta `SGA` e mude o nome dele para `sga.db`. Se o Windows esconder o `.db` no final dos nomes, use apenas `sga`.
6. Abra o **`iniciar.bat`** e confira os dados.

Em um computador novo, siga antes as etapas de [Instalar](#instalar).

## Atualizar

Os dados ficam fora da pasta do sistema, então atualizar não os apaga.

1. Faça um backup.
2. Feche a janela preta do sistema.
3. Baixe o novo ZIP e extraia em uma **pasta nova**.
4. Na pasta nova, execute **`instalar.bat`** e depois **`iniciar.bat`**.
5. Confira se está tudo certo e só então apague a pasta antiga.

Depois de atualizar, não volte a usar a versão antiga. Ela pode não abrir os dados da versão nova.

## Resolver problemas

| Problema | O que fazer |
|---|---|
| Esqueci a senha | Dê dois cliques em `redefinir-senha.bat`, digite o e-mail da conta e escolha uma nova senha. |
| "O Node.js nao esta instalado" | Instale o Node.js. Se acabou de instalar, reinicie o computador. |
| "Outro programa está usando a porta 3000" | Feche o outro programa ou reinicie o computador. |
| O navegador não encontra a página | Confira se a janela preta está aberta. Se não estiver, abra o `iniciar.bat`. |
| A instalação falhou | Confira a internet, feche a janela preta do sistema e execute o `instalar.bat` de novo. |

Qualquer pessoa que use a mesma conta do Windows pode abrir os dados ou redefinir as senhas do sistema. **Proteja sua conta do Windows com senha.**

---

## Para desenvolvedores

Feito com Next.js 16 (App Router), React 19, Tailwind 4 e SQLite, usando o módulo `node:sqlite` do próprio Node (22.13 ou mais recente). Não há dependências nativas para compilar nem variáveis de ambiente obrigatórias.

```bash
npm install
npm run dev
```

**Atenção:** por padrão, o `npm run dev` usa o mesmo banco da instalação. Para usar um banco separado no desenvolvimento, crie um `.env.local` com:

```
SGA_DATA_DIR=./.dados-dev
```

O Next lê o `.env.local`, mas os scripts de backup e de redefinição de senha não. Para usá-los com esse banco, defina `SGA_DATA_DIR` no terminal.

| Caminho | Conteúdo |
|---|---|
| `src/lib/db/` | Conexão, transações, local do arquivo e migrations |
| `src/lib/sessao.ts` | Sessões de login; `exigirUsuario()` protege páginas e leituras |
| `src/lib/data.ts` | Leituras do banco |
| `src/lib/actions/` | Server Actions, que fazem as gravações |
| `scripts/` | Inicialização, backup e redefinição de senha |

- **Acesso aos dados:** o banco não tem RLS. Toda leitura deve usar `exigirUsuario()`, toda gravação deve usar `empresaDoUsuarioAtual()`, e as consultas devem filtrar por `empresa_id`. O `proxy.ts` só verifica se o cookie existe, então não protege os dados.
- **Mudanças no banco:** acrescente um item ao final de `MIGRATIONS`, em `src/lib/db/migrations.ts`, e nunca altere os que já foram publicados. As migrations são aplicadas quando o sistema abre o banco pela primeira vez após iniciar.
- **Transações:** a função passada para `transacao()` deve ser síncrona.
- **Rede:** o servidor só aceita conexões em `127.0.0.1`. Antes de liberar o acesso pela rede, configure HTTPS e ative `secure` no cookie de sessão.
