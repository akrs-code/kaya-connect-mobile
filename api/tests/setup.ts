process.env.NODE_ENV = 'test';
process.env.MONGODB_URI = process.env.MONGODB_URI ?? 'mongodb://placeholder';
process.env.JWT_ACCESS_SECRET = 'x'.repeat(40);
// Keep MongoDB binaries outside the repository and reuse them between local/CI runs.
process.env.MONGOMS_VERSION = process.env.MONGOMS_VERSION ?? '7.0.24';
process.env.MONGOMS_DOWNLOAD_DIR =
  process.env.MONGOMS_DOWNLOAD_DIR ??
  `${process.env.TEMP ?? 'C:\\Temp'}\\kayaconnect-mongodb-binaries`;
