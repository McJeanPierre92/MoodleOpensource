import { Module } from '@nestjs/common';
import { ScormService } from './scorm.service';
import { ScormController } from './scorm.controller';

@Module({
  controllers: [ScormController],
  providers: [ScormService],
  exports: [ScormService],
})
export class ScormModule {}
