(() => {
  try {
    if (Object.keys(localStorage).some(chave => /^sb-.+-auth-token$/.test(chave))) return;
  } catch {
    return;
  }
  document.getElementById('loginLoading').hidden = true;
  document.getElementById('loginContent').hidden = false;
})();
