// Configuração das contas (Supabase). Veja o passo a passo em supabase/LEIA-ME.md.
//
// Com os dois campos vazios, o Finanças funciona sem contas, com os dados
// salvos só no navegador.
//
// A chave publicável (sb_publishable_...) pode ficar neste arquivo: ela é pública
// e só permite o que as regras do banco (supabase/schema.sql) deixam. A chave
// secreta (sb_secret_...) nunca entra no site.
window.FINANCAS_CONFIG = {
  supabaseUrl: 'https://geegqesvkoubqzuorsyy.supabase.co',
  supabaseKey: 'sb_publishable_-5dYXI2XL9Cs80mwuDgk8Q_sSpdNhV8',
};
