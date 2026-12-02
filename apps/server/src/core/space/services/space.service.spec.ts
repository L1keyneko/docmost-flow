import { Test, TestingModule } from '@nestjs/testing';
import { SpaceService } from './space.service';

describe('SpaceService', () => {
  let service: SpaceService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [SpaceService],
    }).compile();

    service = module.get<SpaceService>(SpaceService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});

describe('SpaceService updateSpace', () => {
  it('ignores a null disableExport', async () => {
    const spaceRepo = {
      findById: jest.fn().mockResolvedValue({
        id: 'space-1',
        settings: { export: { disabled: true } },
      }),
      updateExportSettings: jest.fn(),
      updateSpace: jest.fn().mockResolvedValue({ id: 'space-1' }),
    };
    const auditService = { log: jest.fn() };
    const db = { transaction: () => ({ execute: (fn: any) => fn({}) }) };
    const service = new SpaceService(
      spaceRepo as any,
      {} as any,
      {} as any,
      {} as any,
      {} as any,
      db as any,
      {} as any,
      auditService as any,
      {} as any,
      {} as any,
      {} as any,
    );

    await service.updateSpace(
      { spaceId: 'space-1', disableExport: null } as any,
      'ws-1',
    );

    expect(spaceRepo.updateExportSettings).not.toHaveBeenCalled();
    expect(auditService.log).not.toHaveBeenCalled();
  });
});

describe('SpaceService deleteSpace', () => {
  it('deletes the space and queues attachment cleanup for the space and its templates', async () => {
    const space = {
      id: 'space-1',
      workspaceId: 'ws-1',
      name: 'Docs',
      slug: 'docs',
      description: '',
    };
    const spaceRepo = {
      findById: jest.fn().mockResolvedValue(space),
      deleteSpace: jest.fn().mockResolvedValue(undefined),
    };
    const execute = jest
      .fn()
      .mockResolvedValue([{ id: 'tpl-1' }, { id: 'tpl-2' }]);
    const whereWorkspace = jest.fn(() => ({ execute }));
    const whereSpace = jest.fn(() => ({ where: whereWorkspace }));
    const select = jest.fn(() => ({ where: whereSpace }));
    const db = {
      selectFrom: jest.fn(() => ({ select })),
    };
    const attachmentQueue = { add: jest.fn().mockResolvedValue(undefined) };
    const auditService = { log: jest.fn() };

    const service = new SpaceService(
      spaceRepo as any,
      {} as any,
      {} as any,
      {} as any,
      {} as any,
      db as any,
      attachmentQueue as any,
      auditService as any,
      {} as any,
      {} as any,
      {} as any,
    );

    await service.deleteSpace('space-1', 'ws-1');

    expect(spaceRepo.deleteSpace).toHaveBeenCalledWith('space-1', 'ws-1');
    expect(attachmentQueue.add).toHaveBeenCalledWith(
      'delete-space-attachments',
      space,
    );
    expect(attachmentQueue.add).toHaveBeenCalledWith(
      'delete-template-attachments',
      { templateId: 'tpl-1' },
    );
    expect(attachmentQueue.add).toHaveBeenCalledWith(
      'delete-template-attachments',
      { templateId: 'tpl-2' },
    );
  });
});
