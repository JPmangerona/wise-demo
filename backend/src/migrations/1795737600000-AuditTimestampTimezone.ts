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

    for (const { ddl } of statements) {
      await queryRunner.query(ddl);
    }
  }
}
