import * as vscode from 'vscode';
import { PresenceStatus } from '@codefriends/shared';
import { ApiClient } from './apiClient';
import { AuthService } from './authService';
import { FriendsViewProvider } from './friendsViewProvider';
import { PresenceTracker } from './presenceTracker';
import { SocketClient } from './socketClient';
import { CodeFriendsStatusBar } from './statusBar';

let presenceTracker: PresenceTracker | undefined;

export function activate(context: vscode.ExtensionContext): void {
  const auth = new AuthService(context);
  const api = new ApiClient(auth);
  const socket = new SocketClient(auth);
  const statusBar = new CodeFriendsStatusBar(context);
  const friendsViewProvider = new FriendsViewProvider(context, auth, api, socket);
  presenceTracker = new PresenceTracker(socket, statusBar);

  context.subscriptions.push(
    vscode.window.registerUriHandler({
      handleUri: (uri) => auth.handleUri(uri)
    }),
    vscode.window.registerWebviewViewProvider(FriendsViewProvider.viewType, friendsViewProvider),
    vscode.commands.registerCommand('codefriends.login', () => auth.loginWithGitHub()),
    vscode.commands.registerCommand('codefriends.openFriendsPanel', () => {
      void vscode.commands.executeCommand('workbench.view.extension.codefriends');
    }),
    vscode.commands.registerCommand('codefriends.addFriend', async () => {
      const username = await vscode.window.showInputBox({
        title: 'CodeFriends: Add Friend',
        prompt: 'Digite o username do GitHub',
        ignoreFocusOut: true,
        validateInput: (value) => value.trim().length < 2 ? 'Digite pelo menos 2 caracteres.' : null
      });

      if (!username) {
        return;
      }

      try {
        await api.sendFriendRequest(username.trim());
        vscode.window.showInformationMessage(`Solicitacao enviada para ${username.trim()}.`);
        await friendsViewProvider.refresh();
      } catch (error) {
        vscode.window.showErrorMessage(error instanceof Error ? error.message : 'Nao foi possivel adicionar amigo.');
      }
    }),
    vscode.commands.registerCommand('codefriends.setStatus', async () => {
      const items: Array<{ label: string; status: PresenceStatus; description: string }> = [
        { label: 'Online', status: 'online', description: 'Disponivel' },
        { label: 'Ausente', status: 'away', description: 'Sem atividade recente' },
        { label: 'Codando', status: 'coding', description: 'Compartilhar atividade generica de edicao' },
        { label: 'Debugando', status: 'debugging', description: 'Compartilhar atividade generica de debug' },
        { label: 'Idle', status: 'idle', description: 'Marcar como inativo' },
        { label: 'Offline', status: 'offline', description: 'Nao compartilhar presenca online' }
      ];
      const selected = await vscode.window.showQuickPick(items, {
        title: 'CodeFriends: Set Status'
      });

      if (selected) {
        await presenceTracker?.setManualStatus(selected.status);
      }
    })
  );

  auth.onDidChangeAuth(() => {
    void socket.connect();
    void friendsViewProvider.refresh();
  });

  presenceTracker.start(context);
  void socket.connect();
}

export function deactivate(): void {
  presenceTracker?.dispose();
}
