import { Module } from '@nestjs/common';
import { HealthController } from './transport/http/controllers/health.controller';

@Module({ controllers: [HealthController] })
export class HealthModule {}
