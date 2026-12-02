import { Module } from '@nestjs/common';
import { AttachmentService } from './services/attachment.service';
import { AttachmentController } from './attachment.controller';
import { StorageModule } from '../../integrations/storage/storage.module';
import { UserModule } from '../user/user.module';
import { WorkspaceModule } from '../workspace/workspace.module';
import { AttachmentProcessor } from './processors/attachment.processor';
import { TokenModule } from '../auth/token.module';
import { TemplateModule } from '../template/template.module';

@Module({
  imports: [StorageModule, UserModule, WorkspaceModule, TokenModule, TemplateModule],
  controllers: [AttachmentController],
  providers: [AttachmentService, AttachmentProcessor],
  exports: [AttachmentService],
})
export class AttachmentModule {}
