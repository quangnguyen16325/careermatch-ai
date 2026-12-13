import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AuthModule } from '../auth/auth.module.js';
import { StudentsController } from './students.controller.js';
import { StudentsService } from './students.service.js';
import { CvAnalysisClient } from '../cvs/cv-analysis-client.js';
import { JobComparisonService } from './job-comparison.service.js';
import { JobRecommendationsService } from './job-recommendations.service.js';
import { StudentMediaController } from './student-media.controller.js';
import { StudentMediaService } from './student-media-storage.service.js';
import { StudentProfileMediaService } from './student-media.service.js';
@Module({
  imports: [AuthModule, ConfigModule],
  controllers: [StudentsController, StudentMediaController],
  providers: [
    StudentMediaService,
    StudentProfileMediaService,
    StudentsService,
    JobRecommendationsService,
    JobComparisonService,
    CvAnalysisClient,
  ],
  exports: [StudentsService],
})
export class StudentsModule {}
