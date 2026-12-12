
import { Global, Module } from '@nestjs/common';
import { WinstonModule } from 'nest-winston';
import * as winston from 'winston';
import DailyRotateFile from 'winston-daily-rotate-file';
import * as path from 'node:path';

const logsDirectory = path.join(process.cwd(), 'logs');

@Global()
@Module({
  imports: [
    WinstonModule.forRoot({
      level: 'info',

      format: winston.format.combine(
        // UTC timestamp
        winston.format.timestamp(),

        // Cairo local time
        winston.format((info) => {
          info.localTime = new Intl.DateTimeFormat('en-GB', {
            timeZone: 'Africa/Cairo',
            dateStyle: 'short',
            timeStyle: 'medium',
          }).format(new Date());

          return info;
        })(),

        winston.format.errors({ stack: true }),
        winston.format.json(),
      ),

      transports: [
        // All application logs
        new DailyRotateFile({
          dirname: logsDirectory,
          filename: 'combined-%DATE%.log',
          datePattern: 'YYYY-MM-DD',
          maxSize: '20m',
          maxFiles: '14d',
          zippedArchive: true,
          level: 'info',
        }),

        // Error logs only
        new DailyRotateFile({
          dirname: logsDirectory,
          filename: 'error-%DATE%.log',
          datePattern: 'YYYY-MM-DD',
          maxSize: '20m',
          maxFiles: '30d',
          zippedArchive: true,
          level: 'error',
        }),

        // Console output during development
        new winston.transports.Console({
          format: winston.format.combine(
            winston.format.colorize(),
            winston.format.simple(),
          ),
        }),
      ],
    }),
  ],
  exports: [WinstonModule],
})
export class LoggerModule {}
