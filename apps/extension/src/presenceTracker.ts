import * as vscode from 'vscode';
import { ActivityType, PresencePayload, PresenceStatus, toActivityText } from '@codefriends/shared';
import { SocketClient } from './socketClient';
import { CodeFriendsStatusBar } from './statusBar';

const PING_INTERVAL_MS = 30_000;
const IDLE_AFTER_MS = 10 * 60_000;

export class PresenceTracker {
  private readonly disposables: vscode.Disposable[] = [];
  private timer: NodeJS.Timeout | undefined;
  private debugSessionCount = 0;
  private lastActivityAt = Date.now();
  private manualStatus: PresenceStatus | undefined;
  private lastPayload: PresencePayload | undefined;

  constructor(
    private readonly socket: SocketClient,
    private readonly statusBar: CodeFriendsStatusBar
  ) {}

  start(context: vscode.ExtensionContext): void {
    this.disposables.push(
      vscode.window.onDidChangeActiveTextEditor(() => this.touchAndSend()),
      vscode.workspace.onDidChangeTextDocument(() => this.touchAndSend()),
      vscode.window.onDidChangeWindowState((state) => {
        if (state.focused) {
          this.touchAndSend();
        }
      }),
      vscode.debug.onDidStartDebugSession(() => {
        this.debugSessionCount += 1;
        this.touchAndSend();
      }),
      vscode.debug.onDidTerminateDebugSession(() => {
        this.debugSessionCount = Math.max(0, this.debugSessionCount - 1);
        this.touchAndSend();
      })
    );

    for (const disposable of this.disposables) {
      context.subscriptions.push(disposable);
    }

    this.timer = setInterval(() => {
      void this.sendPresence();
    }, PING_INTERVAL_MS);

    this.touchAndSend();
  }

  async setManualStatus(status: PresenceStatus): Promise<void> {
    this.manualStatus = status;
    if (status !== 'idle') {
      this.lastActivityAt = Date.now();
    }
    await this.sendPresence();
  }

  dispose(): void {
    if (this.timer) {
      clearInterval(this.timer);
    }

    for (const disposable of this.disposables) {
      disposable.dispose();
    }

    this.socket.markOffline();
  }

  private touchAndSend(): void {
    this.lastActivityAt = Date.now();
    void this.sendPresence();
  }

  private async sendPresence(): Promise<void> {
    const payload = this.buildPayload();
    this.lastPayload = payload;
    this.statusBar.setStatus(payload.status);
    await this.socket.updatePresence(payload);
  }

  private buildPayload(): PresencePayload {
    const idleMinutes = Math.floor((Date.now() - this.lastActivityAt) / 60_000);
    const activeEditor = vscode.window.activeTextEditor;
    const language = activeEditor?.document.languageId ?? null;
    const autoIdle = idleMinutes >= IDLE_AFTER_MS / 60_000;
    const isDebugging = this.manualStatus === 'debugging' || this.debugSessionCount > 0;
    const isIdle = this.manualStatus === 'idle' || autoIdle;
    const status = this.resolveStatus(language, isDebugging, isIdle);
    const activityType = this.resolveActivityType(language, isDebugging, isIdle);

    if (status === 'offline') {
      return {
        status: 'offline',
        activityType: 'none',
        activityText: null,
        language: null,
        isDebugging: false,
        isIdle: false
      };
    }

    return {
      status,
      activityType,
      activityText: toActivityText({
        language,
        isDebugging,
        isIdle,
        idleMinutes: Math.max(1, idleMinutes)
      }),
      language,
      isDebugging,
      isIdle
    };
  }

  private resolveStatus(language: string | null, isDebugging: boolean, isIdle: boolean): PresenceStatus {
    if (this.manualStatus && this.manualStatus !== 'online') {
      return this.manualStatus;
    }

    if (isDebugging) {
      return 'debugging';
    }

    if (isIdle) {
      return 'idle';
    }

    if (language) {
      return 'coding';
    }

    return this.manualStatus ?? 'online';
  }

  private resolveActivityType(language: string | null, isDebugging: boolean, isIdle: boolean): ActivityType {
    if (isDebugging) {
      return 'debugging';
    }

    if (isIdle) {
      return 'idle';
    }

    return language ? 'coding' : 'none';
  }
}
