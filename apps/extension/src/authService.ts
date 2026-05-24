import * as vscode from 'vscode';
import { getApiUrl } from './config';

const TOKEN_KEY = 'codefriends.jwt';

export class AuthService {
  private readonly onDidChangeAuthEmitter = new vscode.EventEmitter<void>();
  readonly onDidChangeAuth = this.onDidChangeAuthEmitter.event;

  constructor(private readonly context: vscode.ExtensionContext) {}

  async getToken(): Promise<string | undefined> {
    return this.context.secrets.get(TOKEN_KEY);
  }

  async setToken(token: string): Promise<void> {
    await this.context.secrets.store(TOKEN_KEY, token);
    this.onDidChangeAuthEmitter.fire();
  }

  async clearToken(): Promise<void> {
    await this.context.secrets.delete(TOKEN_KEY);
    this.onDidChangeAuthEmitter.fire();
  }

  async loginWithGitHub(): Promise<void> {
    const loginUrl = vscode.Uri.parse(`${getApiUrl()}/auth/github`);
    await vscode.env.openExternal(loginUrl);
    vscode.window.showInformationMessage('Conclua o login no GitHub. O CodeFriends voltara para o VS Code automaticamente.');
  }

  async handleUri(uri: vscode.Uri): Promise<void> {
    const params = new URLSearchParams(uri.query);
    const token = params.get('token');

    if (!token) {
      vscode.window.showErrorMessage('Nao foi possivel concluir o login do CodeFriends: token ausente.');
      return;
    }

    await this.setToken(token);
    vscode.window.showInformationMessage('Login no CodeFriends concluido.');
  }
}
