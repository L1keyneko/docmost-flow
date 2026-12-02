import { NotFoundException } from '@nestjs/common';
import { AttachmentController } from './attachment.controller';

jest.mock(
  '../../ee/template/services/template-access.service',
  () => {
    throw new Error('not bundled');
  },
  { virtual: true },
);

describe('AttachmentController without the EE template module', () => {
  it('falls back to the community template service', async () => {
    const moduleRef = { get: jest.fn() };
    const templateService = {
      findEditableTemplate: jest.fn().mockResolvedValue({
        id: 'template-id',
        spaceId: 'space-id',
      }),
    };
    const templateRepo = { findById: jest.fn() };
    const spaceMemberRepo = {};

    const controller = new (AttachmentController as any)(
      ...Array(11).fill({}),
      templateRepo,
      spaceMemberRepo,
      templateService,
      moduleRef,
    );

    await expect(
      controller.findEditableTemplate(
        'template-id',
        { id: 'user-id' },
        { id: 'workspace-id' },
      ),
    ).resolves.toEqual({ id: 'template-id', spaceId: 'space-id' });
    expect(templateService.findEditableTemplate).toHaveBeenCalledWith(
      'template-id',
      { id: 'user-id' },
      { id: 'workspace-id' },
    );
    expect(moduleRef.get).not.toHaveBeenCalled();
  });

  it('propagates the community service not-found error', async () => {
    const moduleRef = { get: jest.fn() };
    const templateService = {
      findEditableTemplate: jest
        .fn()
        .mockRejectedValue(new NotFoundException('Template not found')),
    };

    const controller = new (AttachmentController as any)(
      ...Array(11).fill({}),
      { findById: jest.fn() },
      {},
      templateService,
      moduleRef,
    );

    await expect(
      controller.findEditableTemplate(
        'template-id',
        { id: 'user-id' },
        { id: 'workspace-id' },
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(moduleRef.get).not.toHaveBeenCalled();
  });
});
