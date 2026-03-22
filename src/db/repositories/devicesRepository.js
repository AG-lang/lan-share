const UPDATABLE_DEVICE_COLUMNS = new Set([
  'name',
  'status',
  'is_owner',
  'auth_token',
  'created_at',
  'updated_at',
  'last_seen_at',
  'last_ip',
  'user_agent',
]);

function buildUpdateFields(changes) {
  const fields = [];
  const values = [];

  Object.entries(changes).forEach(([key, value]) => {
    if (!UPDATABLE_DEVICE_COLUMNS.has(key)) {
      throw Object.assign(new Error(`Unsupported device update field: ${key}`), { status: 400 });
    }

    fields.push(`${key} = ?`);
    values.push(value);
  });

  return {
    fields,
    values,
  };
}

function mapDevice(row, options = {}) {
  const device = {
    id: row.id,
    name: row.name,
    status: row.status,
    isOwner: Boolean(row.is_owner),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    lastSeenAt: row.last_seen_at,
    lastIp: row.last_ip,
    userAgent: row.user_agent,
  };

  if (options.includeAuthToken) {
    device.authToken = row.auth_token || null;
  }

  return device;
}

function createDevicesRepository(database) {
  return {
    list(options = {}) {
      return database.prepare(`
        SELECT *
        FROM devices
        ORDER BY is_owner DESC, updated_at DESC
      `).all().map((row) => mapDevice(row, options));
    },

    getById(id, options = {}) {
      const row = database.prepare('SELECT * FROM devices WHERE id = ?').get(id);
      return row ? mapDevice(row, options) : null;
    },

    getApprovedCount() {
      const row = database.prepare(`
        SELECT COUNT(*) AS count
        FROM devices
        WHERE status = 'approved'
      `).get();

      return row.count || 0;
    },

    insert(device) {
      database.prepare(`
        INSERT INTO devices (
          id, name, status, is_owner, auth_token, created_at, updated_at, last_seen_at, last_ip, user_agent
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        device.id,
        device.name,
        device.status,
        device.isOwner ? 1 : 0,
        device.authToken || null,
        device.createdAt,
        device.updatedAt,
        device.lastSeenAt,
        device.lastIp,
        device.userAgent,
      );

      return this.getById(device.id);
    },

    upsert(device) {
      const existing = this.getById(device.id, { includeAuthToken: true });
      if (existing) {
        return this.update(device.id, {
          name: device.name,
          status: device.status,
          is_owner: device.isOwner ? 1 : 0,
          auth_token: device.authToken || existing.authToken || null,
          created_at: device.createdAt || existing.createdAt,
          updated_at: device.updatedAt,
          last_seen_at: device.lastSeenAt,
          last_ip: device.lastIp,
          user_agent: device.userAgent,
        });
      }

      return this.insert(device);
    },

    update(id, changes) {
      const { fields, values } = buildUpdateFields(changes);

      if (!fields.length) {
        return this.getById(id);
      }

      values.push(id);
      database.prepare(`UPDATE devices SET ${fields.join(', ')} WHERE id = ?`).run(...values);
      return this.getById(id);
    },

    assignOwner(id, updatedAt) {
      database.exec('BEGIN');

      try {
        database.prepare(`
          UPDATE devices
          SET is_owner = 0, updated_at = ?
          WHERE is_owner = 1
            AND id != ?
        `).run(updatedAt, id);

        database.prepare(`
          UPDATE devices
          SET is_owner = 1, status = 'approved', updated_at = ?
          WHERE id = ?
        `).run(updatedAt, id);

        database.exec('COMMIT');
      } catch (error) {
        database.exec('ROLLBACK');
        throw error;
      }

      return this.getById(id);
    },

    deleteById(id) {
      database.prepare('DELETE FROM devices WHERE id = ?').run(id);
    },

    getSummary() {
      const row = database.prepare(`
        SELECT
          COUNT(*) AS total_count,
          SUM(CASE WHEN status = 'approved' THEN 1 ELSE 0 END) AS approved_count,
          SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) AS pending_count,
          SUM(CASE WHEN status = 'blocked' THEN 1 ELSE 0 END) AS blocked_count
        FROM devices
      `).get();

      return {
        totalCount: row.total_count || 0,
        approvedCount: row.approved_count || 0,
        pendingCount: row.pending_count || 0,
        blockedCount: row.blocked_count || 0,
      };
    },
  };
}

module.exports = {
  createDevicesRepository,
};
