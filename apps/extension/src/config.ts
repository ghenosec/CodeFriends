import * as vscode from 'vscode';

export function getApiUrl(): string {
  return vscode.workspace.getConfiguration('codefriends').get<string>('apiUrl', 'http://localhost:3000').replace(/\/$/, '');
}
