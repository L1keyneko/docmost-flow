import { Injectable } from '@nestjs/common';
import { InjectKysely } from 'nestjs-kysely';
import { KyselyDB, KyselyTransaction } from '@docmost/db/types/kysely.types';
import { dbOrTx } from '@docmost/db/utils';
import {
  InsertableTemplate,
  Page,
  Template,
  UpdatableTemplate,
} from '@docmost/db/types/entity.types';
import { PaginationOptions } from '../../pagination/pagination-options';
import { executeWithCursorPagination } from '@docmost/db/pagination/cursor-pagination';
import { ExpressionBuilder, sql } from 'kysely';
import { DB } from '@docmost/db/types/db';
import { jsonObjectFrom } from 'kysely/helpers/postgres';

export type TemplateScope = 'all' | 'workspace' | 'space' | 'mine';

@Injectable()
export class TemplateRepo {
  private baseFields: Array<keyof Template> = [
    'id',
    'title',
    'description',
    'icon',
    'spaceId',
    'workspaceId',
    'creatorId',
    'lastUpdatedById',
    'createdAt',
    'updatedAt',
  ];

  constructor(@InjectKysely() private readonly db: KyselyDB) {}

  async findById(
    templateId: string,
    workspaceId: string,
    opts?: { includeContent?: boolean; trx?: KyselyTransaction },
  ): Promise<Template> {
    const db = dbOrTx(this.db, opts?.trx);

    const query = db
      .selectFrom('templates')
      .select(this.baseFields)
      .$if(opts?.includeContent ?? false, (qb) => qb.select('content'))
      .select((eb) => [this.withCreator(eb)])
      .where('id', '=', templateId)
      .where('workspaceId', '=', workspaceId);

    return query.executeTakeFirst() as Promise<Template>;
  }

  async findTemplates(
    workspaceId: string,
    accessibleSpaceIds: string[],
    pagination: PaginationOptions,
    opts?: { spaceId?: string | null },
  ) {
    let query = this.db
      .selectFrom('templates')
      .select(this.baseFields)
      .select((eb) => [this.withCreator(eb)])
      .where('workspaceId', '=', workspaceId);

    if (opts?.spaceId === null) {
      query = query.where('spaceId', 'is', null);
    } else if (opts?.spaceId) {
      if (!accessibleSpaceIds.includes(opts.spaceId)) {
        query = query.where(sql<boolean>`false`);
      } else {
        query = query.where('spaceId', '=', opts.spaceId);
      }
    } else {
      query = query.where((eb) =>
        eb.or([
          eb('spaceId', 'is', null),
          ...(accessibleSpaceIds.length > 0
            ? [eb('spaceId', 'in', accessibleSpaceIds)]
            : []),
        ]),
      );
    }

    if (pagination.query) {
      const searchTerm = `%${pagination.query}%`;
      query = query.where((eb) =>
        eb.or([
          eb(sql`f_unaccent(title)`, 'ilike', sql`f_unaccent(${searchTerm})`),
          eb(
            sql`f_unaccent(description)`,
            'ilike',
            sql`f_unaccent(${searchTerm})`,
          ),
        ]),
      );
    }

    return executeWithCursorPagination(query, {
      perPage: pagination.limit,
      cursor: pagination.cursor,
      beforeCursor: pagination.beforeCursor,
      fields: [
        { expression: 'title', direction: 'asc' },
        { expression: 'id', direction: 'asc' },
      ],
      parseCursor: (cursor) => ({
        title: cursor.title,
        id: cursor.id,
      }),
    });
  }

  /**
   * Template library listing used by the template page and the template picker.
   * `scope` selects the library tab: all accessible templates, workspace
   * templates, templates of a single space, or templates created by the user.
   */
  async findTemplatesForLibrary(
    workspaceId: string,
    userId: string,
    accessibleSpaceIds: string[],
    pagination: PaginationOptions,
    opts?: { scope?: TemplateScope; spaceId?: string },
  ) {
    const scope = opts?.scope ?? 'all';

    let query = this.db
      .selectFrom('templates')
      .select(this.baseFields)
      .select((eb) => [
        this.withCreator(eb),
        this.withLastUpdatedBy(eb),
      ])
      .where('workspaceId', '=', workspaceId);

    const accessibleSpacesFilter = (eb: ExpressionBuilder<DB, 'templates'>) =>
      eb.or([
        eb('spaceId', 'is', null),
        ...(accessibleSpaceIds.length > 0
          ? [eb('spaceId', 'in', accessibleSpaceIds)]
          : []),
      ]);

    if (scope === 'workspace') {
      query = query.where('spaceId', 'is', null);
    } else if (scope === 'space') {
      if (!opts?.spaceId || !accessibleSpaceIds.includes(opts.spaceId)) {
        query = query.where(sql<boolean>`false`);
      } else {
        query = query.where('spaceId', '=', opts.spaceId);
      }
    } else if (scope === 'mine') {
      query = query
        .where('creatorId', '=', userId)
        .where((eb) => accessibleSpacesFilter(eb));
    } else if (opts?.spaceId) {
      if (!accessibleSpaceIds.includes(opts.spaceId)) {
        query = query.where(sql<boolean>`false`);
      } else {
        query = query.where((eb) =>
          eb.or([eb('spaceId', 'is', null), eb('spaceId', '=', opts.spaceId)]),
        );
      }
    } else {
      query = query.where((eb) => accessibleSpacesFilter(eb));
    }

    if (pagination.query) {
      const searchTerm = `%${pagination.query}%`;
      query = query.where((eb) =>
        eb.or([
          eb(sql`f_unaccent(title)`, 'ilike', sql`f_unaccent(${searchTerm})`),
          eb(
            sql`f_unaccent(description)`,
            'ilike',
            sql`f_unaccent(${searchTerm})`,
          ),
        ]),
      );
    }

    // The "Created by me" tab is ordered by creation time, every other tab by
    // the last update so recently edited templates come first.
    if (scope === 'mine') {
      return executeWithCursorPagination(query, {
        perPage: pagination.limit,
        cursor: pagination.cursor,
        beforeCursor: pagination.beforeCursor,
        fields: [
          { expression: 'createdAt', direction: 'desc' },
          { expression: 'id', direction: 'desc' },
        ],
        parseCursor: (cursor) => ({
          createdAt: new Date(cursor.createdAt),
          id: cursor.id,
        }),
      });
    }

    return executeWithCursorPagination(query, {
      perPage: pagination.limit,
      cursor: pagination.cursor,
      beforeCursor: pagination.beforeCursor,
      fields: [
        { expression: 'updatedAt', direction: 'desc' },
        { expression: 'id', direction: 'desc' },
      ],
      parseCursor: (cursor) => ({
        updatedAt: new Date(cursor.updatedAt),
        id: cursor.id,
      }),
    });
  }

  async insertTemplate(
    insertableTemplate: InsertableTemplate,
    trx?: KyselyTransaction,
  ): Promise<{ id: string }> {
    const db = dbOrTx(this.db, trx);
    return db
      .insertInto('templates')
      .values(insertableTemplate)
      .returning('id')
      .executeTakeFirst();
  }

  async updateTemplate(
    updatableTemplate: UpdatableTemplate,
    templateId: string,
    workspaceId: string,
    trx?: KyselyTransaction,
  ): Promise<void> {
    const db = dbOrTx(this.db, trx);
    await db
      .updateTable('templates')
      .set({
        ...updatableTemplate,
        // Each save needs a distinct revision at the API's millisecond precision.
        updatedAt: sql<Date>`greatest(clock_timestamp(), updated_at + interval '1 millisecond')`,
      })
      .where('id', '=', templateId)
      .where('workspaceId', '=', workspaceId)
      .execute();
  }

  async deleteTemplate(
    templateId: string,
    workspaceId: string,
    trx?: KyselyTransaction,
  ): Promise<void> {
    const db = dbOrTx(this.db, trx);
    await db
      .deleteFrom('templates')
      .where('id', '=', templateId)
      .where('workspaceId', '=', workspaceId)
      .execute();
  }

  withCreator(eb: ExpressionBuilder<DB, 'templates'>) {
    return jsonObjectFrom(
      eb
        .selectFrom('users')
        .select(['users.id', 'users.name', 'users.avatarUrl'])
        .whereRef('users.id', '=', 'templates.creatorId'),
    ).as('creator');
  }

  withLastUpdatedBy(eb: ExpressionBuilder<DB, 'templates'>) {
    return jsonObjectFrom(
      eb
        .selectFrom('users')
        .select(['users.id', 'users.name', 'users.avatarUrl'])
        .whereRef('users.id', '=', 'templates.lastUpdatedById'),
    ).as('lastUpdatedBy');
  }
}
