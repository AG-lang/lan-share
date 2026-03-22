const { randomBytes } = require('crypto');
const { storage } = require('../config');
const { createHttpError } = require('../utils/httpError');

const CLEANUP_SETTINGS_KEY = 'cleanup_settings';
const OWNER_RECOVERY_KEY = 'owner_recovery_code';
const GUEST_DROP_KEY = 'guest_drop_settings';
const AUTO_BACKUP_SETTINGS_KEY = 'auto_backup_settings';
const AUTO_BACKUP_STATE_KEY = 'auto_backup_state';

const DEFAULT_CLEANUP_SETTINGS = {
  trashRetentionDays: 30,
  accessLogRetentionDays: 30,
  maxStoredAccessLogs: 500,
};

const DEFAULT_GUEST_DROP_SETTINGS = {
  enabled: false,
  token: null,
};

const DEFAULT_AUTO_BACKUP_SETTINGS = {
  enabled: true,
  intervalDays: 7,
};

const DEFAULT_AUTO_BACKUP_STATE = {
  nextBackupAt: null,
  lastSuccessfulBackupAt: null,
  lastBackupPath: null,
  lastBackupSize: 0,
  lastError: null,
};

function normalizeInteger(value, fallback, {
  min = 0,
  max = Number.MAX_SAFE_INTEGER,
  message = '设置不合法。',
} = {}) {
  if (value === undefined) {
    return fallback;
  }

  const normalized = Number(value);
  if (!Number.isInteger(normalized) || normalized < min || normalized > max) {
    throw createHttpError(400, message);
  }

  return normalized;
}

function addDays(dateValue, intervalDays) {
  return new Date(dateValue.getTime() + (intervalDays * 24 * 60 * 60 * 1000));
}

function toIso(dateValue) {
  return dateValue instanceof Date
    ? dateValue.toISOString()
    : new Date(dateValue).toISOString();
}

function parseIsoOrNull(value) {
  if (!value) {
    return null;
  }

  const parsed = new Date(value);
  if (!Number.isFinite(parsed.getTime())) {
    return null;
  }

  return parsed.toISOString();
}

function normalizeBoolean(value, fallback) {
  if (value === undefined) {
    return fallback;
  }

  if (value === true || value === 'true' || value === 1 || value === '1') {
    return true;
  }

  if (value === false || value === 'false' || value === 0 || value === '0') {
    return false;
  }

  throw createHttpError(400, '布尔设置不合法。');
}

function createRecoveryCode() {
  const raw = randomBytes(6).toString('hex').toUpperCase();
  return raw.match(/.{1,4}/g).join('-');
}

function createGuestDropToken() {
  return randomBytes(12).toString('hex');
}

function normalizeRecoveryCode(value) {
  return String(value || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
}

function normalizeGuestDropToken(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-f0-9]/g, '');
}

function computeNextBackupAt({ intervalDays, lastSuccessfulBackupAt, now = new Date() }) {
  const normalizedNow = new Date(now);
  const baseDate = lastSuccessfulBackupAt
    ? new Date(lastSuccessfulBackupAt)
    : normalizedNow;
  const nextDate = addDays(baseDate, intervalDays);

  if (!lastSuccessfulBackupAt) {
    return nextDate.toISOString();
  }

  return nextDate.getTime() < normalizedNow.getTime()
    ? normalizedNow.toISOString()
    : nextDate.toISOString();
}

function createSettingsService(settingsRepository) {
  return {
    getCleanupSettings() {
      const stored = settingsRepository.get(CLEANUP_SETTINGS_KEY)?.value || {};
      return {
        ...DEFAULT_CLEANUP_SETTINGS,
        ...(stored && typeof stored === 'object' ? stored : {}),
      };
    },

    updateCleanupSettings(changes) {
      const current = this.getCleanupSettings();
      const nextSettings = {
        trashRetentionDays: normalizeInteger(changes.trashRetentionDays, current.trashRetentionDays, { min: 0, max: 3650, message: '清理设置不合法。' }),
        accessLogRetentionDays: normalizeInteger(changes.accessLogRetentionDays, current.accessLogRetentionDays, { min: 0, max: 3650, message: '清理设置不合法。' }),
        maxStoredAccessLogs: normalizeInteger(changes.maxStoredAccessLogs, current.maxStoredAccessLogs, { min: 20, max: 50000, message: '清理设置不合法。' }),
      };

      settingsRepository.set(CLEANUP_SETTINGS_KEY, nextSettings);
      return nextSettings;
    },

    getOwnerRecoveryCode() {
      const stored = settingsRepository.get(OWNER_RECOVERY_KEY)?.value;
      if (typeof stored === 'string' && normalizeRecoveryCode(stored)) {
        return stored;
      }

      const nextCode = createRecoveryCode();
      settingsRepository.set(OWNER_RECOVERY_KEY, nextCode);
      return nextCode;
    },

    verifyOwnerRecoveryCode(code) {
      return normalizeRecoveryCode(code) === normalizeRecoveryCode(this.getOwnerRecoveryCode());
    },

    rotateOwnerRecoveryCode() {
      const nextCode = createRecoveryCode();
      settingsRepository.set(OWNER_RECOVERY_KEY, nextCode);
      return nextCode;
    },

    getGuestDropSettings() {
      const stored = settingsRepository.get(GUEST_DROP_KEY)?.value || {};
      const token = typeof stored?.token === 'string' && normalizeGuestDropToken(stored.token)
        ? normalizeGuestDropToken(stored.token)
        : createGuestDropToken();
      const nextSettings = {
        ...DEFAULT_GUEST_DROP_SETTINGS,
        ...(stored && typeof stored === 'object' ? stored : {}),
        enabled: Boolean(stored?.enabled),
        token,
      };

      if (stored?.token !== token || typeof stored?.enabled !== 'boolean') {
        settingsRepository.set(GUEST_DROP_KEY, nextSettings);
      }

      return nextSettings;
    },

    updateGuestDropSettings(changes = {}) {
      const current = this.getGuestDropSettings();
      const nextSettings = {
        ...current,
        enabled: Object.prototype.hasOwnProperty.call(changes, 'enabled')
          ? normalizeBoolean(changes.enabled, current.enabled)
          : current.enabled,
      };

      settingsRepository.set(GUEST_DROP_KEY, nextSettings);
      return nextSettings;
    },

    rotateGuestDropToken() {
      const current = this.getGuestDropSettings();
      const nextSettings = {
        ...current,
        token: createGuestDropToken(),
      };
      settingsRepository.set(GUEST_DROP_KEY, nextSettings);
      return nextSettings;
    },

    verifyGuestDropToken(token) {
      const settings = this.getGuestDropSettings();
      return normalizeGuestDropToken(token) === normalizeGuestDropToken(settings.token);
    },

    getAutoBackupSettings() {
      const stored = settingsRepository.get(AUTO_BACKUP_SETTINGS_KEY)?.value || {};
      const nextSettings = {
        ...DEFAULT_AUTO_BACKUP_SETTINGS,
        ...(stored && typeof stored === 'object' ? stored : {}),
      };

      nextSettings.enabled = normalizeBoolean(nextSettings.enabled, DEFAULT_AUTO_BACKUP_SETTINGS.enabled);
      nextSettings.intervalDays = normalizeInteger(nextSettings.intervalDays, DEFAULT_AUTO_BACKUP_SETTINGS.intervalDays, {
        min: 1,
        max: 365,
      });

      if (
        stored?.enabled !== nextSettings.enabled
        || stored?.intervalDays !== nextSettings.intervalDays
      ) {
        settingsRepository.set(AUTO_BACKUP_SETTINGS_KEY, nextSettings);
      }

      return nextSettings;
    },

    getAutoBackupState() {
      const settings = this.getAutoBackupSettings();
      const stored = settingsRepository.get(AUTO_BACKUP_STATE_KEY)?.value || {};
      const nextState = {
        ...DEFAULT_AUTO_BACKUP_STATE,
        ...(stored && typeof stored === 'object' ? stored : {}),
        lastSuccessfulBackupAt: parseIsoOrNull(stored?.lastSuccessfulBackupAt),
        nextBackupAt: parseIsoOrNull(stored?.nextBackupAt),
        lastBackupPath: typeof stored?.lastBackupPath === 'string' ? stored.lastBackupPath : null,
        lastBackupSize: Number.isFinite(Number(stored?.lastBackupSize)) ? Number(stored.lastBackupSize) : 0,
        lastError: typeof stored?.lastError === 'string' ? stored.lastError : null,
      };

      const expectedNextBackupAt = settings.enabled
        ? (nextState.nextBackupAt || computeNextBackupAt({
            intervalDays: settings.intervalDays,
            lastSuccessfulBackupAt: nextState.lastSuccessfulBackupAt,
          }))
        : null;

      if (nextState.nextBackupAt !== expectedNextBackupAt) {
        nextState.nextBackupAt = expectedNextBackupAt;
        settingsRepository.set(AUTO_BACKUP_STATE_KEY, nextState);
      }

      return nextState;
    },

    getAutoBackupConfig() {
      const settings = this.getAutoBackupSettings();
      const state = this.getAutoBackupState();

      return {
        ...settings,
        ...state,
        directory: storage.autoBackupsDir,
      };
    },

    updateAutoBackupSettings(changes = {}) {
      const currentSettings = this.getAutoBackupSettings();
      const currentState = this.getAutoBackupState();
      const nextSettings = {
        enabled: Object.prototype.hasOwnProperty.call(changes, 'enabled')
          ? normalizeBoolean(changes.enabled, currentSettings.enabled)
          : currentSettings.enabled,
        intervalDays: normalizeInteger(changes.intervalDays, currentSettings.intervalDays, {
          min: 1,
          max: 365,
          message: '自动备份设置不合法。',
        }),
      };

      settingsRepository.set(AUTO_BACKUP_SETTINGS_KEY, nextSettings);

      const nextState = {
        ...currentState,
        nextBackupAt: nextSettings.enabled
          ? computeNextBackupAt({
              intervalDays: nextSettings.intervalDays,
              lastSuccessfulBackupAt: currentState.lastSuccessfulBackupAt,
            })
          : null,
      };

      settingsRepository.set(AUTO_BACKUP_STATE_KEY, nextState);
      return {
        ...nextSettings,
        ...nextState,
        directory: storage.autoBackupsDir,
      };
    },

    recordAutoBackupSuccess({ executedAt, outputPath, size }) {
      const settings = this.getAutoBackupSettings();
      const executedAtIso = toIso(executedAt);
      const nextState = {
        ...this.getAutoBackupState(),
        lastSuccessfulBackupAt: executedAtIso,
        nextBackupAt: settings.enabled
          ? computeNextBackupAt({
              intervalDays: settings.intervalDays,
              lastSuccessfulBackupAt: executedAtIso,
              now: new Date(executedAtIso),
            })
          : null,
        lastBackupPath: outputPath,
        lastBackupSize: Number(size) || 0,
        lastError: null,
      };

      settingsRepository.set(AUTO_BACKUP_STATE_KEY, nextState);
      return this.getAutoBackupConfig();
    },

    recordAutoBackupFailure({ attemptedAt, errorMessage, retryDelayHours = 1 }) {
      const attemptedAtIso = toIso(attemptedAt);
      const retryAt = new Date(new Date(attemptedAtIso).getTime() + (retryDelayHours * 60 * 60 * 1000));
      const nextState = {
        ...this.getAutoBackupState(),
        nextBackupAt: retryAt.toISOString(),
        lastError: String(errorMessage || '自动备份失败。').slice(0, 500),
      };

      settingsRepository.set(AUTO_BACKUP_STATE_KEY, nextState);
      return this.getAutoBackupConfig();
    },

    getOwnerToolsState() {
      return {
        cleanupSettings: this.getCleanupSettings(),
        recoveryCode: this.getOwnerRecoveryCode(),
        guestDrop: this.getGuestDropSettings(),
        autoBackup: this.getAutoBackupConfig(),
      };
    },
  };
}

module.exports = {
  DEFAULT_CLEANUP_SETTINGS,
  DEFAULT_GUEST_DROP_SETTINGS,
  DEFAULT_AUTO_BACKUP_SETTINGS,
  DEFAULT_AUTO_BACKUP_STATE,
  createSettingsService,
};
