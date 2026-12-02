import {
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';
import { TemplateScope } from '@docmost/db/repos/template/template.repo';

export const TEMPLATE_SCOPES: TemplateScope[] = [
  'all',
  'workspace',
  'space',
  'mine',
];

export class TemplateListDto {
  @IsOptional()
  @IsIn(TEMPLATE_SCOPES)
  scope?: TemplateScope;

  @IsOptional()
  @IsUUID()
  spaceId?: string;
}

export class TemplateInfoDto {
  @IsUUID()
  templateId: string;
}

export class CreateTemplateDto {
  @IsOptional()
  @IsString()
  @MaxLength(255)
  title?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  icon?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsUUID()
  spaceId?: string | null;

  @IsOptional()
  content?: string | object;
}

export class UpdateTemplateDto {
  @IsUUID()
  templateId: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  title?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  icon?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsUUID()
  spaceId?: string | null;

  @IsOptional()
  content?: string | object;
}

export class DeleteTemplateDto {
  @IsUUID()
  templateId: string;
}
