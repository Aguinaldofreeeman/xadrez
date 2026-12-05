# 🎯 Damas Online - Duplas (Regras Brasileiras)

Jogo de damas online para **duplas (2v2)** com **regras brasileiras oficiais**, jogável em tempo real via WebSockets.

## ✨ Funcionalidades

- **Tabuleiro 8×8 em Canvas** com animações suaves (Framer Motion)
- **Dois modos**: escolha na criação da sala
  - ⚔️ **1x1** — duelo tradicional, 2 jogadores (1 por cor)
  - 👥 **2x2** — duplas, 4 jogadores (2 por time)
- **Alternância de turnos dentro do time** (no 2x2) antes de passar a vez ao adversário
- **Regras brasileiras completas**:
  - Tabuleiro 8×8, 12 peças por lado
  - Peça comum move/captura 1 casa diagonal
  - **Dama move/captura apenas 1 casa** (diferente da internacional, onde "voa")
  - Captura obrigatória com prioridade: maior quantidade > dama
  - Captura múltipla sequencial (não pode recapturar mesma peça)
  - Promoção na última fileira (encerra a captura)
  - Vitória por captura total ou bloqueio
  - Empate por 3 repetições ou 20 lances só com damas
- **Salas com código de 6 caracteres**
- **Chat em tempo real**
- **Ofertas de empate e desistência**
- **Interface responsiva** (mobile e desktop)
- **SQLite** para histórico e estatísticas (Prisma)

## 🏗️ Arquitetura (Monorepo pnpm)

```
packages/
├── shared/   # Tipos, constantes, lógica do jogo (testável isoladamente)
├── server/   # Node.js + Express + Socket.io + Prisma
└── client/   # React 18 + TypeScript + Vite + Tailwind + Canvas
```

## 🚀 Como executar

### Pré-requisitos
- Node.js >= 20
- pnpm >= 12

### Instalação
```bash
pnpm install
```

### Banco de dados
```bash
pnpm db:push
```

### Desenvolvimento
```bash
pnpm dev
# Servidor: http://localhost:3001
# Cliente:  http://localhost:5173
```

### Build de produção
```bash
pnpm build
```

### Testes
```bash
pnpm test
# 55 testes da lógica de jogo
```

### Publicar online 🌐
Veja o guia completo em **[DEPLOY.md](DEPLOY.md)** (Vercel + Railway).

## 🎮 Como jogar

1. Abra o app, escolha **1x1** ou **2x2** e digite seu nome
2. **Criar Sala** → compartilhe o código de 6 caracteres
3. Outros 3 jogadores entram com o código
4. Todos clicam em **Pronto**
5. O host clica em **Iniciar Partida**
6. Time A (pretas) começa. Os 2 jogadores do time alternam lances
7. Clique na peça, depois na casa de destino (verde = movimento, vermelho = captura)

## 📁 Estrutura de arquivos principais

| Arquivo | Descrição |
|---------|-----------|
| `packages/shared/src/logic/gameEngine.ts` | Motor do jogo, turnos, vitória |
| `packages/shared/src/logic/moves.ts` | Geração de movimentos e capturas |
| `packages/shared/src/logic/capture.ts` | Validação e prioridades de captura |
| `packages/shared/src/logic/winConditions.ts` | Vitória e empate |
| `packages/server/src/index.ts` | Servidor Socket.io, todos os eventos |
| `packages/server/src/rooms/RoomManager.ts` | Gerenciamento de salas |
| `packages/client/src/components/board/Board.tsx` | Tabuleiro Canvas |
| `packages/client/src/hooks/useGame.ts` | Estado do jogo no cliente |

## 🔧 Variáveis de ambiente

Crie `packages/server/.env`:
```env
PORT=3001
NODE_ENV=development
CORS_ORIGIN=http://localhost:5173
DATABASE_URL="file:./dev.db"
JWT_SECRET=seu-secret-aqui
```

## 📝 Licença

MIT
