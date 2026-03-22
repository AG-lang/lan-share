const { app: appConfig, storage } = require('./config');
const { getLocalUrls } = require('./utils/network');
const { createServer } = require('./createServer');

function formatListenError(error) {
  if (error?.code === 'EADDRINUSE') {
    return `Port ${appConfig.port} is already in use. Close the existing process or try a different PORT.`;
  }

  if (error?.code === 'EACCES') {
    return `Permission denied when binding to port ${appConfig.port}.`;
  }

  return error?.message || 'Server failed to start.';
}

function startServer() {
  const { server, maintenanceService, autoBackupService } = createServer();
  let hasStarted = false;

  server.on('error', (error) => {
    autoBackupService.stop?.();
    maintenanceService.stop?.();
    process.exitCode = 1;
    console.error(`LAN Share ${hasStarted ? 'server error' : 'failed to start'}: ${formatListenError(error)}`);
  });

  server.once('close', () => {
    autoBackupService.stop?.();
    maintenanceService.stop?.();
  });

  server.listen(appConfig.port, '0.0.0.0', () => {
    hasStarted = true;
    try {
      maintenanceService.runCleanup();
    } catch (error) {
      console.error('[Maintenance]', error);
    }
    maintenanceService.start();
    autoBackupService.runDueBackup().catch((err) => { console.error('[AutoBackup]', err); });
    autoBackupService.start();

    console.log(`LAN Share running on http://localhost:${appConfig.port}`);
    console.log(`Storage directory: ${storage.rootDir}`);
    console.log(`SQLite database: ${storage.databasePath}`);

    const urls = getLocalUrls(appConfig.port);
    if (urls.length) {
      console.log('Open from your phone on the same Wi-Fi:');
      urls.forEach((url) => console.log(`  ${url}`));
    }
  });

  return server;
}

module.exports = {
  startServer,
};
