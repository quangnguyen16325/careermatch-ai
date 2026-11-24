import { CvAnalysisClient } from './cv-analysis-client.js';
import { CvAnalysisController } from './cv-analysis.controller.js';
import { CvAnalysisService } from './cv-analysis.service.js';
import { CvAnalysisWorker } from './cv-analysis.worker.js';
import { ConfigModule } from '@nestjs/config';
import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { CvsController } from './cvs.controller.js';
import { CvsService } from './cvs.service.js';
import { CvStorageService } from './cv-storage.service.js';
@Module({
  imports: [AuthModule, ConfigModule],
  controllers: [CvsController, CvAnalysisController],
  providers: [
    CvsService,
    CvStorageService,
    CvAnalysisService,
    CvAnalysisClient,
    CvAnalysisWorker,
  ],
})
export class CvsModule {}
