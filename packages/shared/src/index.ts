export const PRESENCE_STATUSES = [
  'online',
  'away',
  'offline',
  'coding',
  'debugging',
  'idle'
] as const;

export const ACTIVITY_TYPES = [
  'none',
  'coding',
  'debugging',
  'idle'
] as const;

export type PresenceStatus = (typeof PRESENCE_STATUSES)[number];
export type ActivityType = (typeof ACTIVITY_TYPES)[number];
export type FriendRequestStatus = 'pending' | 'accepted' | 'rejected';

export interface PublicUser {
  id: string;
  username: string;
  name: string | null;
  avatarUrl: string | null;
  status: PresenceStatus;
  lastSeenAt: string | null;
}

export interface PresencePayload {
  status: PresenceStatus;
  activityType: ActivityType;
  activityText: string | null;
  language: string | null;
  isDebugging: boolean;
  isIdle: boolean;
}

export interface FriendSummary extends PublicUser {
  presence: PresencePayload | null;
  offlineText: string | null;
}

export interface FriendRequestSummary {
  id: string;
  status: FriendRequestStatus;
  createdAt: string;
  sender: PublicUser;
  receiver: PublicUser;
}

export interface FriendRequestsResponse {
  incoming: FriendRequestSummary[];
  outgoing: FriendRequestSummary[];
}

export type UnsafePresenceInput = Partial<PresencePayload> & object;

const languageLabels: Record<string, string> = {
  javascript: 'JavaScript',
  typescript: 'TypeScript',
  typescriptreact: 'TypeScript',
  javascriptreact: 'JavaScript',
  python: 'Python',
  java: 'Java',
  csharp: 'C#',
  cpp: 'C++',
  c: 'C',
  go: 'Go',
  rust: 'Rust',
  php: 'PHP',
  ruby: 'Ruby',
  html: 'HTML',
  css: 'CSS',
  scss: 'SCSS',
  json: 'JSON',
  markdown: 'Markdown',
  yaml: 'YAML',
  sql: 'SQL',
  shellscript: 'Shell'
};

export function isPresenceStatus(value: unknown): value is PresenceStatus {
  return typeof value === 'string' && PRESENCE_STATUSES.includes(value as PresenceStatus);
}

export function isActivityType(value: unknown): value is ActivityType {
  return typeof value === 'string' && ACTIVITY_TYPES.includes(value as ActivityType);
}

export function labelLanguage(language?: string | null): string {
  if (!language) {
    return 'código';
  }

  const normalized = language.toLowerCase();
  return languageLabels[normalized] ?? normalized.charAt(0).toUpperCase() + normalized.slice(1);
}

export function toActivityText(input: {
  language?: string | null;
  isDebugging?: boolean;
  isIdle?: boolean;
  idleMinutes?: number;
}): string {
  if (input.isDebugging) {
    return 'Debugando aplicação';
  }

  if (input.isIdle) {
    const minutes = Math.max(1, Math.floor(input.idleMinutes ?? 1));
    return `Inativo há ${minutes} ${minutes === 1 ? 'minuto' : 'minutos'}`;
  }

  return `Editando ${labelLanguage(input.language)}`;
}

export function sanitizePresencePayload(input: UnsafePresenceInput): PresencePayload {
  const status = isPresenceStatus(input.status) ? input.status : 'online';
  const activityType = isActivityType(input.activityType) ? input.activityType : 'none';
  const language = typeof input.language === 'string' && input.language.trim().length > 0
    ? input.language.trim().slice(0, 40).toLowerCase()
    : null;
  const isDebugging = Boolean(input.isDebugging);
  const isIdle = Boolean(input.isIdle);
  const activityText = typeof input.activityText === 'string' && input.activityText.trim().length > 0
    ? input.activityText.trim().slice(0, 120)
    : toActivityText({ language, isDebugging, isIdle });

  return {
    status,
    activityType,
    activityText,
    language,
    isDebugging,
    isIdle
  };
}

export function formatOfflineDuration(lastSeenAt: Date | string | null | undefined, now = new Date()): string {
  if (!lastSeenAt) {
    return 'offline';
  }

  const lastSeen = typeof lastSeenAt === 'string' ? new Date(lastSeenAt) : lastSeenAt;
  const elapsedMs = Math.max(0, now.getTime() - lastSeen.getTime());
  const minutes = Math.max(1, Math.floor(elapsedMs / 60_000));

  if (minutes < 60) {
    return `offline há ${minutes} ${minutes === 1 ? 'minuto' : 'minutos'}`;
  }

  const hours = Math.floor(minutes / 60);
  if (hours < 24) {
    return `offline há ${hours} ${hours === 1 ? 'hora' : 'horas'}`;
  }

  const days = Math.floor(hours / 24);
  return `offline há ${days} ${days === 1 ? 'dia' : 'dias'}`;
}
