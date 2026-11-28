import { IsEmail, IsNotEmpty, IsOptional, IsString, MinLength, IsBoolean, IsDateString, ValidateIf, MaxLength } from 'class-validator';

export class CreateClientDto {
  @IsString()
  @IsNotEmpty({ message: 'O nome é obrigatório' })
  @MaxLength(100, { message: 'Nome deve ter no máximo 100 caracteres' })
  name: string;

  @IsOptional()
  @ValidateIf((o) => o.email !== '' && o.email !== null && o.email !== undefined)
  @IsEmail({}, { message: 'Envie um e-mail válido' })
  @MaxLength(70, { message: 'E-mail deve ter no máximo 70 caracteres' })
  email?: string;

  @IsOptional()
  @IsString()
  @MinLength(6, { message: 'A senha deve ter no mínimo 6 caracteres' })
  password?: string;

  @IsOptional()
  @IsString()
  @MaxLength(18, { message: 'CPF/CNPJ deve ter no máximo 18 caracteres' })
  cpfCnpj?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20, { message: 'Telefone deve ter no máximo 20 caracteres' })
  phone?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100, { message: 'Endereço deve ter no máximo 100 caracteres' })
  address?: string;

  @IsOptional()
  @IsString()
  @MaxLength(10, { message: 'Número deve ter no máximo 10 caracteres' })
  addressNumber?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100, { message: 'Complemento deve ter no máximo 100 caracteres' })
  addressComplement?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50, { message: 'Bairro deve ter no máximo 50 caracteres' })
  neighborhood?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50, { message: 'Cidade deve ter no máximo 50 caracteres' })
  city?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50, { message: 'Estado deve ter no máximo 50 caracteres' })
  state?: string;

  @IsOptional()
  @IsString()
  @MaxLength(9, { message: 'CEP deve ter no máximo 9 caracteres' })
  zipCode?: string;

  @IsOptional()
  @IsString()
  personType?: string;

  @IsOptional()
  @IsString()
  contactType?: string;

  @IsOptional()
  @IsDateString()
  birthDate?: Date;

  @IsOptional()
  @IsString()
  userId?: string;

  @IsOptional()
  @IsString()
  companyId?: string;

  @IsOptional()
  @IsBoolean()
  canAccess?: boolean;
}

