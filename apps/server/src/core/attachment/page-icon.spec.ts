import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
  PayloadTooLargeException,
} from '@nestjs/common';
import { Readable } from 'stream';
import { AttachmentController } from './attachment.controller';
import { AttachmentType } from './attachment.constants';
import { AttachmentService } from './services/attachment.service';
import { isPngBuffer, isValidPageIconFileName } from './attachment.utils';

const FILE_NAME = '3f1c2f9e-1f7c-4c3d-9a21-8b3f0f2f6a11.png';
const FILE_PATH = `workspace-id/page-icons/${FILE_NAME}`;
const PNG_BUFFER = Buffer.from('89504e470d0a1a0a', 'hex');
const CREATED_AT = new Date('2026-01-01T00:00:00.000Z');

function fakeMultipartFile(opts: {
  filename: string;
  buffer: Buffer;
  mimetype?: string;
  truncated?: boolean;
}) {
  return {
    filename: opts.filename,
    mimetype: opts.mimetype ?? 'application/octet-stream',
    file: { truncated: opts.truncated ?? false },
    toBuffer: async () => opts.buffer,
  };
}

function createService() {
  const storageService = {
    upload: jest.fn().mockResolvedValue(undefined),
    delete: jest.fn().mockResolvedValue(undefined),
    readStream: jest.fn(),
  };
  const attachmentRepo = {
    insertAttachment: jest.fn().mockImplementation(async (data: any) => ({
      ...data,
      id: data?.id ?? 'attachment-id',
      createdAt: CREATED_AT,
    })),
    deleteAttachmentById: jest.fn(),
    deleteAttachmentByFilePath: jest.fn(),
    isPageIconReferenced: jest.fn().mockResolvedValue(false),
    softDeleteAttachmentById: jest.fn().mockResolvedValue(undefined),
    findPageIconByFileName: jest.fn(),
  };

  const service = new AttachmentService(
    storageService as any,
    attachmentRepo as any,
    {} as any,
    {} as any,
    {} as any,
    {} as any,
    {} as any,
    {} as any,
  );

  return { service, storageService, attachmentRepo };
}

function createController() {
  const attachmentService = {
    uploadPageIcon: jest.fn(),
    deleteAttachment: jest.fn().mockResolvedValue(undefined),
    deletePageIcon: jest.fn().mockResolvedValue('deleted'),
  };
  const storageService = { readStream: jest.fn() };
  const workspaceAbility = {
    createForUser: jest.fn(() => ({ cannot: jest.fn(() => false) })),
  };
  const attachmentRepo = {
    findPageIcons: jest.fn(),
    findPageIconByFileName: jest.fn(),
  };

  const workspaceRepo = {
    findById: jest.fn(),
    updateWorkspace: jest.fn(),
  };

  const controller = new AttachmentController(
    attachmentService as any,
    storageService as any,
    workspaceAbility as any,
    {} as any,
    {} as any,
    attachmentRepo as any,
    {} as any,
    {} as any,
    {} as any,
    {} as any,
    {} as any,
    {} as any,
    {} as any,
    {} as any,
    {} as any,
    workspaceRepo as any,
  );

  return {
    controller,
    attachmentService,
    storageService,
    workspaceAbility,
    attachmentRepo,
    workspaceRepo,
  };
}

describe('isValidPageIconFileName', () => {
  it('accepts a uuid with a .png extension', () => {
    expect(isValidPageIconFileName(FILE_NAME)).toBe(true);
  });

  it('rejects other extensions, missing extensions and non-uuid names', () => {
    expect(isValidPageIconFileName(FILE_NAME.replace('.png', '.jpg'))).toBe(
      false,
    );
    expect(isValidPageIconFileName(FILE_NAME.replace('.png', ''))).toBe(false);
    expect(isValidPageIconFileName('icon.png')).toBe(false);
  });

  it('rejects path traversal attempts', () => {
    expect(isValidPageIconFileName(`../${FILE_NAME}`)).toBe(false);
    expect(isValidPageIconFileName(`folder/${FILE_NAME}`)).toBe(false);
  });
});

describe('isPngBuffer', () => {
  it('accepts buffers starting with the PNG signature', () => {
    expect(isPngBuffer(PNG_BUFFER)).toBe(true);
    expect(
      isPngBuffer(Buffer.concat([PNG_BUFFER, Buffer.from([0x00, 0x01])])),
    ).toBe(true);
  });

  it('rejects empty, truncated, or non-PNG buffers', () => {
    expect(isPngBuffer(undefined)).toBe(false);
    expect(isPngBuffer(Buffer.alloc(0))).toBe(false);
    expect(isPngBuffer(PNG_BUFFER.subarray(0, 7))).toBe(false);
    expect(isPngBuffer(Buffer.from('<svg></svg>', 'utf8'))).toBe(false);
    expect(isPngBuffer(Buffer.from('ffd8ffe000104a46', 'hex'))).toBe(false);
  });
});

describe('AttachmentService.uploadPageIcon', () => {
  it('stores the icon in the workspace page-icons folder', async () => {
    const { service, storageService, attachmentRepo } = createService();

    const attachment = await service.uploadPageIcon(
      Promise.resolve(
        fakeMultipartFile({ filename: 'icon.png', buffer: PNG_BUFFER }) as any,
      ),
      'user-id',
      'workspace-id',
    );

    expect(attachment.type).toBe(AttachmentType.PageIcon);
    expect(attachment.fileName).toMatch(/^[0-9a-f-]{36}\.png$/);
    expect(attachment.filePath).toBe(
      `workspace-id/page-icons/${attachment.fileName}`,
    );
    expect(attachment.fileExt).toBe('.png');
    expect(attachment.mimeType).toBe('image/png');
    expect(attachment.fileSize).toBe(PNG_BUFFER.length);
    expect(attachment.creatorId).toBe('user-id');
    expect(attachment.workspaceId).toBe('workspace-id');
    expect(attachment.pageId).toBeUndefined();
    expect(attachment.spaceId).toBeUndefined();
    expect(storageService.upload).toHaveBeenCalledWith(
      `workspace-id/page-icons/${attachment.fileName}`,
      PNG_BUFFER,
    );
    expect(attachmentRepo.insertAttachment).toHaveBeenCalledTimes(1);
  });

  it('accepts a file advertised as image/png', async () => {
    const { service } = createService();

    const attachment = await service.uploadPageIcon(
      Promise.resolve(
        fakeMultipartFile({
          filename: 'icon',
          buffer: PNG_BUFFER,
          mimetype: 'image/png',
        }) as any,
      ),
      'user-id',
      'workspace-id',
    );

    expect(attachment.fileExt).toBe('.png');
    expect(attachment.mimeType).toBe('image/png');
  });

  it('rejects non-PNG files', async () => {
    const { service, storageService } = createService();

    await expect(
      service.uploadPageIcon(
        Promise.resolve(
          fakeMultipartFile({
            filename: 'icon.jpg',
            buffer: PNG_BUFFER,
            mimetype: 'image/jpeg',
          }) as any,
        ),
        'user-id',
        'workspace-id',
      ),
    ).rejects.toThrow('Page icon must be a PNG image');

    expect(storageService.upload).not.toHaveBeenCalled();
  });

  it('rejects spoofed PNG files without a valid PNG signature', async () => {
    const { service, storageService } = createService();

    await expect(
      service.uploadPageIcon(
        Promise.resolve(
          fakeMultipartFile({
            filename: 'icon.png',
            buffer: Buffer.from('<script>alert(1)</script>', 'utf8'),
            mimetype: 'image/png',
          }) as any,
        ),
        'user-id',
        'workspace-id',
      ),
    ).rejects.toThrow('Page icon must be a PNG image');

    expect(storageService.upload).not.toHaveBeenCalled();
  });

  it('rejects files larger than 2MB', async () => {
    const { service, storageService } = createService();

    await expect(
      service.uploadPageIcon(
        Promise.resolve(
          fakeMultipartFile({
            filename: 'icon.png',
            buffer: Buffer.alloc(2 * 1024 * 1024 + 1),
          }) as any,
        ),
        'user-id',
        'workspace-id',
      ),
    ).rejects.toBeInstanceOf(PayloadTooLargeException);

    expect(storageService.upload).not.toHaveBeenCalled();
  });

  it('deletes the uploaded file when the db insert fails', async () => {
    const { service, storageService, attachmentRepo } = createService();
    attachmentRepo.insertAttachment.mockRejectedValueOnce(new Error('db down'));

    await expect(
      service.uploadPageIcon(
        Promise.resolve(
          fakeMultipartFile({
            filename: 'icon.png',
            buffer: PNG_BUFFER,
          }) as any,
        ),
        'user-id',
        'workspace-id',
      ),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(storageService.delete).toHaveBeenCalledWith(
      expect.stringContaining('workspace-id/page-icons/'),
    );
    expect(attachmentRepo.deleteAttachmentByFilePath).toHaveBeenCalled();
  });
});

describe('AttachmentController page icon routes', () => {
  describe('POST /attachments/page-icon', () => {
    it('responds with the stored attachment', async () => {
      const { controller, attachmentService } = createController();
      attachmentService.uploadPageIcon.mockResolvedValue({
        id: 'attachment-id',
        fileName: FILE_NAME,
        createdAt: CREATED_AT,
      });

      const req = {
        file: jest.fn(async () =>
          fakeMultipartFile({ filename: 'icon.png', buffer: PNG_BUFFER }),
        ),
      };
      const res = { send: jest.fn((body) => body) };

      const result = await controller.uploadPageIcon(
        req as any,
        res as any,
        { id: 'user-id' } as any,
        { id: 'workspace-id' } as any,
      );

      expect(attachmentService.uploadPageIcon).toHaveBeenCalledWith(
        expect.anything(),
        'user-id',
        'workspace-id',
      );
      expect(res.send).toHaveBeenCalledWith({
        id: 'attachment-id',
        fileName: FILE_NAME,
        createdAt: CREATED_AT,
      });
      expect(result).toEqual({
        id: 'attachment-id',
        fileName: FILE_NAME,
        createdAt: CREATED_AT,
      });
    });

    it('rejects requests without a file', async () => {
      const { controller } = createController();
      const req = { file: jest.fn(async () => undefined) };

      await expect(
        controller.uploadPageIcon(
          req as any,
          { send: jest.fn() } as any,
          { id: 'user-id' } as any,
          { id: 'workspace-id' } as any,
        ),
      ).rejects.toThrow('Invalid file upload');
    });

    it('maps a truncated multipart stream to a payload too large error', async () => {
      const { controller, attachmentService } = createController();
      attachmentService.uploadPageIcon.mockRejectedValue(
        Object.assign(new Error('request file too large'), { statusCode: 413 }),
      );

      const req = {
        file: jest.fn(async () =>
          fakeMultipartFile({ filename: 'icon.png', buffer: PNG_BUFFER }),
        ),
      };

      await expect(
        controller.uploadPageIcon(
          req as any,
          { send: jest.fn() } as any,
          { id: 'user-id' } as any,
          { id: 'workspace-id' } as any,
        ),
      ).rejects.toBeInstanceOf(PayloadTooLargeException);
    });

    it('keeps the png validation message', async () => {
      const { controller, attachmentService } = createController();
      attachmentService.uploadPageIcon.mockRejectedValue(
        new BadRequestException('Page icon must be a PNG image'),
      );

      const req = {
        file: jest.fn(async () =>
          fakeMultipartFile({ filename: 'icon.jpg', buffer: PNG_BUFFER }),
        ),
      };

      await expect(
        controller.uploadPageIcon(
          req as any,
          { send: jest.fn() } as any,
          { id: 'user-id' } as any,
          { id: 'workspace-id' } as any,
        ),
      ).rejects.toThrow('Page icon must be a PNG image');
    });
  });

  describe('GET /attachments/page-icons', () => {
    it('lists the workspace page icons', async () => {
      const { controller, attachmentRepo } = createController();
      attachmentRepo.findPageIcons.mockResolvedValue([
        {
          id: 'attachment-id',
          fileName: FILE_NAME,
          createdAt: CREATED_AT,
          creatorId: 'user-id',
          filePath: FILE_PATH,
        },
      ]);

      const result = await controller.listPageIcons({
        id: 'workspace-id',
      } as any);

      expect(attachmentRepo.findPageIcons).toHaveBeenCalledWith('workspace-id');
      expect(result).toEqual([
        {
          id: 'attachment-id',
          fileName: FILE_NAME,
          createdAt: CREATED_AT,
          creatorId: 'user-id',
        },
      ]);
    });
  });

  describe('GET /attachments/public/page-icon/:fileName', () => {
    it('streams the stored file with immutable caching', async () => {
      const { controller, attachmentRepo, storageService } = createController();
      const stream = Readable.from([PNG_BUFFER]);
      attachmentRepo.findPageIconByFileName.mockResolvedValue({
        filePath: FILE_PATH,
      });
      storageService.readStream.mockResolvedValue(stream);
      const res = { headers: jest.fn(), send: jest.fn((body) => body) };

      await controller.getPublicPageIcon(res as any, FILE_NAME);

      expect(attachmentRepo.findPageIconByFileName).toHaveBeenCalledWith(
        FILE_NAME,
      );
      expect(storageService.readStream).toHaveBeenCalledWith(FILE_PATH);
      expect(res.headers).toHaveBeenCalledWith({
        'Content-Type': 'image/png',
        'Cache-Control': 'public, max-age=31536000, immutable',
        'X-Content-Type-Options': 'nosniff',
      });
      expect(res.send).toHaveBeenCalledWith(stream);
    });

    it('rejects a malformed file name', async () => {
      const { controller, attachmentRepo } = createController();

      await expect(
        controller.getPublicPageIcon(
          { headers: jest.fn(), send: jest.fn() } as any,
          '../icon.png',
        ),
      ).rejects.toBeInstanceOf(BadRequestException);

      expect(attachmentRepo.findPageIconByFileName).not.toHaveBeenCalled();
    });

    it('answers 404 for an unknown file', async () => {
      const { controller, attachmentRepo } = createController();
      attachmentRepo.findPageIconByFileName.mockResolvedValue(undefined);

      await expect(
        controller.getPublicPageIcon(
          { headers: jest.fn(), send: jest.fn() } as any,
          FILE_NAME,
        ),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('DELETE /attachments/page-icon/:fileName', () => {
    it('deletes the icon for its creator', async () => {
      const {
        controller,
        attachmentRepo,
        attachmentService,
        workspaceAbility,
      } = createController();
      const attachment = {
        id: 'attachment-id',
        fileName: FILE_NAME,
        filePath: FILE_PATH,
        creatorId: 'user-id',
      };
      attachmentRepo.findPageIconByFileName.mockResolvedValue(attachment);

      const result = await controller.deletePageIcon(
        { id: 'user-id' } as any,
        { id: 'workspace-id' } as any,
        FILE_NAME,
      );

      expect(attachmentRepo.findPageIconByFileName).toHaveBeenCalledWith(
        FILE_NAME,
        { workspaceId: 'workspace-id', excludeDeleted: true },
      );
      expect(attachmentService.deletePageIcon).toHaveBeenCalledWith(attachment);
      expect(workspaceAbility.createForUser).not.toHaveBeenCalled();
      expect(result).toEqual({ success: true });
    });

    it('lets workspace admins delete icons uploaded by other members', async () => {
      const {
        controller,
        attachmentRepo,
        attachmentService,
        workspaceAbility,
      } = createController();
      const attachment = {
        id: 'attachment-id',
        fileName: FILE_NAME,
        filePath: FILE_PATH,
        creatorId: 'other-user-id',
      };
      attachmentRepo.findPageIconByFileName.mockResolvedValue(attachment);

      await controller.deletePageIcon(
        { id: 'admin-id' } as any,
        { id: 'workspace-id' } as any,
        FILE_NAME,
      );

      expect(workspaceAbility.createForUser).toHaveBeenCalled();
      expect(attachmentService.deletePageIcon).toHaveBeenCalledWith(attachment);
    });

    it('forbids other members from deleting the icon', async () => {
      const {
        controller,
        attachmentRepo,
        attachmentService,
        workspaceAbility,
      } = createController();
      attachmentRepo.findPageIconByFileName.mockResolvedValue({
        id: 'attachment-id',
        fileName: FILE_NAME,
        filePath: FILE_PATH,
        creatorId: 'other-user-id',
      });
      workspaceAbility.createForUser.mockReturnValueOnce({
        cannot: jest.fn(() => true),
      });

      await expect(
        controller.deletePageIcon(
          { id: 'member-id' } as any,
          { id: 'workspace-id' } as any,
          FILE_NAME,
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);

      expect(attachmentService.deletePageIcon).not.toHaveBeenCalled();
    });

    it('rejects a malformed file name', async () => {
      const { controller, attachmentRepo } = createController();

      await expect(
        controller.deletePageIcon(
          { id: 'user-id' } as any,
          { id: 'workspace-id' } as any,
          'icon.png',
        ),
      ).rejects.toBeInstanceOf(BadRequestException);

      expect(attachmentRepo.findPageIconByFileName).not.toHaveBeenCalled();
    });
  });

  describe('GET/PUT /attachments/page-icons/metadata', () => {
    it('returns sanitized metadata from workspace settings', async () => {
      const { controller } = createController();
      const result = await controller.getPageIconMetadata({
        id: 'workspace-id',
        settings: {
          pageIconLibrary: {
            categories: [
              { id: 'cat-1', name: 'Work' },
              { id: 'all', name: 'Reserved' },
            ],
            icons: {
              [FILE_NAME]: { name: 'Logo', categoryId: 'cat-1' },
              'invalid.png': { name: 'Bad' },
            },
            order: [FILE_NAME, 'invalid.png'],
          },
        },
      } as any);

      expect(result).toEqual({
        categories: [{ id: 'cat-1', name: 'Work' }],
        icons: { [FILE_NAME]: { name: 'Logo', categoryId: 'cat-1' } },
        order: [FILE_NAME],
      });
    });

    it('merges sanitized metadata into workspace settings on update', async () => {
      const { controller, workspaceRepo } = createController();
      workspaceRepo.findById.mockResolvedValue({
        id: 'workspace-id',
        settings: { existingKey: true },
      });

      const result = await controller.updatePageIconMetadata(
        { id: 'workspace-id', settings: {} } as any,
        {
          categories: [{ id: 'cat-1', name: 'Design' }],
          icons: {
            [FILE_NAME]: { name: 'Star', categoryId: 'cat-1' },
          },
          order: [FILE_NAME],
        },
      );

      expect(result).toEqual({
        categories: [{ id: 'cat-1', name: 'Design' }],
        icons: { [FILE_NAME]: { name: 'Star', categoryId: 'cat-1' } },
        order: [FILE_NAME],
      });
      expect(workspaceRepo.updateWorkspace).toHaveBeenCalledWith(
        {
          settings: {
            existingKey: true,
            pageIconLibrary: result,
          },
        },
        'workspace-id',
      );
    });
  });

  describe('AttachmentService smart page icon deletion & GC', () => {
    it('hard-deletes unreferenced page icon immediately', async () => {
      const { service, storageService, attachmentRepo } = createService();
      attachmentRepo.isPageIconReferenced.mockResolvedValue(false);

      const outcome = await service.deletePageIcon({
        id: 'att-1',
        fileName: FILE_NAME,
        filePath: FILE_PATH,
        workspaceId: 'workspace-id',
      } as any);

      expect(outcome).toBe('deleted');
      expect(storageService.delete).toHaveBeenCalledWith(FILE_PATH);
      expect(attachmentRepo.deleteAttachmentById).toHaveBeenCalledWith('att-1');
      expect(attachmentRepo.softDeleteAttachmentById).not.toHaveBeenCalled();
    });

    it('soft-deletes page icon when still referenced by pages', async () => {
      const { service, storageService, attachmentRepo } = createService();
      attachmentRepo.isPageIconReferenced.mockResolvedValue(true);

      const outcome = await service.deletePageIcon({
        id: 'att-1',
        fileName: FILE_NAME,
        filePath: FILE_PATH,
        workspaceId: 'workspace-id',
      } as any);

      expect(outcome).toBe('soft-deleted');
      expect(attachmentRepo.softDeleteAttachmentById).toHaveBeenCalledWith(
        'att-1',
      );
      expect(storageService.delete).not.toHaveBeenCalled();
      expect(attachmentRepo.deleteAttachmentById).not.toHaveBeenCalled();
    });

    it('skips GC for active (non-soft-deleted) page icons without scanning pages', async () => {
      const { service, storageService, attachmentRepo } = createService();
      attachmentRepo.findPageIconByFileName.mockResolvedValue({
        id: 'att-1',
        fileName: FILE_NAME,
        filePath: FILE_PATH,
        workspaceId: 'workspace-id',
        deletedAt: null,
      });

      await service.handleDeleteUnusedPageIcon({
        workspaceId: 'workspace-id',
        fileName: FILE_NAME,
      });

      expect(attachmentRepo.isPageIconReferenced).not.toHaveBeenCalled();
      expect(storageService.delete).not.toHaveBeenCalled();
    });

    it('keeps soft-deleted icon during GC while still referenced', async () => {
      const { service, storageService, attachmentRepo } = createService();
      attachmentRepo.findPageIconByFileName.mockResolvedValue({
        id: 'att-1',
        fileName: FILE_NAME,
        filePath: FILE_PATH,
        workspaceId: 'workspace-id',
        deletedAt: CREATED_AT,
      });
      attachmentRepo.isPageIconReferenced.mockResolvedValue(true);

      await service.handleDeleteUnusedPageIcon({
        workspaceId: 'workspace-id',
        fileName: FILE_NAME,
      });

      expect(storageService.delete).not.toHaveBeenCalled();
      expect(attachmentRepo.deleteAttachmentById).not.toHaveBeenCalled();
    });

    it('hard-deletes soft-deleted icon during GC once last reference is gone', async () => {
      const { service, storageService, attachmentRepo } = createService();
      attachmentRepo.findPageIconByFileName.mockResolvedValue({
        id: 'att-1',
        fileName: FILE_NAME,
        filePath: FILE_PATH,
        workspaceId: 'workspace-id',
        deletedAt: CREATED_AT,
      });
      attachmentRepo.isPageIconReferenced.mockResolvedValue(false);

      await service.handleDeleteUnusedPageIcon({
        workspaceId: 'workspace-id',
        fileName: FILE_NAME,
      });

      expect(storageService.delete).toHaveBeenCalledWith(FILE_PATH);
      expect(attachmentRepo.deleteAttachmentById).toHaveBeenCalledWith('att-1');
    });
  });
});
