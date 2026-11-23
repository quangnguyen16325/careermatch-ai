import { ConfigModule } from '@nestjs/config';
import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { CvsController } from './cvs.controller.js';
import { CvsService } from './cvs.service.js';
import { CvStorageService } from './cv-storage.service.js';
@Module({
  imports: [AuthModule, ConfigModule],
  controllers: [CvsController],
  providers: [CvsService, CvStorageService],
})
export class CvsModule {}
