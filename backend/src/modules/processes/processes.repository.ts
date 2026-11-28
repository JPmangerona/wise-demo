import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, FindOptionsWhere, In, IsNull, EntityManager } from 'typeorm';
import { ProcessEntity } from './entities/process.entity';
import { UserEntity } from '../users/entities/user.entity';
import { ProcessUserEntity } from './entities/process-user.entity';
import { MovementEntity } from './entities/movement.entity';
import { CreateProcessDto } from './dto/create-process.dto';
import { UpdateProcessDto } from './dto/update-process.dto';

// O histórico contém datas brasileiras com e sem vírgula antes do horário.
function movementDateKey(date: string): number {
  const parts = /^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:,?\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?$/.exec(date.trim());
  if (!parts) return -Infinity;

  const [, day, month, year, hour = '0', minute = '0', second = '0'] = parts;
  const timestamp = Date.UTC(+year, +month - 1, +day, +hour, +minute, +second);
  const parsed = new Date(timestamp);
  if (parsed.getUTCMonth() !== +month - 1 || parsed.getUTCDate() !== +day ||
      +hour > 23 || +minute > 59 || +second > 59) return -Infinity;
  return timestamp;
}

@Injectable()
export class ProcessesRepository {
  constructor(
    @InjectRepository(ProcessEntity)
    private readonly repository: Repository<ProcessEntity>,
    @InjectRepository(MovementEntity)
    private readonly movementRepository: Repository<MovementEntity>,
  ) {}

  async findAll(where: FindOptionsWhere<ProcessEntity> | FindOptionsWhere<ProcessEntity>[]): Promise<ProcessEntity[]> {
    return this.repository.find({
      where,
      relations: ['processUsers'],
      order: { createdAt: 'DESC' },
    });
  }

  async findById(id: string): Promise<ProcessEntity> {
    const process = await this.repository.findOne({
      where: { id },
      relations: ['processUsers'],
    });
    if (!process) throw new NotFoundException('Processo não encontrado');
    return process;
  }

  async create(
    dto: CreateProcessDto,
    companyId: string,
    createdById: string,
  ): Promise<ProcessEntity> {
    const { userIds, clientId, ...processData } = dto;

    const id = await this.repository.manager.transaction(async manager => {
      const process = manager.create(ProcessEntity, {
        ...processData, companyId, createdById, clientId: clientId || undefined,
      });
      await manager.save(process);
      await this.addUsers(manager, process, userIds || []);
      return process.id;
    });
    return this.findById(id);
  }

  private async addUsers(manager: EntityManager, process: ProcessEntity, userIds: string[]) {
    const ids = [...new Set(userIds)];
    if (!ids.length) return;
    const users = await manager.find(UserEntity, {
      select: { id: true },
      where: { id: In(ids), companyId: process.companyId },
      order: { id: 'ASC' },
      lock: { mode: 'pessimistic_read' },
    });
    if (users.length !== ids.length) throw new NotFoundException('Responsável não encontrado');
    await manager.insert(ProcessUserEntity, users.map(user => ({ processId: process.id, userId: user.id })));
  }

  async update(id: string, dto: UpdateProcessDto): Promise<ProcessEntity> {
    const { userIds, ...processData } = dto;
    await this.repository.manager.transaction(async manager => {
      const process = await manager.findOne(ProcessEntity, {
        where: { id }, lock: { mode: 'pessimistic_write' },
      });
      if (!process) throw new NotFoundException('Processo não encontrado');
      Object.assign(process, processData);
      await manager.save(process);
      if (userIds !== undefined) {
        await manager.softDelete(ProcessUserEntity, { processId: id, deletedAt: IsNull() });
        await this.addUsers(manager, process, userIds || []);
      }
    });
    return this.findById(id);
  }

  async remove(id: string): Promise<void> {
    await this.repository.manager.transaction(async manager => {
      const result = await manager.softDelete(ProcessEntity, { id, deletedAt: IsNull() });
      if (!result.affected) throw new NotFoundException('Processo não encontrado');
      const related = { processId: id, deletedAt: IsNull() };
      await manager.softDelete(MovementEntity, related);
      await manager.softDelete(ProcessUserEntity, related);
    });
  }

  async findMovementsByProcessIds(processIds: string[]): Promise<MovementEntity[]> {
    if (processIds.length === 0) return [];
    const movements = await this.movementRepository.find({
      where: { processId: In(processIds) },
      order: { createdAt: 'DESC', id: 'DESC' },
    });
    return movements
      .map(movement => ({ movement, timestamp: movementDateKey(movement.date) }))
      .sort((a, b) => a.timestamp === b.timestamp ? 0 : b.timestamp - a.timestamp)
      .map(({ movement }) => movement);
  }

  async createMovement(
    dto: { processId: string; date: string; origin: string; description: string; status?: string },
    companyId: string,
  ): Promise<MovementEntity> {
    return this.repository.manager.transaction(async manager => {
      const process = await manager.findOne(ProcessEntity, {
        select: { id: true }, where: { id: dto.processId, companyId }, lock: { mode: 'pessimistic_read' },
      });
      if (!process) throw new NotFoundException('Processo não encontrado');
      const movement = manager.create(MovementEntity, {
        ...dto,
        companyId,
        status: (dto.status || 'PENDING') as any,
        origin: (dto.origin || 'MANUAL').toUpperCase() as any,
      });
      return manager.save(movement);
    });
  }

  async validateMovement(id: string, companyId: string): Promise<MovementEntity> {
    const movement = await this.movementRepository.findOne({ where: { id, companyId } });
    if (!movement) throw new NotFoundException('Movimentação não encontrada');
    movement.status = 'VALIDATED';
    return this.movementRepository.save(movement);
  }

  async validateMovements(ids: string[], companyId: string): Promise<void> {
    if (ids.length === 0) return;
    await this.movementRepository.update({ id: In(ids), companyId, deletedAt: IsNull() }, { status: 'VALIDATED' });
  }

  async removeMovement(id: string, companyId: string): Promise<void> {
    const movement = await this.movementRepository.findOne({ where: { id, companyId } });
    if (!movement) throw new NotFoundException('Movimentação não encontrada');
    await this.movementRepository.softRemove(movement);
  }
}
