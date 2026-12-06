# Contas do Finanças (Supabase)

As contas permitem que cada pessoa veja os mesmos dados no celular e no computador. Elas usam o plano gratuito do Supabase, que não pede cartão.

Enquanto `js/config.js` estiver vazio, o Finanças funciona como antes: sem contas, com os dados salvos só no navegador.

## Projeto em uso

- **Projeto:** `financas`, região South America (São Paulo), `sa-east-1`, no plano gratuito.
- **Endereço:** `https://geegqesvkoubqzuorsyy.supabase.co`, já preenchido em `js/config.js`, junto com a chave publicável.
- **Estado:** o `schema.sql` foi executado e o **Confirm email** está desligado. Os passos 1 a 4 abaixo só precisam ser repetidos ao criar um projeto novo.

## 1. Criar o projeto

1. Crie uma conta em supabase.com e clique em **New project**.
2. Dê um nome (por exemplo, `financas`), crie uma senha para o banco e guarde-a. Escolha a região **South America (São Paulo)**. A região não pode ser mudada depois.
3. Espere o projeto ficar pronto (cerca de dois minutos).

## 2. Criar as tabelas

1. No menu da esquerda, abra **SQL Editor** e clique em **New query**.
2. Cole todo o conteúdo de `supabase/schema.sql` e clique em **Run**.
3. O painel avisa que a consulta tem operações destrutivas. O aviso vem das linhas `drop ... if exists`, que num projeto novo não apagam nada; confirme em **Run query**.
4. A mensagem esperada é "Success. No rows returned".

## 3. Desligar a confirmação por e-mail

O cadastro usa só usuário e senha, sem e-mail.

1. Abra **Authentication** e, em **Configuration**, **Sign In / Providers**.
2. Em **User Signups**, desligue **Confirm email** e clique em **Save changes**.

**Allow new users to sign up** e o provedor **Email** precisam continuar ligados: são eles que permitem criar conta e entrar com senha.

## 4. Ligar o site ao projeto

1. Abra **Project Settings** e, depois, **API Keys**.
2. Copie a chave de **Publishable key** (começa com `sb_publishable_`). O endereço do projeto é `https://<id-do-projeto>.supabase.co`, com o id que aparece na barra de endereços do painel.
3. Coloque os dois em `js/config.js`:

```js
window.FINANCAS_CONFIG = {
  supabaseUrl: 'https://xxxxxxxx.supabase.co',
  supabaseKey: 'sb_publishable_...',
};
```

A chave publicável pode ficar no site: ela só permite o que as regras do banco deixam. A chave secreta (**Secret keys**, `sb_secret_...`) nunca vai para o site.

## 5. Tornar-se administrador

1. Abra o site e crie a sua conta.
2. No **SQL Editor**, rode, trocando `seu_usuario` pelo usuário que você criou:

```sql
update public.perfis set admin = true where usuario = 'seu_usuario';
```

3. Saia e entre de novo no site. A janela da conta (ícone com a sua inicial, no topo) passa a mostrar **Pedidos de nova senha**.

## Como funciona a nova senha

1. A pessoa clica em **Esqueci minha senha** e digita o usuário.
2. O pedido aparece para o administrador, com um ponto amarelo no ícone da conta.
3. O administrador clica em **Gerar senha** e entrega a senha temporária à pessoa.
4. Ao entrar com ela, o site pede uma senha nova.

Ninguém consegue ver a senha de outra pessoa: o banco guarda só o hash (bcrypt).

## Bom saber

- No plano gratuito, o Supabase pausa o projeto depois de 7 dias sem nenhum acesso. Se isso acontecer, abra o painel e clique em **Restore project**.
- O administrador do projeto tem acesso técnico aos dados guardados (tabela `dados`), mas não às senhas.
- Para apagar uma conta, use **Authentication > Users** e exclua o usuário. O perfil, os dados e os pedidos dele são apagados junto.
