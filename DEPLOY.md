# 🚀 Como publicar o Damas Online

O jogo tem **duas partes**:

| Parte | Tipo | Onde publicar |
|-------|------|---------------|
| **Cliente** (React/Vite) | Site estático | **Vercel** (já publicado ✅) |
| **Servidor** (Node + Socket.io) | Processo contínuo | **Render Free** (grátis, sem cartão) |

> ⚠️ WebSockets não funcionam em Vercel serverless — por isso o servidor vai separado.

---

## 🐳 Se você criou o serviço como **Docker** no Render

O `render.yaml` só vale para serviços **Node**. Se o seu serviço está como **Docker**, é só dar push que o `Dockerfile` da raiz agora faz o build correto.

 Depois de dar push, confira no Render se o deploy **Build & Deploy** terminou com sucesso. Se ainda falhar, verifique as **Environment Variables** no painel do Render:

```
NODE_ENV=production
PORT=10000
CORS_ORIGIN=https://xadrez-aguinaldofreeman-6832s-projects.vercel.app
```

> 💡 Alternativa: apague o serviço Docker e crie de novo via **New → Blueprint** — o `render.yaml` já configura tudo como Node.

---

## ✅ Opção GRATUITA recomendada: Render Free

O Render oferece **750 horas/mês grátis**, sem cartão de crédito, com suporte nativo a WebSockets.

### Limitações (aceitáveis para esse jogo)
- Dorme após **15 min sem tráfego** e acorda em ~1 min (Socket.io reconecta sozinho)
- Sistema de arquivos ephemeral — mas o jogo **não usa banco em memória persistente**, então não importa
- Pode reiniciar a qualquer momento (salas ativas são perdidas, novas partidas funcionam)

### Passo a passo

1. Crie conta em **https://render.com** (pode entrar com GitHub — sem cartão)
2. **New → Blueprint**
3. Conecte ao repo `https://github.com/Aguinaldofreeeman/xadrez`
   - O `render.yaml` da raiz já está configurado ✅
4. Confira os dados e clique em **Apply**
5. O Render gera uma URL tipo:
   ```
   https://xadrez-server.onrender.com
   ```
6. Copie essa URL e vá na **Vercel → Projeto xadrez → Settings → Environment Variables**:
   ```
   VITE_SERVER_URL=https://xadrez-server.onrender.com
   ```
7. Vá em **Deployments →Redeploy** (ou dê um push no GitHub) para reconstruir com a variável
8. Volte no Render e ajuste `CORS_ORIGIN` para a URL final da Vercel (se different)
9. ✅ Pronto!

### Alternativa: criar manualmente (sem Blueprint)

- **New → Web Service → from GitHub**
- Root Directory: **deixe vazio** (raiz do repo)
- Runtime: **Node**
- Plan: **Free**
- Build Command:
  ```bash
  pnpm install --allow-build=esbuild --allow-build=@prisma/client --allow-build=@prisma/engines --allow-build=prisma && pnpm --filter @damas/shared build && pnpm --filter server build
  ```
- Start Command:
  ```bash
  node packages/server/dist/index.js
  ```
- Health Check Path: `/health`
- Variáveis:
  ```
  NODE_ENV=production
  CORS_ORIGIN=https://xadrez-aguinaldofreeman-6832s-projects.vercel.app
  JWT_SECRET=um-secret-qualquer
  ```

---

## Outras opções gratuitas

| Plataforma | Free tier | WebSocket | Observação |
|-----------|-----------|-----------|------------|
| **Render** | 750 h/mês, sem cartão | ✅ | Dorme após 15 min (acorda ~1 min) |
| **Koyeb** | 1 instância 512MB | ✅ | Dorme após 1h, acorda em segundos |
| **Fly.io** | $5/mês **com cartão** | ✅ | Não é "sem cartão" |
| **Railway** | $1/mês | ✅ | Pago (o que você descartou) |

Para Koyeb, use os mesmos comandos de build/start e:
```bash
koyeb app init xadrez-server \
  --git github.com/Aguinaldofreeeman/xadrez \
  --git-branch master \
  --ports 10000:http \
  --routes /:10000 \
  --env PORT=10000
```

---

## Checklist

- [x] Site no Vercel: `https://xadrez-aguinaldofreeman-6832s-projects.vercel.app`
- [ ] Servidor no Render (grátis)
- [ ] `VITE_SERVER_URL` configurada na Vercel
- [ ] `CORS_ORIGIN` no Render apontando para a Vercel
- [ ] Testar com 4 jogadores

## Solução de problemas

| Sintoma | Causa | Solução |
|---------|-------|---------|
| "Conectando..." para sempre | `VITE_SERVER_URL` vazia | Configure na Vercel e redeploy |
| Erro de CORS | URL da Vercel não bate | Atualize `CORS_ORIGIN` no Render |
| Primeira conexão demora ~1 min | Render acordando | Normal; Socket.io reconecta |
| Sala some | Render reiniciou | Normal no free tier; crie nova sala |
