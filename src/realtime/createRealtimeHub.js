const { WebSocketServer } = require('ws');
const { parseCookies } = require('../utils/cookies');

function createRealtimeHub(server, devicesService) {
  const wss = new WebSocketServer({ server });

  wss.on('error', (err) => { console.error('[WebSocket]', err); });

  function getApprovedSocketDevice(request) {
    const cookies = parseCookies(request.headers.cookie || '');
    const deviceId = cookies.lan_share_device_id || null;
    const deviceToken = cookies.lan_share_device_token || null;
    const device = devicesService.getAuthenticatedDevice(deviceId, deviceToken);

    if (!device || device.status !== 'approved') {
      return null;
    }

    return {
      device,
      deviceToken,
    };
  }

  wss.on('connection', (socket, request) => {
    const authenticated = getApprovedSocketDevice(request);
    if (!authenticated) {
      socket.close(1008, 'Device not approved');
      return;
    }

    const { device, deviceToken } = authenticated;
    socket.deviceId = device.id;
    socket.deviceToken = deviceToken;
    socket.send(JSON.stringify({
      event: 'connected',
      payload: {
        deviceId: device.id,
        at: new Date().toISOString(),
      },
    }));
  });

  return {
    broadcast(event, payload) {
      const message = JSON.stringify({ event, payload });

      wss.clients.forEach((client) => {
        if (client.readyState === 1) {
          const currentDevice = devicesService.getAuthenticatedDevice(client.deviceId, client.deviceToken);
          if (!currentDevice || currentDevice.status !== 'approved') {
            client.close(1008, 'Device not approved');
            return;
          }

          client.send(message);
        }
      });
    },
  };
}

module.exports = {
  createRealtimeHub,
};
