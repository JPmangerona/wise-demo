import { Entity, DeleteDateColumn, Index, Column, PrimaryGeneratedColumn, CreateDateColumn } from 'typeorm';

@Index(['cnpj'], { unique: true, where: '"deleted_at" IS NULL' })
@Entity('companies')
export class CompanyEntity {
  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz', select: false })
  deletedAt?: Date | null;

  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'name', type: 'varchar', length: 150 })
  name: string;

  @Column({ name: 'cnpj', type: 'varchar', length: 20, nullable: true })
  cnpj: string;

  @Column({ name: 'email', type: 'varchar', length: 100, nullable: true })
  email: string;

  @Column({ name: 'phone', type: 'varchar', length: 20, nullable: true })
  phone: string;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}
