let cachedCloud;

function getCloud() {
  if (!cachedCloud) {
    // eslint-disable-next-line global-require
    cachedCloud = require('wx-server-sdk');
    cachedCloud.init({
      env: process.env.TCB_ENV || cachedCloud.DYNAMIC_CURRENT_ENV,
    });
  }
  return cachedCloud;
}

function getDb() {
  return getCloud().database();
}

function getContext() {
  return getCloud().getWXContext();
}

module.exports = {
  getCloud,
  getContext,
  getDb,
};
