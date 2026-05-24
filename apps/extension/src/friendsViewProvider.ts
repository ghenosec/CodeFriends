import * as vscode from 'vscode';
import { FriendRequestsResponse, FriendSummary, PublicUser } from '@codefriends/shared';
import { ApiClient } from './apiClient';
import { AuthService } from './authService';
import { SocketClient } from './socketClient';

interface ViewState {
  authenticated: boolean;
  loading: boolean;
  me: PublicUser | null;
  friends: FriendSummary[];
  requests: FriendRequestsResponse;
  error: string | null;
}

export class FriendsViewProvider implements vscode.WebviewViewProvider {
  static readonly viewType = 'codefriends.friendsView';

  private view: vscode.WebviewView | undefined;

  constructor(
    private readonly context: vscode.ExtensionContext,
    private readonly auth: AuthService,
    private readonly api: ApiClient,
    private readonly socket: SocketClient
  ) {
    this.auth.onDidChangeAuth(() => void this.refresh());
    this.socket.onRealtimeEvent(() => void this.refresh());
  }

  resolveWebviewView(webviewView: vscode.WebviewView): void {
    this.view = webviewView;
    webviewView.webview.options = {
      enableScripts: true,
      localResourceRoots: [this.context.extensionUri]
    };
    webviewView.webview.html = this.getHtml(webviewView.webview);

    webviewView.webview.onDidReceiveMessage(async (message: { type: string; value?: string; id?: string }) => {
      try {
        if (message.type === 'login') {
          await this.auth.loginWithGitHub();
        }

        if (message.type === 'refresh') {
          await this.refresh();
        }

        if (message.type === 'addFriend' && message.value) {
          await this.api.sendFriendRequest(message.value);
          vscode.window.showInformationMessage(`Solicitacao enviada para ${message.value}.`);
          await this.refresh();
        }

        if (message.type === 'acceptRequest' && message.id) {
          await this.api.acceptFriendRequest(message.id);
          await this.refresh();
        }

        if (message.type === 'rejectRequest' && message.id) {
          await this.api.rejectFriendRequest(message.id);
          await this.refresh();
        }
      } catch (error) {
        this.postState({
          authenticated: Boolean(await this.auth.getToken()),
          loading: false,
          me: null,
          friends: [],
          requests: { incoming: [], outgoing: [] },
          error: error instanceof Error ? error.message : 'Erro inesperado.'
        });
      }
    });

    void this.refresh();
  }

  async refresh(): Promise<void> {
    const authenticated = Boolean(await this.auth.getToken());

    if (!authenticated) {
      this.postState({
        authenticated: false,
        loading: false,
        me: null,
        friends: [],
        requests: { incoming: [], outgoing: [] },
        error: null
      });
      return;
    }

    this.postState({
      authenticated: true,
      loading: true,
      me: null,
      friends: [],
      requests: { incoming: [], outgoing: [] },
      error: null
    });

    try {
      await this.socket.connect();
      const [me, friends, requests] = await Promise.all([
        this.api.me(),
        this.api.listFriends(),
        this.api.listFriendRequests()
      ]);

      this.postState({
        authenticated: true,
        loading: false,
        me,
        friends,
        requests,
        error: null
      });
    } catch (error) {
      this.postState({
        authenticated: Boolean(await this.auth.getToken()),
        loading: false,
        me: null,
        friends: [],
        requests: { incoming: [], outgoing: [] },
        error: error instanceof Error ? error.message : 'Nao foi possivel carregar o CodeFriends.'
      });
    }
  }

  private postState(state: ViewState): void {
    this.view?.webview.postMessage({ type: 'state', state });
  }

  private getHtml(webview: vscode.Webview): string {
    const nonce = getNonce();

    return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src https: ${webview.cspSource}; style-src ${webview.cspSource} 'unsafe-inline'; script-src 'nonce-${nonce}';">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>CodeFriends</title>
  <style>
    :root {
      --cf-blue: #111827;
      --cf-purple: #7c3aed;
      --cf-green: #22c55e;
      --cf-gray: #8b949e;
      --cf-yellow: #f59e0b;
      --cf-border: color-mix(in srgb, var(--vscode-foreground) 16%, transparent);
    }

    * {
      box-sizing: border-box;
    }

    body {
      margin: 0;
      padding: 14px;
      color: var(--vscode-foreground);
      background: var(--vscode-sideBar-background);
      font-family: var(--vscode-font-family);
      font-size: var(--vscode-font-size);
    }

    button, input {
      font: inherit;
    }

    .top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      margin-bottom: 14px;
    }

    .brand {
      display: flex;
      align-items: center;
      gap: 9px;
      min-width: 0;
      font-weight: 700;
    }

    .brand-mark {
      display: grid;
      place-items: center;
      flex: 0 0 26px;
      width: 26px;
      height: 26px;
      border-radius: 7px;
      color: white;
      background: linear-gradient(135deg, var(--cf-blue), var(--cf-purple));
      font-size: 13px;
    }

    .icon-button {
      width: 28px;
      height: 28px;
      border: 1px solid var(--cf-border);
      border-radius: 6px;
      color: var(--vscode-button-foreground);
      background: var(--vscode-button-background);
      cursor: pointer;
    }

    .icon-button:hover {
      background: var(--vscode-button-hoverBackground);
    }

    .profile {
      display: flex;
      gap: 10px;
      align-items: center;
      padding: 10px 0 14px;
      border-bottom: 1px solid var(--cf-border);
      margin-bottom: 14px;
    }

    .avatar {
      flex: 0 0 36px;
      width: 36px;
      height: 36px;
      border-radius: 50%;
      background: var(--vscode-editorWidget-background);
      object-fit: cover;
    }

    .identity {
      min-width: 0;
    }

    .name {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      font-weight: 650;
    }

    .username, .activity, .meta, .empty {
      color: var(--vscode-descriptionForeground);
      font-size: 12px;
    }

    .section-title {
      margin: 16px 0 8px;
      color: var(--vscode-descriptionForeground);
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0;
      text-transform: uppercase;
    }

    .friend, .request {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 9px 0;
      border-bottom: 1px solid color-mix(in srgb, var(--vscode-foreground) 9%, transparent);
    }

    .friend-body, .request-body {
      min-width: 0;
      flex: 1;
    }

    .status-line {
      display: flex;
      align-items: center;
      gap: 6px;
      min-width: 0;
    }

    .dot {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      flex: 0 0 8px;
      background: var(--cf-gray);
    }

    .dot.online, .dot.coding {
      background: var(--cf-green);
    }

    .dot.debugging {
      background: var(--cf-purple);
    }

    .dot.idle, .dot.away {
      background: var(--cf-yellow);
    }

    .dot.offline {
      background: var(--cf-gray);
    }

    .add {
      display: flex;
      gap: 8px;
      margin: 10px 0 2px;
    }

    .add input {
      min-width: 0;
      flex: 1;
      height: 30px;
      border: 1px solid var(--vscode-input-border, transparent);
      border-radius: 6px;
      color: var(--vscode-input-foreground);
      background: var(--vscode-input-background);
      padding: 0 9px;
    }

    .primary, .ghost {
      height: 30px;
      border: 1px solid var(--cf-border);
      border-radius: 6px;
      cursor: pointer;
      padding: 0 10px;
    }

    .primary {
      color: var(--vscode-button-foreground);
      background: var(--vscode-button-background);
    }

    .primary:hover {
      background: var(--vscode-button-hoverBackground);
    }

    .ghost {
      color: var(--vscode-foreground);
      background: transparent;
    }

    .actions {
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
      justify-content: flex-end;
    }

    .error {
      margin: 10px 0;
      padding: 9px;
      border-left: 3px solid var(--vscode-errorForeground);
      color: var(--vscode-errorForeground);
      background: color-mix(in srgb, var(--vscode-errorForeground) 12%, transparent);
    }

    .loader {
      height: 3px;
      overflow: hidden;
      background: color-mix(in srgb, var(--cf-purple) 18%, transparent);
      border-radius: 999px;
      margin: 8px 0 12px;
    }

    .loader::after {
      content: '';
      display: block;
      width: 42%;
      height: 100%;
      background: var(--cf-purple);
      animation: slide 1s infinite ease-in-out;
      border-radius: inherit;
    }

    @keyframes slide {
      0% { transform: translateX(-105%); }
      100% { transform: translateX(250%); }
    }
  </style>
</head>
<body>
  <div class="top">
    <div class="brand"><span class="brand-mark">CF</span><span>CodeFriends</span></div>
    <button class="icon-button" id="refresh" title="Atualizar">↻</button>
  </div>
  <div id="app"></div>

  <script nonce="${nonce}">
    const vscode = acquireVsCodeApi();
    const app = document.getElementById('app');
    const refresh = document.getElementById('refresh');

    refresh.addEventListener('click', () => vscode.postMessage({ type: 'refresh' }));

    window.addEventListener('message', (event) => {
      if (event.data.type === 'state') {
        render(event.data.state);
      }
    });

    vscode.postMessage({ type: 'refresh' });

    function render(state) {
      if (!state.authenticated) {
        app.innerHTML = \`
          <div class="empty">Entre com GitHub para ver seus amigos e compartilhar presenca privada.</div>
          <div style="height: 10px"></div>
          <button class="primary" id="login">Login with GitHub</button>
        \`;
        document.getElementById('login').addEventListener('click', () => vscode.postMessage({ type: 'login' }));
        return;
      }

      app.innerHTML = \`
        \${state.loading ? '<div class="loader"></div>' : ''}
        \${state.error ? \`<div class="error">\${escapeHtml(state.error)}</div>\` : ''}
        \${state.me ? profile(state.me) : ''}
        <form class="add" id="add-form">
          <input id="username" placeholder="username do GitHub" autocomplete="off" />
          <button class="primary" title="Adicionar amigo">+</button>
        </form>
        <div class="section-title">Solicitacoes pendentes</div>
        <div>\${requests(state.requests.incoming)}</div>
        <div class="section-title">Amigos</div>
        <div>\${friends(state.friends)}</div>
      \`;

      const addForm = document.getElementById('add-form');
      addForm.addEventListener('submit', (event) => {
        event.preventDefault();
        const input = document.getElementById('username');
        const value = input.value.trim();
        if (value) {
          vscode.postMessage({ type: 'addFriend', value });
          input.value = '';
        }
      });

      for (const button of document.querySelectorAll('[data-accept]')) {
        button.addEventListener('click', () => vscode.postMessage({ type: 'acceptRequest', id: button.dataset.accept }));
      }

      for (const button of document.querySelectorAll('[data-reject]')) {
        button.addEventListener('click', () => vscode.postMessage({ type: 'rejectRequest', id: button.dataset.reject }));
      }
    }

    function profile(user) {
      return \`
        <div class="profile">
          \${avatar(user)}
          <div class="identity">
            <div class="name">\${escapeHtml(user.name || user.username)}</div>
            <div class="username">@\${escapeHtml(user.username)}</div>
          </div>
        </div>
      \`;
    }

    function friends(items) {
      if (!items.length) {
        return '<div class="empty">Nenhum amigo ainda.</div>';
      }

      return items.map((friend) => {
        const presence = friend.presence;
        const status = presence?.status || friend.status || 'offline';
        const activity = status === 'offline'
          ? (friend.offlineText || 'offline')
          : (presence?.activityText || 'Online');

        return \`
          <div class="friend">
            \${avatar(friend)}
            <div class="friend-body">
              <div class="status-line"><span class="dot \${status}"></span><span class="name">\${escapeHtml(friend.name || friend.username)}</span></div>
              <div class="username">@\${escapeHtml(friend.username)}</div>
              <div class="activity">\${escapeHtml(activity)}</div>
            </div>
          </div>
        \`;
      }).join('');
    }

    function requests(items) {
      if (!items.length) {
        return '<div class="empty">Nada pendente.</div>';
      }

      return items.map((request) => \`
        <div class="request">
          \${avatar(request.sender)}
          <div class="request-body">
            <div class="name">\${escapeHtml(request.sender.name || request.sender.username)}</div>
            <div class="username">@\${escapeHtml(request.sender.username)}</div>
          </div>
          <div class="actions">
            <button class="primary" data-accept="\${request.id}">Aceitar</button>
            <button class="ghost" data-reject="\${request.id}">Recusar</button>
          </div>
        </div>
      \`).join('');
    }

    function avatar(user) {
      if (user.avatarUrl) {
        return \`<img class="avatar" src="\${escapeAttribute(user.avatarUrl)}" alt="" />\`;
      }

      return '<div class="avatar"></div>';
    }

    function escapeHtml(value) {
      return String(value ?? '').replace(/[&<>"']/g, (char) => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#039;'
      }[char]));
    }

    function escapeAttribute(value) {
      return escapeHtml(value).replace(/"/g, '&quot;');
    }
  </script>
</body>
</html>`;
  }
}

function getNonce(): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let nonce = '';
  for (let i = 0; i < 32; i += 1) {
    nonce += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return nonce;
}
