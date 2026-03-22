const guestDropPage = window.createLanShareGuestDropPage
  ? window.createLanShareGuestDropPage()
  : null;

const pwaManager = window.createLanSharePwaManager
  ? window.createLanSharePwaManager()
  : null;

pwaManager?.register?.();
guestDropPage?.initialize?.();
