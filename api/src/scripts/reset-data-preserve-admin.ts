import { NestFactory } from '@nestjs/core';
import { getModelToken } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { AppModule } from '../app.module';

/**
 * Deletes marketplace data while retaining administrator accounts, profiles and
 * refresh sessions. Run with --dry-run first; it refuses to run without admins.
 */
(async () => {
  const dryRun = process.argv.includes('--dry-run');
  const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error'] });
  const User = app.get<Model<any>>(getModelToken('User'));
  const Profile = app.get<Model<any>>(getModelToken('Profile'));
  const RefreshToken = app.get<Model<any>>(getModelToken('RefreshToken'));
  const adminIds = (await User.find({ role: 'admin' }).select('_id').lean()).map((user: any) => user._id);
  if (!adminIds.length) throw new Error('Refusing reset: no administrator account exists');

  const names = ['Category', 'Opportunity', 'Application', 'Conversation', 'Message', 'Assignment', 'AgreementEvent', 'Payment', 'Review', 'Report', 'AuditEvent', 'Notification'];
  const models = names.map((name) => app.get<Model<any>>(getModelToken(name)));
  const counts = await Promise.all(models.map((model) => model.countDocuments()));
  const userCount = await User.countDocuments({ role: { $ne: 'admin' } });
  console.log(JSON.stringify({ database: User.db.name, admins: adminIds.length, recordsToDelete: Object.fromEntries(names.map((name, index) => [name, counts[index]])), usersToDelete: userCount }));
  if (dryRun) return app.close();

  await Promise.all(models.map((model) => model.deleteMany({})));
  await Promise.all([
    User.deleteMany({ role: { $ne: 'admin' } }),
    Profile.deleteMany({ user: { $nin: adminIds } }),
    RefreshToken.deleteMany({ user: { $nin: adminIds } }),
  ]);
  console.log('Reset complete. Administrator access was preserved.');
  await app.close();
})();
