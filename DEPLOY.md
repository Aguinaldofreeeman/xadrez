# 🚀 Como publicar o Damas Online

O jogo tem **duas partes** que precisam ser publicadas separadamente:

| Parte | Tipo | Onde publicar |
|-------|------|---------------|
| **Cliente** (React/Vite) | Site estático | Vercel, Netlify, GitHub Pages |
| **Servidor** (Node + Socket.io) | Processo contínuo (WebSockets) | **Railway**, Render, Fly.io ou VPS |

> ⚠️ **Importante:** o servidor **não pode** ir para Vercel serverless — WebSockets exigem um processo sempre ativo. Por isso usamos Vercel (site) + Railway (servidor).

---

## Opção recomendada: Vercel + Railway (grátis para começar)

### 1. Preparar o código

✅ Já feito: o cliente lê `VITE_SERVER_URL` e o servidor lê `CORS_ORIGIN`.

Faça o build para conferir:
```bash
cd C:\Users\Admin\xadrez
pnpm build
```

### 2. Publicar o servidor no Railway

1. Crie conta em https://railway.app (pode usar GitHub)
2. **New Project → Deploy from GitHub repo**
   - Se o projeto ainda não está no GitHub, crie um repo e faça push:
   ```bash
   git init
   git add .
   git commit -m "first commit"
   git remote add origin https://github.com/SEU-USUARIO/damas-online.git
   git push -u origin main
   ```
3. No Railway, após importar o repo:
   - **Settings → Build & Deploy**
   - **Root Directory:** `packages/server`
   - **Build Command:** `pnpm install && pnpm build && pnpm db:push`
   - **Start Command:** `pnpm start`
4. **Settings → Variables**, adicione:
   ```
   PORT=3001
   NODE_ENV=production
   CORS_ORIGIN=https://SEU-SITE.vercel.app
   DATABASE_URL=file:/data/damas.db
   JWT_SECRET=troque-por-um-secret-forte
   ```
5. **Settings → Volumes → Add Volume**
   - Mount path: `/data` (necessário para o SQLite não ser apagado)
6. Railway gera uma URL tipo `https://damas-server.up.railway.app`
   - ⚠️ Railway exige **WebSocket** — funciona normalmente.

> 💡 Se não quiser lidar com volume, troque o SQLite por Postgres (Railway oferece com 1 clique). Nesse caso, mude o `provider` no `prisma/schema.prisma` para `postgresql` e a `DATABASE_URL` para a do Postgres.

### 3. Publicar o cliente na Vercel

1. Crie conta em https://vercel.com
2. **Add New → Project → Import Git Repository**
3. Configure:
   - **Root Directory:** `packages/client`
   - **Framework Preset:** Vite
   - **Build Command:** `pnpm build`
   - **Output Directory:** `dist`
4. **Environment Variables**:
   ```
   VITE_SERVER_URL=https://damas-server.up.railway.app
   ```
5. Deploy!

### 4. Volte ao Railway e atualize o CORS

Troque `CORS_ORIGIN` para a URL real da Vercel:
```
CORS_ORIGIN=https://damas-online.vercel.app
```
(se tiver várias origens, separe por vírgula)

✅ Pronto! Abra a URL da Vercel e jogue.

---

## Alternativa: tudo no Render

1. Crie conta em https://render.com
2. **Web Service → from GitHub**
   - Root Directory: `packages/server`
   - Build: `pnpm install && pnpm build && pnpm db:push`
   - Start: `pnpm start`
   - Variables: mesmas do Railway
   - ⚠️ Render free tier **não tem disco persistente** — use Postgres ou plano pago
3. **Static Site → from GitHub**
   - Root Directory: `packages/client`
   - Build: `pnpm build`
   - Publish: `dist`
   - Env: `VITE_SERVER_URL=https://seu-server.onrender.com`

---

## Alternativa: VPS (DigitalOcean, Contabo, etc.)

1. Alugue um VPS com Node 20+
2. Clone o repo e instale:
   ```bash
   git clone https://github.com/SEU-USUARIO/damas-online.git
   cd damas-online
   npm i -g pnpm
   pnpm install
   pnpm db:push
   pnpm build
   ```
3. Use `pm2` para manter o servidor ativo:
   ```bash
   npm i -g pm2
   pm2 start pnpm --name damas -- --dir packages/server start
   pm2 startup
   pm2 save
   ```
4. Configure Nginx como proxy reverso + HTTPS (Let's Encrypt):
   ```nginx
   server {
     listen 80;
     server_name seudominio.com;

     location / {
       root /caminho/damas-online/packages/client/dist;
       try_files $uri $uri/ /index.html;
     }

     location /socket.io {
       proxy_pass http://localhost:3001;
       proxy_http_version 1.1;
       proxy_set_header Upgrade $http_upgrade;
       proxy_set_header Connection "upgrade";
     }

     location /api {
       proxy_pass http://localhost:3001;
     }
   }
   ```
   Com isso, cliente e servidor ficam no **mesmo domínio** e `VITE_SERVER_URL` pode ficar vazio.

---

## Checklist antes de publicar

- [ ] `pnpm build` passa sem erros
- [ ] `pnpm test` passa (55 testes)
- [ ] `CORS_ORIGIN` no servidor = URL do cliente (sem barra no final)
- [ ] `VITE_SERVER_URL` no cliente = URL do servidor
- [ ] Banco com persistência (volume ou Postgres)
- [ ] `JWT_SECRET` trocado
- [ ] Testou criar sala com 4 abas/jogadores

## Solução de problemas

| Sintoma | Causa provável | Solução |
|---------|----------------|---------|
| Tela "Conectando..." forever | `VITE_SERVER_URL` errado | Confira a URL e o CORS |
| Erro de CORS no console | `CORS_ORIGIN` não bate com a URL | Atualize variável e reinicie o servidor |
| Sala some ao reiniciar | SQLite sem volume | Configure Volume ou Postgres |
| WebSocket falha | Proxy não suporta upgrade | Use Railway/Render ou configure Nginx |

---

## Resumo em 1 comando

```bash
# Cliente (Vercel)
VITE_SERVER_URL=https://SEU-SERVIDOR.railway.app pnpm build

# Servidor (Railway)
PORT=3001 CORS_ORIGIN=https://SEU-SITE.vercel.app DATABASE_URL=file:/data/damas.db pnpm build && pnpm db:push && pnpm start
```
