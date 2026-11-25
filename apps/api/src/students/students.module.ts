import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { StudentsController } from './students.controller.js';
import { StudentsService } from './students.service.js';
import { CvAnalysisClient } from '../cvs/cv-analysis-client.js';
import { JobRecommendationsService } from './job-recommendations.service.js';
@Module({
  imports: [AuthModule],
  controllers: [StudentsController],
  providers: [StudentsService, JobRecommendationsService, CvAnalysisClient],
  exports: [StudentsService],
})
export class StudentsModule {}
