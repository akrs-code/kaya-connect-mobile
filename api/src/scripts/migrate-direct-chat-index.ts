import mongoose from 'mongoose';

async function main() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error('MONGODB_URI is required');
  await mongoose.connect(uri);
  try {
    const collection = mongoose.connection.collection('conversations');
    const indexes = await collection.indexes();
    const previous = indexes.find(
      (index) =>
        index.name === 'application_1' && index.unique && !index.sparse,
    );
    if (previous) await collection.dropIndex('application_1');
    await collection.createIndex(
      { application: 1 },
      { name: 'application_1', unique: true, sparse: true },
    );
    await collection.createIndex(
      { directKey: 1 },
      { name: 'directKey_1', unique: true, sparse: true },
    );
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
