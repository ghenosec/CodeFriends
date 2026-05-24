import * as vscode from 'vscode';
import { PresenceStatus } from '@codefriends/shared';

const statusLabels: Record<PresenceStatus, string> = {
  online: 'Online',
  away: 'Ausente',
  offline: 'Offline',
  coding: 'Codando',
  debugging: 'Debugando',
  idle: 'Idle'
};

const statusColors: Partial<Record<PresenceStatus, string>> = {
  online: '#22c55e',
  coding: '#22c55e',
  debugging: '#a855f7',
  idle: '#f59e0b',
  away: '#f59e0b',
  offline: '#9ca3af'
};

export class CodeFriendsStatusBar {
  private readonly item = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left, 80);

  constructor(context: vscode.ExtensionContext) {
    this.item.command = 'codefriends.setStatus';
    this.item.name = 'CodeFriends';
    context.subscriptions.push(this.item);
    this.setStatus('offline');
    this.item.show();
  }

  setStatus(status: PresenceStatus): void {
    this.item.text = `$(circle-filled) CodeFriends: ${statusLabels[status]}`;
    this.item.tooltip = 'CodeFriends: alterar status';
    this.item.color = statusColors[status];
  }
}
