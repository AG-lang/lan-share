function mapAccessLog(row) {
  return {
    id: row.id,
    deviceId: row.device_id,
    event: row.event,
    ip: row.ip,
    userAgent: row.user_agent,
    detail: row.detail,
    createdAt: row.created_at,
  };
}

function createAccessLogsRepository(database) {
  return {
    list(limit) {
      return database.prepare(`
        SELECT *
        FROM access_logs
        ORDER BY created_at DESC
        LIMIT ?
      `).all(limit).map(mapAccessLog);
    },

    insert(log) {
      database.prepare(`
        INSERT INTO access_logs (
          id, device_id, event, ip, user_agent, detail, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?)
      `).run(
        log.id,
        log.deviceId,
        log.event,
        log.ip,
        log.userAgent,
        log.detail,
        log.createdAt,
      );
    },

    deleteOlderThan(cutoffIso) {
      const result = database.prepare(`
        DELETE FROM access_logs
        WHERE created_at < ?
      `).run(cutoffIso);

      return result.changes || 0;
    },

    trimToLimit(limit) {
      if (!Number.isInteger(limit) || limit <= 0) {
        return 0;
      }

      const result = database.prepare(`
        DELETE FROM access_logs
        WHERE id IN (
          SELECT id
          FROM access_logs
          ORDER BY created_at DESC
          LIMIT -1 OFFSET ?
        )
      `).run(limit);

      return result.changes || 0;
    },
  };
}

module.exports = {
  createAccessLogsRepository,
};
