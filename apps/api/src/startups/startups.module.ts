import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AuthModule } from '../auth/auth.module.js';
import { CvAnalysisClient } from '../cvs/cv-analysis-client.js';
import { CvStorageService } from '../cvs/cv-storage.service.js';
import { StartupsController } from './startups.controller.js';
import { StartupsService } from './startups.service.js';

@Module({
  imports: [AuthModule, ConfigModule],
  controllers: [StartupsController],
  providers: [StartupsService, CvAnalysisClient, CvStorageService],
})
export class StartupsModule {}
