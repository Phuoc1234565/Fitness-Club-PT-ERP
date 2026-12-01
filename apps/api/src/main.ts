import 'reflect-metadata';
import { Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import type { NextFunction, Response } from 'express';
import { randomUUID } from 'node:crypto';
import { AuthController, AuthService, Limits, SessionGuard } from './auth';
import { Database } from './db';
import { ApiRequest, Errors } from './http';
import { origin, validateEnvironment } from './config';
import { PaymentRequests } from './payment-requests';
import { ClubController } from './club.controller';
import { ClubService } from './club';
import { Visits } from './visits';
import { Schedule } from './schedule';
import { CalendarController } from './calendar';
import { ChangesController, ChangesService } from './changes';
import { ScheduleActionsController } from './schedule-actions';
import { ClassQueueExpiry } from './class-queue-expiry';
import { PublicCatalogController } from './public-catalog';
import { ProgressController } from './progress';
import { ReportsController } from './reports';
import { FinanceController } from './finance';
import { ExportsController } from './exports';
import { NotificationController, Reminders } from './notifications';

@Module({
  controllers: [PaymentRequests, AuthController, ClubController, CalendarController, ScheduleActionsController, ChangesController, PublicCatalogController, ProgressController, ReportsController, FinanceController, ExportsController, NotificationController],
  providers: [AuthService, Limits, SessionGuard, Database, ClubService, Visits, Schedule, ChangesService, ClassQueueExpiry, Reminders],
})
class ClubModule {}

async function main() {
  validateEnvironment();
  const app = await NestFactory.create(ClubModule);
  app.setGlobalPrefix('api/v1');
  app.enableCors({ origin: origin(), credentials: true });
  app.use((req: ApiRequest, res: Response, next: NextFunction) => {
    req.requestId = randomUUID();
    res.setHeader('X-Request-Id', req.requestId);
    res.setHeader('Cache-Control', 'no-store');
    if (req.method === 'POST' && req.path.startsWith('/api/v1/auth/') && req.headers.origin !== origin()) {
      res.status(403).json({code:'ORIGIN_DENIED',message:'Nguồn yêu cầu chưa được cho phép.',requestId:req.requestId});
      return;
    }
    next();
  });
  app.useGlobalFilters(new Errors());
  if (process.env.NODE_ENV === 'development') {
    const config = new DocumentBuilder().setTitle('Fitness Club & PT ERP').setVersion('1').addBearerAuth().build();
    SwaggerModule.setup('api/docs', app, SwaggerModule.createDocument(app, config));
  }
  app.get(Reminders).attach(app.getHttpServer());
  await app.listen(Number(process.env.PORT || 3100), '127.0.0.1');
}
main().catch(() => { console.error('Không khởi động được API. Kiểm tra cấu hình hoặc cổng.'); process.exitCode = 1; });
