# CodeFriends

CodeFriends e uma extensão para VS Code que conecta seus amigos desenvolvedores em tempo real, permitindo visualizar quando estão online, offline e suas atividades de programação de forma segura e privada.

## Stack

- Extensão VS Code com TypeScript
- Backend NestJS
- Socket.IO para presença em tempo real
- Neon PostgreSQL
- Prisma ORM
- GitHub OAuth
- Webview lateral dentro do VS Code
- Npm workspaces
- Deploy preparado para Render ou Railway

## Estrutura

```text
codefriends/
  apps/
    api/          NestJS backend
    extension/    VS Code Extension
  packages/
    shared/       Tipos e helpers compartilhados
  README.md
  package.json
```


O MVP inclui autenticacao GitHub, perfis, solicitacoes de amizade, lista de amigos, status online/offline/idle/coding/debugging/away, presenca em tempo real via Socket.IO, Webview lateral e protecoes de privacidade para dados locais sensiveis.
