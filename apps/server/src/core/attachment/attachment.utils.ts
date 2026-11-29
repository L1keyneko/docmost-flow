import { MultipartFile } from '@fastify/multipart';
import * as path from 'path';
import { validate as isValidUUID } from 'uuid';
import { AttachmentType } from './attachment.constants';
import { bufferMultipartFile, sanitizeFileName } from '../../common/helpers';
import { getMimeType } from '../../common/helpers';

export interface PreparedFile {
  buffer?: Buffer;
  fileName: string;
  fileSize: number;
  fileExtension: string;
  mimeType: string;
  multiPartFile?: MultipartFile;
}

export async function prepareFile(
  filePromise: Promise<MultipartFile>,
  options: { skipBuffer?: boolean } = {},
): Promise<PreparedFile> {
  const file = await filePromise;

  if (!file) {
    throw new Error('No file provided');
  }

  try {
    let buffer: Buffer | undefined;
    let fileSize = 0;

    if (!options.skipBuffer) {
      buffer = await bufferMultipartFile(file);
      fileSize = buffer.length;
    }

    const sanitizedFilename = sanitizeFileName(file.filename);
    const fileName = sanitizedFilename.slice(0, 255);
    const fileExtension = path.extname(file.filename).toLowerCase();

    return {
      buffer,
      fileName,
      fileSize,
      fileExtension,
      mimeType: getMimeType(file.filename),
      multiPartFile: file,
    };
  } catch (error) {
    throw error;
  }
}

export function validateFileType(
  fileExtension: string,
  allowedTypes: string[],
) {
  if (!allowedTypes.includes(fileExtension)) {
    throw new Error('Invalid file type');
  }
}

export function getAttachmentFolderPath(
  type: AttachmentType,
  workspaceId: string,
): string {
  switch (type) {
    case AttachmentType.Avatar:
      return `${workspaceId}/avatars`;
    case AttachmentType.WorkspaceIcon:
      return `${workspaceId}/workspace-logos`;
    case AttachmentType.SpaceIcon:
      return `${workspaceId}/space-logos`;
    case AttachmentType.File:
      return `${workspaceId}/files`;
    case AttachmentType.Chat:
      return `${workspaceId}/chat-files`;
    case AttachmentType.PageIcon:
      return `${workspaceId}/page-icons`;
    default:
      return `${workspaceId}/files`;
  }
}

// Page icons are always stored as <uuid>.png
export function isValidPageIconFileName(fileName: string): boolean {
  if (!fileName) {
    return false;
  }

  const ext = path.extname(fileName);
  const nameWithoutExt = path.basename(fileName, ext);

  return (
    ext === '.png' &&
    isValidUUID(nameWithoutExt) &&
    `${nameWithoutExt}${ext}` === fileName
  );
}

const PAGE_ICON_IMAGE_PREFIX = 'img:';

export function extractCustomPageIconFileName(
  icon?: string | null,
): string | null {
  if (!icon || !icon.startsWith(PAGE_ICON_IMAGE_PREFIX)) {
    return null;
  }
  const fileName = icon.slice(PAGE_ICON_IMAGE_PREFIX.length);
  return isValidPageIconFileName(fileName) ? fileName : null;
}

const PNG_SIGNATURE = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
]);

export function isPngBuffer(buffer?: Buffer): boolean {
  return (
    Boolean(buffer) &&
    buffer.length >= PNG_SIGNATURE.length &&
    buffer.subarray(0, PNG_SIGNATURE.length).equals(PNG_SIGNATURE)
  );
}

export const validAttachmentTypes = Object.values(AttachmentType);
