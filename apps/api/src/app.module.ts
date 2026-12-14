import { CvsModule } from './cvs/cvs.module.js';
import { StudentsModule } from './students/students.module.js';
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { validateEnvironment } from './config/environment.js';
import { envFilePath } from './config/env-file.js';
import { AuthModule } from './auth/auth.module.js';
import { CompaniesModule } from './companies/companies.module.js';
import { JobsModule } from './jobs/jobs.module.js';
import { CatalogModule } from './catalog/catalog.module.js';
import { ApplicationsModule } from './applications/applications.module.js';
import { InterviewsModule } from './interviews/interviews.module.js';
import { NotificationsModule } from './notifications/notifications.module.js';
import { AdminModule } from './admin/admin.module.js';
import { StartupsModule } from './startups/startups.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath,
      validate: validateEnvironment,
    }),
    AuthModule,
    StudentsModule,
    CvsModule,
    CompaniesModule,
    JobsModule,
    CatalogModule,
    ApplicationsModule,
    InterviewsModule,
    NotificationsModule,
    AdminModule,
    StartupsModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
