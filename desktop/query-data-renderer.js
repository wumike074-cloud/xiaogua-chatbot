(() => {
  if (!window.xiaoguaData) return;
  function apply(snapshot) {
    if (window.xiaoguaDataRevision && snapshot.revision < window.xiaoguaDataRevision) return;
    snDB = snapshot.snDB;
    orderDB = snapshot.orderDB;
    window.xiaoguaDataRevision = snapshot.revision;
  }
  const unsubscribe = window.xiaoguaData.onUpdated(apply);
  window.addEventListener('unload', unsubscribe, { once: true });
  window.xiaoguaDataReady = window.xiaoguaData.getSnapshot().then(apply).catch(error => {
    console.warn('Local query data is still available:', error.message);
  });
})();
