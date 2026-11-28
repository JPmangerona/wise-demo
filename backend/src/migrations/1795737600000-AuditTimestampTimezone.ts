import { MigrationInterface, QueryRunner } from 'typeorm';

export class AuditTimestampTimezone1795737600000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await this.convert(queryRunner, 'timestamp without time zone', 'timestamptz');
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await this.convert(queryRunner, 'timestamp with time zone', 'timestamp');
  }

  private async convert(
    queryRunner: QueryRunner,
    sourceType: string,
    targetType: 'timestamp' | 'timestamptz',
  ): Promise<void> {
    // Os timestamps legados representam UTC. A conversão usa esse fuso
    // explicitamente, independentemente do fuso da conexão.
    const statements: { ddl: string }[] = await queryRunner.query(`
      SELECT format('ALTER TABLE %I.%I %s', table_schema, table_name,
        string_agg(format('ALTER COLUMN %I TYPE %s USING %I AT TIME ZONE %L',
          column_name, $2::text, column_name, 'UTC'), ', ' ORDER BY ordinal_position)
      ) AS ddl
      FROM information_schema.columns
      WHERE table_schema = current_schema()
        AND table_name IN ('users', 'contacts', 'companies', 'tasks', 'agenda',
                           'financial_records', 'processes', 'process_users', 'movements')
        AND column_name IN ('created_at', 'updated_at', 'deleted_at')
        AND data_type = $1
      GROUP BY table_schema, table_name
      ORDER BY table_name
    `, [sourceType, targetType]);

    // A view legada clients expõe contacts.created_at como timestamp UTC.
    // CREATE OR REPLACE preserva o objeto, seus privilégios e as views dependentes.
    const [view] = await queryRunner.query(`
      SELECT pg_get_viewdef(v.oid, false) AS definition,
             format('%I.%I', n.nspname, v.relname) AS name
      FROM pg_class v JOIN pg_namespace n ON n.oid = v.relnamespace
      WHERE n.nspname = current_schema() AND v.relname = 'clients' AND v.relkind = 'v'
        AND EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_schema = current_schema() AND table_name = 'contacts'
            AND column_name = 'created_at' AND data_type = $1
        )
    `, [sourceType]);
    let restoredDefinition: string | undefined;
    if (view) {
      const field = targetType === 'timestamptz'
        ? /^(\s*)(?:contacts\.)?created_at,/m
        : /^(\s*)\(?(?:contacts\.)?created_at AT TIME ZONE 'UTC'(?:::text)?\)? AS created_at,/m;
      if (!field.test(view.definition)) {
        throw new Error('Definição inesperada de clients.created_at. Confira a view antes de migrar.');
      }
      const temporary = view.definition.replace(field, '$1NULL::timestamp AS created_at,');
      restoredDefinition = view.definition.replace(field, targetType === 'timestamptz'
        ? "$1contacts.created_at AT TIME ZONE 'UTC' AS created_at,"
        : '$1contacts.created_at,');
      await queryRunner.query(`CREATE OR REPLACE VIEW ${view.name} AS ${temporary}`);
    }
    for (const { ddl } of statements) {
      await queryRunner.query(ddl);
    }
    if (restoredDefinition) {
      await queryRunner.query(`CREATE OR REPLACE VIEW ${view.name} AS ${restoredDefinition}`);
    }
  }
}
