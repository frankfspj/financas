# Finanças

Controle financeiro pessoal simples, bonito e privado. Informe o saldo do mês, registre cada gasto e acompanhe para onde vai o seu dinheiro — tudo direto no navegador. Com uma conta opcional (usuário e senha), os mesmos dados aparecem no celular e no computador.

**[Abrir o Finanças →](https://frankfspj.github.io/financas/)**

![Dashboard do Finanças](docs/dashboard.png)

## Funcionalidades

- **Saldo do mês e entradas extras** — defina quanto você tem para gastar e some freelas, reembolsos ou vendas que aparecerem no meio do mês.
- **Gastos por categoria** — Contas Fixas, Compras, Alimentação, Assinaturas, Compras Online, Veículo, Lazer, Transporte e Fatura do Cartão, com gráfico de rosca e legenda (cores validadas para daltonismo).
- **Dinheiro guardado** — registre quanto guardou ou resgatou; o valor sai (ou volta) do saldo disponível sem contar como gasto.
- **Metas de economia** — crie metas com valor e prazo (ex.: *Viagem, R$ 4.000 até junho*), vincule o que você guarda a elas e veja quanto falta e quanto guardar por mês.
- **Resumo do mês** — situação do orçamento, projeção até o fim do mês, quanto ainda pode gastar por dia, maiores gastos e dicas automáticas. Pode ser impresso ou salvo em PDF.
- **Histórico** — compare os últimos 6 ou 12 meses em um gráfico de barras por categoria e em uma tabela mês a mês.
- **Backup** — exporte todos os seus dados em um arquivo `.json` e importe de volta quando precisar.
- **Central de ajuda** — botão **Ajuda** no topo com o passo a passo de cada função: como começar, atribuir dinheiro a metas, fazer backup e mais.
- **Conta opcional** — crie um usuário e uma senha para ver os mesmos dados em qualquer aparelho. Quem esquecer a senha pede uma nova pelo nome de usuário.
- **Modo escuro** — segue o tema do sistema ou a sua escolha.
- **Responsivo** — funciona no computador e no celular.

| Histórico | Metas (modo escuro) |
|---|---|
| ![Histórico](docs/historico.png) | ![Metas no modo escuro](docs/metas-escuro.png) |

## Como usar

Escolha um dos dois jeitos. Nenhum precisa de instalação, e a conta é opcional.

### 1. Pelo link (mais fácil)

Acesse **https://frankfspj.github.io/financas/** e comece a usar. Na dúvida, clique em **Ajuda** no topo da página.

### 2. Baixar para o computador (funciona sem internet)

1. **[⬇ Baixar o Finanças (financas.zip)](https://github.com/frankfspj/financas/releases/latest/download/financas.zip)**
2. Clique com o botão direito no arquivo baixado → **Extrair tudo**. Deixe a pasta em um lugar fixo, como *Documentos*.
3. Abra a pasta e dê **dois cliques em `index.html`** — ele abre no seu navegador.

O ZIP traz só o necessário (`index.html`, `css/` e `js/`). Para ver o histórico de versões, acesse a página de [Releases](https://github.com/frankfspj/financas/releases).

> **Atenção:** sem conta, o link e a versão baixada guardam dados **separados**. Entre com a mesma conta nos dois, ou use o backup para levar os dados de um para o outro.

#### Atualizar a versão baixada

1. Na versão que você já usa, faça um **backup** (ícone de banco de dados → *Exportar backup*).
2. Baixe o `financas.zip` novo pelo mesmo link acima e extraia **no mesmo lugar**, substituindo a pasta antiga.
3. Abra o `index.html`. Se os dados não aparecerem, use *Importar backup*.

A versão em uso aparece no rodapé da página.

## Seus dados

- **Sem conta:** tudo fica salvo **apenas no seu navegador** (`localStorage`) e nada é enviado para nenhum servidor. Os dados não sincronizam entre aparelhos e são apagados se você limpar os dados de navegação.
- **Com conta:** os dados ficam também no Supabase (plano gratuito) e sincronizam entre os aparelhos em que você entrar. Cada conta só acessa os próprios dados. A senha é guardada apenas como hash e ninguém consegue vê-la. O administrador do projeto tem acesso técnico aos dados guardados.
- Ao criar a conta, os dados que já estavam no navegador vão junto.
- Em qualquer caso, **faça backup de vez em quando**: clique no ícone de banco de dados no topo da página → *Exportar backup*. Para restaurar (ou levar os dados para outro aparelho), use *Importar backup*.
- Um ponto amarelo aparece no ícone de backup quando você está há mais de 30 dias sem exportar.

## Estrutura

```
financas/
├── index.html          # estrutura da página e janelas (modais)
├── css/style.css       # visual, temas claro e escuro
├── js/app.js           # lógica, cálculos, gráficos e armazenamento
├── js/nuvem.js         # contas e sincronização (Supabase, sem bibliotecas)
├── js/config.js        # endereço e chave publicável do Supabase
├── js/vendor/          # Chart.js (incluído, para funcionar sem internet)
├── supabase/           # estrutura do banco (schema.sql) e passo a passo (LEIA-ME.md)
├── .github/workflows/  # monta o financas.zip automaticamente
└── docs/               # imagens deste README
```

Feito com HTML, CSS e JavaScript puros, mais [Chart.js](https://www.chartjs.org/) (licença MIT) para os gráficos. Não há etapa de build: basta editar os arquivos e recarregar a página.
