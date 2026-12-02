import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import {
  TemplateRepo,
  TemplateScope,
} from '@docmost/db/repos/template/template.repo';
import { SpaceMemberRepo } from '@docmost/db/repos/space/space-member.repo';
import { SpaceRepo } from '@docmost/db/repos/space/space.repo';
import { PaginationOptions } from '@docmost/db/pagination/pagination-options';
import {
  Template,
  User,
  Workspace,
} from '@docmost/db/types/entity.types';
import { QueueJob, QueueName } from 'src/integrations/queue/constants';
import SpaceAbilityFactory from '../casl/abilities/space-ability.factory';
import WorkspaceAbilityFactory from '../casl/abilities/workspace-ability.factory';
import {
  SpaceCaslAction,
  SpaceCaslSubject,
} from '../casl/interfaces/space-ability.type';
import {
  WorkspaceCaslAction,
  WorkspaceCaslSubject,
} from '../casl/interfaces/workspace-ability.type';
import {
  CreateTemplateDto,
  DeleteTemplateDto,
  TemplateListDto,
  UpdateTemplateDto,
} from './dto/template.dto';

@Injectable()
export class TemplateService {
  constructor(
    private readonly templateRepo: TemplateRepo,
    private readonly spaceMemberRepo: SpaceMemberRepo,
    private readonly spaceRepo: SpaceRepo,
    private readonly spaceAbility: SpaceAbilityFactory,
    private readonly workspaceAbility: WorkspaceAbilityFactory,
    @InjectQueue(QueueName.ATTACHMENT_QUEUE) private attachmentQueue: Queue,
  ) {}

  async getTemplates(
    workspace: Workspace,
    user: User,
    dto: TemplateListDto,
    pagination: PaginationOptions,
  ) {
    const scope: TemplateScope = dto.scope ?? 'all';
    const accessibleSpaceIds = await this.spaceMemberRepo.getUserSpaceIds(
      user.id,
      { excludeArchived: true },
    );

    if (scope === 'space') {
      if (!dto.spaceId) {
        throw new BadRequestException('spaceId is required');
      }
      if (!accessibleSpaceIds.includes(dto.spaceId)) {
        throw new ForbiddenException();
      }
    } else if (scope === 'all' && dto.spaceId) {
      if (!accessibleSpaceIds.includes(dto.spaceId)) {
        throw new ForbiddenException();
      }
    }

    return this.templateRepo.findTemplatesForLibrary(
      workspace.id,
      user.id,
      accessibleSpaceIds,
      pagination,
      { scope, spaceId: dto.spaceId },
    );
  }

  async getTemplateInfo(
    templateId: string,
    workspace: Workspace,
    user: User,
  ): Promise<Template> {
    const template = await this.templateRepo.findById(
      templateId,
      workspace.id,
      { includeContent: true },
    );

    if (!template || !(await this.canViewTemplate(template, user))) {
      throw new NotFoundException('Template not found');
    }

    return template;
  }

  async createTemplate(
    workspace: Workspace,
    user: User,
    dto: CreateTemplateDto,
  ): Promise<{ id: string }> {
    const spaceId = dto.spaceId ?? null;
    await this.assertCanCreateInScope(workspace, user, spaceId);

    const title = dto.title?.trim() || '';

    return this.templateRepo.insertTemplate({
      title,
      icon: dto.icon ?? null,
      description: dto.description ?? null,
      content: (dto.content as any) ?? null,
      spaceId,
      workspaceId: workspace.id,
      creatorId: user.id,
      lastUpdatedById: user.id,
    });
  }

  async updateTemplate(
    workspace: Workspace,
    user: User,
    dto: UpdateTemplateDto,
  ): Promise<Template> {
    const template = await this.templateRepo.findById(
      dto.templateId,
      workspace.id,
    );
    if (!template) {
      throw new NotFoundException('Template not found');
    }

    await this.assertCanEditTemplate(template, user, workspace);

    const nextSpaceId =
      typeof dto.spaceId === 'undefined' ? template.spaceId : dto.spaceId;
    if ((nextSpaceId ?? null) !== (template.spaceId ?? null)) {
      // Moving a template between scopes requires create rights in the target.
      await this.assertCanCreateInScope(workspace, user, nextSpaceId ?? null);
    }

    const values: Record<string, any> = {
      lastUpdatedById: user.id,
    };
    if (typeof dto.title !== 'undefined') values.title = dto.title;
    if (typeof dto.icon !== 'undefined') values.icon = dto.icon;
    if (typeof dto.description !== 'undefined') {
      values.description = dto.description;
    }
    if (typeof dto.spaceId !== 'undefined') {
      values.spaceId = dto.spaceId ?? null;
    }
    if (typeof dto.content !== 'undefined') {
      values.content = dto.content as any;
    }

    await this.templateRepo.updateTemplate(
      values,
      dto.templateId,
      workspace.id,
    );

    return this.templateRepo.findById(dto.templateId, workspace.id, {
      includeContent: true,
    });
  }

  async deleteTemplate(
    workspace: Workspace,
    user: User,
    dto: DeleteTemplateDto,
  ): Promise<void> {
    const template = await this.templateRepo.findById(
      dto.templateId,
      workspace.id,
    );
    if (!template) {
      throw new NotFoundException('Template not found');
    }

    await this.assertCanEditTemplate(template, user, workspace);
    await this.templateRepo.deleteTemplate(dto.templateId, workspace.id);

    await this.attachmentQueue.add(QueueJob.DELETE_TEMPLATE_ATTACHMENTS, {
      templateId: dto.templateId,
    });
  }

  /**
   * Used by the attachment module to authorize uploads made from the template
   * editor. Kept here so the permission rules live in one place.
   */
  async findEditableTemplate(
    templateId: string,
    user: User,
    workspace: Workspace,
  ): Promise<Template> {
    const template = await this.templateRepo.findById(
      templateId,
      workspace.id,
    );
    if (!template) {
      throw new NotFoundException('Template not found');
    }

    await this.assertCanEditTemplate(template, user, workspace);
    return template;
  }

  private async canViewTemplate(
    template: Template,
    user: User,
  ): Promise<boolean> {
    if (!template.spaceId) {
      // Workspace templates are visible to every workspace member.
      return true;
    }

    if (await this.spaceRepo.isArchived(template.spaceId)) {
      return false;
    }

    const roles = await this.spaceMemberRepo.getUserSpaceRoles(
      user.id,
      template.spaceId,
    );
    return roles.length > 0;
  }

  private async assertCanEditTemplate(
    template: Template,
    user: User,
    workspace: Workspace,
  ): Promise<void> {
    if (template.spaceId) {
      if (await this.spaceRepo.isArchived(template.spaceId)) {
        throw new ForbiddenException('This space is archived');
      }

      const ability = await this.spaceAbility.createForUser(
        user,
        template.spaceId,
      );
      if (ability.can(SpaceCaslAction.Manage, SpaceCaslSubject.Page)) {
        return;
      }
      throw new ForbiddenException(
        'You do not have permission to edit this template',
      );
    }

    if (template.creatorId === user.id) {
      return;
    }

    const ability = this.workspaceAbility.createForUser(user, workspace);
    if (ability.can(WorkspaceCaslAction.Manage, WorkspaceCaslSubject.Settings)) {
      return;
    }

    throw new ForbiddenException(
      'You do not have permission to edit this template',
    );
  }

  private async assertCanCreateInScope(
    workspace: Workspace,
    user: User,
    spaceId: string | null,
  ): Promise<void> {
    if (spaceId) {
      const space = await this.spaceRepo.findById(spaceId, workspace.id);
      if (!space) {
        throw new NotFoundException('Space not found');
      }

      if (space.archivedAt) {
        throw new ForbiddenException(
          'Cannot create templates in an archived space',
        );
      }

      const ability = await this.spaceAbility.createForUser(user, spaceId);
      if (ability.cannot(SpaceCaslAction.Manage, SpaceCaslSubject.Page)) {
        throw new ForbiddenException(
          'You do not have permission to create templates in this space',
        );
      }
      return;
    }

    const ability = this.workspaceAbility.createForUser(user, workspace);
    if (ability.can(WorkspaceCaslAction.Manage, WorkspaceCaslSubject.Settings)) {
      return;
    }

    throw new ForbiddenException(
      'You do not have permission to create workspace templates',
    );
  }
}
