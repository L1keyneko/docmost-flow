import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { TemplateService } from './template.service';
import { TemplateListDto } from './dto/template.dto';

const WORKSPACE = { id: 'workspace-id', settings: {} } as any;
const USER = { id: 'user-id' } as any;
const PAGINATION = { limit: 30, cursor: undefined } as any;

function ability(can: boolean) {
  return {
    can: () => can,
    cannot: () => !can,
  };
}

function createService(overrides: Record<string, any> = {}) {
  const templateRepo = {
    findTemplatesForLibrary: jest.fn().mockResolvedValue({ items: [] }),
    findById: jest.fn(),
    insertTemplate: jest.fn().mockResolvedValue({ id: 'template-id' }),
    updateTemplate: jest.fn().mockResolvedValue(undefined),
    deleteTemplate: jest.fn().mockResolvedValue(undefined),
  };
  const spaceMemberRepo = {
    getUserSpaceIds: jest.fn().mockResolvedValue(['space-id']),
    getUserSpaceRoles: jest.fn().mockResolvedValue([]),
  };
  const spaceRepo = {
    findById: jest.fn().mockResolvedValue({ id: 'space-id', archivedAt: null }),
    isArchived: jest.fn().mockResolvedValue(false),
  };
  const spaceAbility = {
    createForUser: jest.fn().mockResolvedValue(ability(true)),
  };
  const workspaceAbility = {
    createForUser: jest.fn().mockReturnValue(ability(false)),
  };
  const attachmentQueue = { add: jest.fn().mockResolvedValue(undefined) };

  const deps = {
    templateRepo,
    spaceMemberRepo,
    spaceRepo,
    spaceAbility,
    workspaceAbility,
    attachmentQueue,
    ...overrides,
  };

  const service = new (TemplateService as any)(
    deps.templateRepo,
    deps.spaceMemberRepo,
    deps.spaceRepo,
    deps.spaceAbility,
    deps.workspaceAbility,
    deps.attachmentQueue,
  );

  return { service, ...deps };
}

describe('TemplateService', () => {
  describe('getTemplates', () => {
    it('requires a space id for the space scope', async () => {
      const { service, templateRepo } = createService();

      await expect(
        service.getTemplates(WORKSPACE, USER, { scope: 'space' } as TemplateListDto, PAGINATION),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(templateRepo.findTemplatesForLibrary).not.toHaveBeenCalled();
    });

    it('rejects a space the user is not a member of', async () => {
      const { service } = createService();

      await expect(
        service.getTemplates(
          WORKSPACE,
          USER,
          { scope: 'space', spaceId: 'other-space-id' } as TemplateListDto,
          PAGINATION,
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('rejects a space the user is not a member of when searching all scope with spaceId', async () => {
      const { service, templateRepo } = createService();

      await expect(
        service.getTemplates(
          WORKSPACE,
          USER,
          { scope: 'all', spaceId: 'other-space' } as TemplateListDto,
          PAGINATION,
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(templateRepo.findTemplatesForLibrary).not.toHaveBeenCalled();
    });

    it('passes the accessible spaces and pagination to the repo', async () => {
      const { service, templateRepo } = createService();

      await service.getTemplates(
        WORKSPACE,
        USER,
        { scope: 'workspace' } as TemplateListDto,
        PAGINATION,
      );

      expect(templateRepo.findTemplatesForLibrary).toHaveBeenCalledWith(
        'workspace-id',
        'user-id',
        ['space-id'],
        PAGINATION,
        { scope: 'workspace', spaceId: undefined },
      );
    });
  });

  describe('getTemplateInfo', () => {
    it('hides templates of spaces the user does not belong to', async () => {
      const templateRepo = {
        findById: jest.fn().mockResolvedValue({
          id: 'template-id',
          spaceId: 'other-space-id',
        }),
      };
      const { service } = createService({ templateRepo });

      await expect(
        service.getTemplateInfo('template-id', WORKSPACE, USER),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('hides templates belonging to archived spaces', async () => {
      const templateRepo = {
        findById: jest.fn().mockResolvedValue({
          id: 'template-id',
          spaceId: 'archived-space-id',
        }),
      };
      const spaceRepo = {
        isArchived: jest.fn().mockResolvedValue(true),
      };
      const spaceMemberRepo = {
        getUserSpaceRoles: jest.fn().mockResolvedValue(['admin']),
      };
      const { service } = createService({
        templateRepo,
        spaceRepo,
        spaceMemberRepo,
      });

      await expect(
        service.getTemplateInfo('template-id', WORKSPACE, USER),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('returns workspace templates to every member', async () => {
      const template = { id: 'template-id', spaceId: null };
      const templateRepo = { findById: jest.fn().mockResolvedValue(template) };
      const { service } = createService({ templateRepo });

      await expect(
        service.getTemplateInfo('template-id', WORKSPACE, USER),
      ).resolves.toBe(template);
    });
  });

  describe('createTemplate', () => {
    it('rejects creating a template in a space without page rights', async () => {
      const spaceAbility = {
        createForUser: jest.fn().mockResolvedValue(ability(false)),
      };
      const { service, templateRepo } = createService({ spaceAbility });

      await expect(
        service.createTemplate(WORKSPACE, USER, { spaceId: 'space-id' } as any),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(templateRepo.insertTemplate).not.toHaveBeenCalled();
    });

    it('rejects creating a template in an archived space', async () => {
      const spaceRepo = {
        findById: jest
          .fn()
          .mockResolvedValue({ id: 'space-id', archivedAt: new Date() }),
        isArchived: jest.fn().mockResolvedValue(true),
      };
      const { service, templateRepo } = createService({ spaceRepo });

      await expect(
        service.createTemplate(WORKSPACE, USER, { spaceId: 'space-id' } as any),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(templateRepo.insertTemplate).not.toHaveBeenCalled();
    });

    it('rejects workspace templates for non-admin members even when allowMemberTemplates is enabled', async () => {
      const workspace = {
        id: 'workspace-id',
        settings: { templates: { allowMemberTemplates: true } },
      } as any;
      const { service, templateRepo } = createService();

      await expect(
        service.createTemplate(workspace, USER, { spaceId: null } as any),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(templateRepo.insertTemplate).not.toHaveBeenCalled();
    });

    it('creates a workspace template for workspace admins', async () => {
      const { service, templateRepo } = createService({
        workspaceAbility: {
          createForUser: jest.fn().mockReturnValue(ability(true)),
        },
      });

      await expect(
        service.createTemplate(WORKSPACE, USER, { spaceId: null } as any),
      ).resolves.toEqual({ id: 'template-id' });
      expect(templateRepo.insertTemplate).toHaveBeenCalledWith(
        expect.objectContaining({
          title: '',
          spaceId: null,
          workspaceId: 'workspace-id',
          creatorId: 'user-id',
          lastUpdatedById: 'user-id',
        }),
      );
    });
  });

  describe('updateTemplate', () => {
    it('lets the creator update a workspace template', async () => {
      const template = {
        id: 'template-id',
        spaceId: null,
        creatorId: 'user-id',
        title: 'Old',
      };
      const templateRepo = {
        findById: jest
          .fn()
          .mockResolvedValueOnce(template)
          .mockResolvedValueOnce({ ...template, title: 'New' }),
        updateTemplate: jest.fn().mockResolvedValue(undefined),
      };
      const { service } = createService({ templateRepo });

      await expect(
        service.updateTemplate(WORKSPACE, USER, {
          templateId: 'template-id',
          title: 'New',
        } as any),
      ).resolves.toEqual(expect.objectContaining({ title: 'New' }));

      expect(templateRepo.updateTemplate).toHaveBeenCalledWith(
        { lastUpdatedById: 'user-id', title: 'New' },
        'template-id',
        'workspace-id',
      );
    });

    it('checks create rights when the scope changes', async () => {
      const template = {
        id: 'template-id',
        spaceId: null,
        creatorId: 'user-id',
      };
      const templateRepo = {
        findById: jest.fn().mockResolvedValue(template),
        updateTemplate: jest.fn(),
      };
      const spaceAbility = {
        createForUser: jest.fn().mockResolvedValue(ability(false)),
      };
      const { service } = createService({ templateRepo, spaceAbility });

      await expect(
        service.updateTemplate(WORKSPACE, USER, {
          templateId: 'template-id',
          spaceId: 'space-id',
        } as any),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(templateRepo.updateTemplate).not.toHaveBeenCalled();
    });

    it('blocks a space template creator who was demoted to read-only', async () => {
      const template = {
        id: 'template-id',
        spaceId: 'space-id',
        creatorId: 'user-id',
      };
      const templateRepo = {
        findById: jest.fn().mockResolvedValue(template),
        updateTemplate: jest.fn(),
      };
      const spaceAbility = {
        createForUser: jest.fn().mockResolvedValue(ability(false)),
      };
      const { service } = createService({ templateRepo, spaceAbility });

      await expect(
        service.updateTemplate(WORKSPACE, USER, {
          templateId: 'template-id',
          title: 'Hijacked',
        } as any),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(templateRepo.updateTemplate).not.toHaveBeenCalled();
    });

    it('blocks a space template creator who was removed from the space', async () => {
      const template = {
        id: 'template-id',
        spaceId: 'space-id',
        creatorId: 'user-id',
      };
      const templateRepo = {
        findById: jest.fn().mockResolvedValue(template),
        updateTemplate: jest.fn(),
      };
      const spaceAbility = {
        createForUser: jest
          .fn()
          .mockRejectedValue(new NotFoundException('Space permissions not found')),
      };
      const { service } = createService({ templateRepo, spaceAbility });

      await expect(
        service.updateTemplate(WORKSPACE, USER, {
          templateId: 'template-id',
          title: 'Hijacked',
        } as any),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(templateRepo.updateTemplate).not.toHaveBeenCalled();
    });

    it('rejects updating a template in an archived space', async () => {
      const template = {
        id: 'template-id',
        spaceId: 'space-id',
        creatorId: 'user-id',
      };
      const templateRepo = {
        findById: jest.fn().mockResolvedValue(template),
        updateTemplate: jest.fn(),
      };
      const spaceRepo = {
        findById: jest
          .fn()
          .mockResolvedValue({ id: 'space-id', archivedAt: new Date() }),
        isArchived: jest.fn().mockResolvedValue(true),
      };
      const { service } = createService({ templateRepo, spaceRepo });

      await expect(
        service.updateTemplate(WORKSPACE, USER, {
          templateId: 'template-id',
          title: 'Archived edit',
        } as any),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(templateRepo.updateTemplate).not.toHaveBeenCalled();
    });
  });

  describe('deleteTemplate', () => {
    it('deletes the template and its attachments', async () => {
      const templateRepo = {
        findById: jest.fn().mockResolvedValue({
          id: 'template-id',
          spaceId: null,
          creatorId: 'user-id',
        }),
        deleteTemplate: jest.fn().mockResolvedValue(undefined),
      };
      const { service, attachmentQueue } = createService({ templateRepo });

      await service.deleteTemplate(WORKSPACE, USER, {
        templateId: 'template-id',
      } as any);

      expect(templateRepo.deleteTemplate).toHaveBeenCalledWith(
        'template-id',
        'workspace-id',
      );
      expect(attachmentQueue.add).toHaveBeenCalledWith(
        'delete-template-attachments',
        { templateId: 'template-id' },
      );
    });

    it('blocks a demoted space template creator from deleting the template', async () => {
      const templateRepo = {
        findById: jest.fn().mockResolvedValue({
          id: 'template-id',
          spaceId: 'space-id',
          creatorId: 'user-id',
        }),
        deleteTemplate: jest.fn(),
      };
      const spaceAbility = {
        createForUser: jest.fn().mockResolvedValue(ability(false)),
      };
      const { service, attachmentQueue } = createService({
        templateRepo,
        spaceAbility,
      });

      await expect(
        service.deleteTemplate(WORKSPACE, USER, {
          templateId: 'template-id',
        } as any),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(templateRepo.deleteTemplate).not.toHaveBeenCalled();
      expect(attachmentQueue.add).not.toHaveBeenCalled();
    });

    it('rejects deleting a template in an archived space', async () => {
      const templateRepo = {
        findById: jest.fn().mockResolvedValue({
          id: 'template-id',
          spaceId: 'space-id',
          creatorId: 'user-id',
        }),
        deleteTemplate: jest.fn(),
      };
      const spaceRepo = {
        isArchived: jest.fn().mockResolvedValue(true),
      };
      const { service } = createService({ templateRepo, spaceRepo });

      await expect(
        service.deleteTemplate(WORKSPACE, USER, {
          templateId: 'template-id',
        } as any),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(templateRepo.deleteTemplate).not.toHaveBeenCalled();
    });
  });

  describe('findEditableTemplate', () => {
    it('returns the template to space writers', async () => {
      const template = {
        id: 'template-id',
        spaceId: 'space-id',
        creatorId: 'another-user-id',
      };
      const templateRepo = { findById: jest.fn().mockResolvedValue(template) };
      const { service } = createService({ templateRepo });

      await expect(
        service.findEditableTemplate('template-id', USER, WORKSPACE),
      ).resolves.toBe(template);
    });

    it('rejects users without edit rights', async () => {
      const template = {
        id: 'template-id',
        spaceId: 'space-id',
        creatorId: 'another-user-id',
      };
      const templateRepo = { findById: jest.fn().mockResolvedValue(template) };
      const spaceAbility = {
        createForUser: jest.fn().mockResolvedValue(ability(false)),
      };
      const { service } = createService({ templateRepo, spaceAbility });

      await expect(
        service.findEditableTemplate('template-id', USER, WORKSPACE),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });
  });
});
