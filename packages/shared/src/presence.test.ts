import { describe, expect, it } from 'vitest';
import {
  formatOfflineDuration,
  sanitizePresencePayload,
  toActivityText
} from './index';

describe('privacy-safe presence helpers', () => {
  it('removes file, path, repository, and code content fields from presence payloads', () => {
    const payload = sanitizePresencePayload({
      status: 'online',
      activityType: 'coding',
      activityText: 'Editando TypeScript',
      language: 'typescript',
      isDebugging: false,
      isIdle: false,
      fileName: 'projeto-secreto.ts',
      fullPath: 'C:/Users/Lucas/Documents/cliente-x/main.ts',
      repositoryName: 'sistema-interno-banco',
      codeContent: 'const secret = true;'
    });

    expect(payload).toEqual({
      status: 'online',
      activityType: 'coding',
      activityText: 'Editando TypeScript',
      language: 'typescript',
      isDebugging: false,
      isIdle: false
    });
  });

  it('generates generic activity text from language and debug/idle state', () => {
    expect(toActivityText({ language: 'typescript' })).toBe('Editando TypeScript');
    expect(toActivityText({ isDebugging: true })).toBe('Debugando aplicação');
    expect(toActivityText({ isIdle: true, idleMinutes: 10 })).toBe('Inativo há 10 minutos');
  });

  it('formats offline duration in Portuguese', () => {
    const now = new Date('2026-05-22T12:00:00.000Z');

    expect(formatOfflineDuration(new Date('2026-05-22T11:55:00.000Z'), now)).toBe('offline há 5 minutos');
    expect(formatOfflineDuration(new Date('2026-05-22T10:00:00.000Z'), now)).toBe('offline há 2 horas');
    expect(formatOfflineDuration(new Date('2026-05-20T12:00:00.000Z'), now)).toBe('offline há 2 dias');
  });
});
