const os = require('os');

function isPrivateIpv4(address) {
  if (address.startsWith('10.') || address.startsWith('192.168.')) {
    return true;
  }

  const match = address.match(/^172\.(\d+)\./);
  if (!match) {
    return false;
  }

  const secondOctet = Number(match[1]);
  return secondOctet >= 16 && secondOctet <= 31;
}

function isLikelyVirtualInterface(name) {
  return /(vethernet|hyper-v|vmware|virtualbox|docker|loopback|tailscale|zerotier|hamachi|bluetooth|wsl)/i.test(name);
}

function getLocalUrls(port) {
  const interfaces = os.networkInterfaces();
  const preferred = [];
  const fallback = [];

  Object.entries(interfaces).forEach(([name, entries]) => {
    (entries || []).forEach((entry) => {
      if (entry.family !== 'IPv4' || entry.internal) {
        return;
      }

      const url = `http://${entry.address}:${port}`;
      if (isPrivateIpv4(entry.address) && !isLikelyVirtualInterface(name)) {
        preferred.push(url);
        return;
      }

      fallback.push(url);
    });
  });

  const urls = preferred.length ? preferred : fallback;
  return [...new Set(urls)];
}

function getRequestIp(request) {
  const forwardedFor = request.headers['x-forwarded-for'];
  if (typeof forwardedFor === 'string' && forwardedFor) {
    return forwardedFor.split(',')[0].trim();
  }

  return request.socket.remoteAddress || 'unknown';
}

module.exports = {
  getLocalUrls,
  getRequestIp,
};
