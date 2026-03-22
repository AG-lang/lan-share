function parseCookies(cookieHeader) {
  if (!cookieHeader) {
    return {};
  }

  return cookieHeader.split(';').reduce((accumulator, chunk) => {
    const [rawKey, ...rawValue] = chunk.trim().split('=');
    if (!rawKey) {
      return accumulator;
    }

    let decodedKey;
    try {
      decodedKey = decodeURIComponent(rawKey);
    } catch (_error) {
      return accumulator;
    }

    let decodedValue = rawValue.join('=');
    try {
      decodedValue = decodeURIComponent(decodedValue);
    } catch (_error) {
      //
    }

    accumulator[decodedKey] = decodedValue;
    return accumulator;
  }, {});
}

module.exports = {
  parseCookies,
};
