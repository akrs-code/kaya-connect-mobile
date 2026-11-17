import { NestFactory } from '@nestjs/core';
import { getModelToken } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { AppModule } from '../app.module';
import { MediaService } from '../modules/media/media.service';
import { runRetention } from './retention';

(async () => {
  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: ['error', 'warn'],
  });
  try {
    const model = (name: string) => app.get<Model<any>>(getModelToken(name));
    const summary = await runRetention(
      {
        messages: model('Message'),
        conversations: model('Conversation'),
        assignments: model('Assignment'),
        reports: model('Report'),
        audits: model('AuditEvent'),
      },
      app.get(MediaService),
      { execute: process.argv.includes('--execute') },
    );
    console.log(JSON.stringify(summary));
  } finally {
    await app.close();
  }
})();
