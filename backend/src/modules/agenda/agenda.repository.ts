import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, FindOptionsWhere, LessThan, MoreThan, Not } from 'typeorm';
import { AgendaEntity } from './entities/agenda.entity';
import { CreateAgendaDto } from './dto/create-agenda.dto';
import { UpdateAgendaDto } from './dto/update-agenda.dto';

@Injectable()
export class AgendaRepository {
    constructor(
        @InjectRepository(AgendaEntity)
        private readonly repository: Repository<AgendaEntity>,
    ) { }

    async findAll(where: FindOptionsWhere<AgendaEntity> | FindOptionsWhere<AgendaEntity>[]): Promise<AgendaEntity[]> {
        // Ordena por data e depois por hora de início
        return this.repository.find({ 
            where, 
            order: { date: 'ASC', startTime: 'ASC' } 
        });
    }

    async findById(id: string): Promise<AgendaEntity> {
        const agenda = await this.repository.findOne({ where: { id } });
        if (!agenda) throw new NotFoundException('Compromisso não encontrado');
        return agenda;
    }

    async create(
        dto: CreateAgendaDto,
        companyId: string,
        createdById: string
    ): Promise<AgendaEntity> {
        const agenda = this.repository.create({
            ...dto,
            companyId,
            createdById,
            assignedToId: dto.assignedToId || undefined,
        });
        return this.repository.manager.transaction('READ COMMITTED', manager =>
            this.saveInAvailableSlot(manager.getRepository(AgendaEntity), agenda)
        );
    }

    async update(id: string, dto: UpdateAgendaDto): Promise<AgendaEntity> {
        return this.repository.manager.transaction('READ COMMITTED', async manager => {
            const repository = manager.getRepository(AgendaEntity);
            const agenda = await repository.findOne({ where: { id }, lock: { mode: 'pessimistic_write' } });
            if (!agenda) throw new NotFoundException('Compromisso não encontrado');
            return this.saveInAvailableSlot(repository, repository.merge(agenda, dto));
        });
    }

    private async saveInAvailableSlot(repository: Repository<AgendaEntity>, agenda: AgendaEntity) {
        const { id, companyId, date, startTime, endTime } = agenda;
        const seconds = (time: string) => {
            const [h, m, s = 0] = time.split(':').map(Number);
            return h * 3600 + m * 60 + s;
        };
        if (!startTime || !endTime || seconds(endTime) <= seconds(startTime)) {
            throw new BadRequestException('O horário de fim deve ser posterior ao horário de início.');
        }

        // Serializa reservas da mesma agenda e dia, inclusive quando o dia ainda está vazio.
        await repository.query('SELECT pg_advisory_xact_lock(hashtext($1), hashtext($2))', [companyId, date]);
        const occupied = await repository.existsBy({
            companyId, date,
            startTime: LessThan(endTime),
            endTime: MoreThan(startTime),
            ...(id ? { id: Not(id) } : {}),
        });
        if (occupied) {
            throw new ConflictException('Já existe um evento neste horário na agenda da empresa. Escolha outro horário.');
        }
        return repository.save(agenda);
    }

    async remove(id: string): Promise<void> {
        const agenda = await this.findById(id);
        await this.repository.softRemove(agenda);
    }
}
