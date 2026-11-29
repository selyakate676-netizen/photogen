// Retain ONLY provider IDs if DB persistence fails. Never retain general app output.
const fs = require('node:fs');
const original = console.info;
console.info = (...args) => {
  if (args[0] === '[recovery-prediction]') {
    if (args.length !== 3 || args[1] !== '8ad19dcb-ac3b-42dc-b30b-98117bf96c8a'
      || typeof args[2] !== 'string' || !/^[a-z0-9]{20,64}$/.test(args[2]))
      throw new Error('RECOVERY_DIAGNOSTIC_ID_INVALID');
    const fd = fs.openSync('/home/photogen/recovery-polling-0647a6e/prediction-ids.log',
      fs.constants.O_WRONLY | fs.constants.O_CREAT | fs.constants.O_APPEND | fs.constants.O_NOFOLLOW, 0o600);
    try {
      const st = fs.fstatSync(fd);
      if (!st.isFile() || st.uid !== process.getuid() || (st.mode & 0o777) !== 0o600)
        throw new Error('RECOVERY_DIAGNOSTIC_PERMISSIONS');
      fs.writeSync(fd, args[1] + ' ' + args[2] + '\n');
      fs.fsyncSync(fd);
    } finally { fs.closeSync(fd); }
    return;
  }
  original(...args);
};
