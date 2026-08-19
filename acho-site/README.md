# Achô! Marketplace

Site completo de vendas (loja + painel admin) conectado ao Supabase.

## Por que este projeto existe

O preview dentro do chat do Claude roda numa "caixinha" (iframe sandbox) que
bloqueia qualquer chamada de rede para fora — por isso ele nunca vai conseguir
falar com o Supabase de lá. Este projeto é o mesmo código, mas pronto para
rodar como um site de verdade, sem essa limitação.

## Testar no seu computador (opcional)

```bash
npm install
npm run dev
```

Abre em `http://localhost:5173`.

## Publicar de verdade (recomendado: Vercel)

1. Crie uma conta gratuita em https://vercel.com
2. Suba esta pasta para um repositório no GitHub (ou use `vercel` pela CLI:
   `npm i -g vercel` depois `vercel` dentro desta pasta e siga as instruções)
3. Na Vercel, clique em **Add New → Project**, selecione o repositório
4. Framework preset: **Vite** (a Vercel detecta sozinha)
5. Clique em **Deploy**

Em poucos minutos você recebe uma URL pública, tipo `acho-marketplace.vercel.app`.

### Alternativa: Netlify

1. Rode `npm run build` (gera a pasta `dist/`)
2. Entre em https://app.netlify.com/drop e arraste a pasta `dist` para lá
3. Pronto — já tem uma URL pública

## Onde ficam as credenciais do Supabase

As chaves já estão configuradas no topo do arquivo `src/App.jsx`:

```js
const SUPABASE_URL = "...";
const SUPABASE_ANON_KEY = "...";
```

Elas são a chave `anon`/`publishable`, que é feita para ser pública — a
segurança real vem das políticas de RLS (Row Level Security) configuradas no
banco (veja `supabase-setup.sql`).

## Acessando o painel administrativo

Não existe nenhum botão visível para o painel admin na loja. Para acessar,
abra o site publicado e adicione isso no final da URL:

```
#painel-vendedor
```

Exemplo: `https://acho-marketplace.vercel.app/#painel-vendedor`

Vai aparecer uma tela pedindo senha (padrão: `admin123` — troque essa senha
em `ADMIN_PASSWORD` no `src/App.jsx` antes de usar com clientes reais).

## Dois domínios separados (loja x admin)

Se quiser mesmo duas URLs diferentes (ex: `minhaloja.com` para clientes e
`admin.minhaloja.com` só para você), a forma mais simples é:

1. Fazer o deploy deste projeto duas vezes (dois projetos na Vercel, apontando
   pro mesmo repositório)
2. Em um deles, configurar o domínio principal (ex: `minhaloja.com`)
3. No outro, configurar um subdomínio (ex: `admin.minhaloja.com`) e, no
   `src/App.jsx`, forçar `view` inicial para `"admin"` nesse projeto

Peça ajuda ao Claude se quiser esse ajuste feito.

## Segurança (importante antes de operar com clientes reais)

O acesso ao painel admin hoje é só uma senha simples no front-end — suficiente
para uma demo, mas não para proteger vendas reais. O ideal antes de divulgar o
site é adicionar autenticação de verdade (Supabase Auth) e restringir as
políticas de escrita (insert/update/delete) das tabelas `products` a usuários
autenticados como administradores.
