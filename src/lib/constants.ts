// src/lib/constants.ts — MỌI enum trong app đọc từ đây. Cấm khai báo enum ở nơi khác.

export const ITEM_TYPES = ['NOTE', 'TASK', 'EVENT', 'LINK'] as const;

export const ITEM_STATUSES = ['INBOX', 'FILED', 'ARCHIVED'] as const;

export const TASK_STATUSES = ['TODO', 'DOING', 'DONE'] as const;

export const PRIORITIES = ['NONE', 'LOW', 'MEDIUM', 'HIGH'] as const;

export const LINK_SOURCES = ['MANUAL', 'AI_SUGGESTED'] as const;

export const LINK_STATUSES = ['PENDING', 'ACCEPTED', 'REJECTED'] as const;

export const AUTHOR_KINDS = ['USER', 'AI_APPLIED', 'SYSTEM'] as const;

export const AI_MODES = ['OFF', 'ON_DEMAND', 'PROACTIVE'] as const;
export const AI_MODES_ALLOWED_MVP = ['OFF', 'ON_DEMAND'] as const; // PROACTIVE => 501

export const AI_ACTIONS = ['SUMMARIZE', 'SUGGEST_TAGS', 'SUGGEST_LINKS', 'SUGGEST_SPACE'] as const;

export const SUGGESTION_STATUSES = ['PENDING', 'ACCEPTED', 'EDITED', 'REJECTED'] as const;

export const ATTACHMENT_KINDS = ['IMAGE', 'FILE'] as const;
export const ALLOWED_MIME = [
  'image/png', 'image/jpeg', 'image/webp',
  'application/pdf', 'text/plain', 'text/markdown',
] as const;
export const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;

export const THEMES = ['DARK', 'LIGHT'] as const;

export const NAV_TABS = [
  'home', 'inbox', 'library', 'tasks', 'calendar', 'spaces', 'search', 'settings',
] as const; // KHÓA: đúng 8

export const AI_CONTEXT_MAX_CHARS = 8000;
export const AI_LINK_CANDIDATES = 20;
export const AI_TEMPERATURE = 0.1;
export const AI_DEFAULT_DAILY_CAP = 100;
export const BACKUP_KEEP = 7;

export const SCHEMA_VERSION = 1;
