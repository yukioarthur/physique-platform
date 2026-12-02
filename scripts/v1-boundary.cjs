// Fail the public build if an import brings the private prototype back into V1.
function assertV1Module(id) {
  const path = String(id).replaceAll('\\', '/').split('?')[0].toLowerCase();
  const privateModule = /(?:^|\/)packages\/core(?:\/|$)/.test(path)
    || /(?:^|\/)@physique\/core(?:\/|$)/.test(path)
    || /\/apps\/web\/src\/(?:app\.jsx$|ui\.jsx$|exporting\.js$|styles\.css$|screens\/|modals\/)/.test(path)
    || /\/apps\/mobile\/src\/(?:prototypeapp\.js$|ui\.js$|platform\.js$|screens\/|modals\/)/.test(path);
  if (privateModule) throw new Error(`V1: módulo privado do protótipo no pacote público: ${id}`);
}

module.exports = { assertV1Module };
