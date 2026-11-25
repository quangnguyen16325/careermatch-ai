import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AuthModule } from '../auth/auth.module.js';
import { StudentsController } from './students.controller.js';
import { StudentsService } from './students.service.js';
import { CvAnalysisClient } from '../cvs/cv-analysis-client.js';
import { JobRecommendationsService } from './job-recommendations.service.js';
@Module({
  imports: [AuthModule, ConfigModule],
  controllers: [StudentsController],
  providers: [StudentsService, JobRecommendationsService, CvAnalysisClient],
  exports: [StudentsService],
})
export class StudentsModule {}
