# 📘 Guia de Estudos Completo — Demo Wise (Wise App)

> **Documento de Estudo da Arquitetura, Regras de Negócio, Fluxo de Dados, Integrações com Tribunais e Frontend**
> **Stack:** Backend NestJS 11 + TypeORM + PostgreSQL (Supabase) | Frontend Next.js 16 (App Router) + React 19 + Tailwind CSS 4

---

## 1. Visão Geral da Aplicação (O que é o Demo Wise / Wise App)

O **Demo Wise** (apresentado visualmente na interface como **Wise App — Management System**) é uma plataforma **LegalTech** desenvolvida para centralizar, organizar e automatizar a gestão operacional, jurídica e financeira de um escritório de advocacia.

### 1.1. Os 5 Pilares Reais Implementados no Sistema

| Pilar | Módulos (Backend) | Telas (Frontend) | O que faz na prática |
| :--- | :--- | :--- | :--- |
| **1. Jurídico (Casos e Andamentos)** | `ProcessesModule` (`/processes`) | `/processos` e `/movimentacoes` | Cadastro de processos (padrão CNJ 20 dígitos), vínculo N:M com advogados responsáveis (`process_users`), vínculo com cliente, máquina de estados do processo, histórico de movimentações (`PENDING` / `VALIDATED`) e sincronização com **DataJud (CNJ)** e **Infosimples**. |
| **2. Produtividade Operacional** | `AgendaModule` (`/agenda`) e `TasksModule` (`/tasks`) | `/agenda` e `/tarefa` | Agenda de compromissos (audiências, reuniões, prazos) com bloqueio de conflito de horário (`409 Conflict`) e sistema de tarefas com prioridades, máquina de estados rígida e visibilidade filtrada por cargo (`ADMIN` vs `STAFF`). |
| **3. CRM (Contatos)** | `ClientsModule` (`/clients` e `/contacts`) | `/contatos` | Cadastro unificado de **Clientes** e **Fornecedores** (Pessoa Física ou Jurídica), busca de CEP via ViaCEP, endereço completo, CPF/CNPJ e rastreio de qual usuário cadastrou (`userId`). |
| **4. Financeiro** | `FinancialModule` (`/financial`) | `/financeiro` e `/relatorios` | Controle unificado de Receitas (`REVENUE`) e Despesas (`EXPENSE`) com métodos de pagamento (`PIX`, `BOLETO`, `TRANSFER`, `CREDIT_CARD`, `CASH`), status (`PENDING`, `PAID`, `OVERDUE`, `CANCELED`) e exclusão lógica (*soft-delete*). |
| **5. Segurança, Equipe e Empresa** | `AuthModule`, `UsersModule`, `CompaniesModule` | `/login` e `/usuarios` | Autenticação via **JWT**, senhas criptografadas com `bcryptjs`, proteção global de rotas (`JwtAuthGuard`), controle de acesso (`ADMIN` e `STAFF`) e isolamento de dados por escritório (`companyId`). |

---

## 2. Atenção nos Estudos: Diferenças entre o `REGRAS.md` e o Código Real

O arquivo `REGRAS.md` na raiz serviu como especificação inicial, mas **o código real evoluiu muito além dele**:

| Ponto de Análise | O que dizia o `REGRAS.md` (Antigo) | Como está no Código Real Atual (Implementado) |
| :--- | :--- | :--- |
| **Autenticação JWT** | Marcado como *(Planejado / Não implementado)*. | **100% Implementado e Ativo Globalmente!** O `AuthModule` gera o token em `POST /api/v1/auth/login` e o `JwtAuthGuard` bloqueia qualquer rota que não tenha o decorator `@Public()`. |
| **Módulo Financeiro** | Dois módulos separados: `revenues` (`/revenues`) e `expenses` (`/expenses`). | **Unificado no `FinancialModule` (`/api/v1/financial`)!** Usa a tabela `financial_records` com a coluna `type` (`REVENUE` ou `EXPENSE`) e filtro via query string `?type=`. |
| **Processos e Movimentações** | Não existia na especificação original. | **Implementado no `ProcessesModule` (`/api/v1/processes`)!** Inclui 3 tabelas (`processes`, `process_users`, `movements`) e integração real com **DataJud (CNJ)** e **Infosimples**. |
| **Portas de Execução** | Backend na `3000` e Frontend padrão. | Backend roda na porta **`3002`** localmente (ou `5000` no Railway, configurado em `main.ts`) e Frontend roda na porta **`3003`** (`next dev --webpack -p 3003`). |
| **Rotas do Painel Frontend** | Listava `/acessos`, `/receita`, `/despesa`, `/dashboard`. | As páginas reais em `frontend/src/app/(admin)/` são: `/agenda`, `/tarefa`, `/processos`, `/movimentacoes`, `/contatos`, `/financeiro`, `/relatorios` e `/usuarios`. |
| **Rotas de Contatos** | Apenas `/clients` (tabela `clients`). | O controller aceita **ambas as rotas** `@Controller(['clients', 'contacts'])` e salva na tabela **`contacts`**, diferenciando `contactType` (`Cliente` ou `Fornecedor`). |

---

## 3. Arquitetura Full-Stack e Ciclo de Vida de uma Requisição

```text
[1. FRONTEND - Página React (ex: /tarefa/page.tsx)]
    │  Usuário preenche o Modal e clica em "Salvar".
    │  A página chama: api.post('/tasks', payload)
    ▼
[2. FRONTEND - Interceptor do Axios (frontend/src/services/api.ts)]
    │  Lê localStorage.getItem('token')
    │  Injeta automaticamente o header: Authorization: Bearer <token_jwt>
    │  Envia HTTP POST para http://localhost:3002/api/v1/tasks
    ▼
[3. BACKEND - LoggerMiddleware (backend/src/middleware/logger.middleware.ts)]
    │  Intercepta todas as rotas ('*') e registra no console ao finalizar:
    │  Método, URL, StatusCode, Content-Length, User-Agent e IP.
    ▼
[4. BACKEND - JwtAuthGuard Global (backend/src/modules/auth/guards/jwt-auth.guard.ts)]
    │  Verifica via Reflector se o método/controller tem o decorator @Public().
    │  Se NÃO for @Public(): aciona a JwtStrategy (Passport).
    │  A JwtStrategy valida a assinatura com JWT_SECRET e a validade do token,
    │  e injeta no request: req.user = { id, email, role, companyId }.
    ▼
[5. BACKEND - ValidationPipe Global (backend/src/main.ts)]
    │  Valida o body JSON contra a classe DTO (ex: CreateTaskDto):
    │  - whitelist: true (remove campos extras não declarados no DTO)
    │  - forbidNonWhitelisted: true (retorna 400 Bad Request se enviarem campo desconhecido)
    │  - transform: true (converte tipos primitivos automaticamente)
    ▼
[6. BACKEND - Controller (ex: TasksController)]
    │  Recebe o DTO validado (@Body) e o usuário autenticado (@Request() req).
    │  NÃO faz regra de negócio: apenas repassa para this.tasksService.create(dto, req.user).
    ▼
[7. BACKEND - Service (ex: TasksService)]
    │  Aplica as regras de negócio, máquinas de estado e isolamento de segurança:
    │  - Garante que a tarefa pertence a req.user.companyId
    │  - Registra req.user.id como criador (createdById)
    ▼
[8. BACKEND - Repository (ex: TasksRepository) + TypeORM]
    │  Única camada que conversa com o TypeORM (this.repository.create / save / find).
    │  Executa a query SQL parametrizada via SSL no PostgreSQL (Supabase).
    ▼
[9. RESPOSTA AO FRONTEND]
    │  Retorna JSON com status 201 Created. Se retornasse 401 Unauthorized,
    │  o Interceptor de Response do Axios limparia o token e redirecionaria para /login.
```

---

## 4. Anatomia Detalhada do Backend (`backend/src/`)

Cada módulo em `backend/src/modules/` segue a divisão em **4 camadas**:
1. **Module (`*.module.ts`):** Registra as entidades no `TypeOrmModule.forFeature([...])` e conecta Controller, Service e Repository.
2. **Controller (`*.controller.ts`):** Define rotas HTTP, decorators do Swagger e extrai dados da requisição.
3. **Service (`*.service.ts`):** Contém todas as regras de negócio, máquinas de estado, validações de permissão (`companyId` e `role`) e integrações externas.
4. **Repository (`*.repository.ts`):** Único ponto que acessa o `Repository<Entity>` do TypeORM.

### 4.1. Regras de Negócio por Módulo

- **`AuthModule` (`/api/v1/auth`):**
  - `POST /auth/login` é marcado com `@Public()`.
  - Normaliza o e-mail (`trim().toLowerCase()`), verifica se o usuário existe, se `isActive === true`, compara a senha com `bcrypt.compare(password, user.passwordHash)` e assina um JWT válido por `1d` com `{ sub, email, role, companyId }`.
- **`UsersModule` (`/api/v1/users`):**
  - Na criação (`POST /users`), força `role = 'STAFF'` e `companyId = creator.companyId`, criptografando a senha com `bcrypt.hash(password, 10)`.
  - Na edição (`PUT /users/:id`), bloqueia qualquer tentativa de mudar `role` para algo diferente de `STAFF`.
- **`ClientsModule` (`/api/v1/clients` e `/api/v1/contacts`):**
  - Salva na tabela `contacts` (`ClientEntity`), vinculando automaticamente `companyId = user.companyId` e `userId = user.id`. Diferencia `Cliente` e `Fornecedor` pelo campo `contactType`.
- **`TasksModule` (`/api/v1/tasks`):**
  - **Isolamento por Cargo:** `ADMIN` vê todas as tarefas da empresa; `STAFF` vê apenas tarefas onde `createdById === user.id` OU `assignedToId === user.id`.
  - **Máquina de Estados:**
    - `PENDING` → só vai para `IN_PROGRESS` ou `CANCELED`.
    - `IN_PROGRESS` → pode ir para `PENDING`, `COMPLETED` ou `CANCELED`.
    - `COMPLETED` e `CANCELED` → **estados finais** (não permitem novas transições).
- **`AgendaModule` (`/api/v1/agenda`):**
  - Mesmo isolamento por cargo (`ADMIN` vs `STAFF`).
  - **Bloqueio de Conflito de Horário (`409 ConflictException`):** Impede criar dois compromissos na mesma `date` e mesmo `startTime` para o criador ou para o usuário designado (`assignedToId`).
- **`FinancialModule` (`/api/v1/financial`):**
  - Tabela `financial_records`. Suporta filtro `?type=REVENUE` ou `?type=EXPENSE`.
  - Usa **Soft Delete** (`@DeleteDateColumn({ name: 'deleted_at' })` + `softRemove`), preservando histórico no banco.
- **`ProcessesModule` (`/api/v1/processes`):**
  - Gerencia 3 tabelas: `processes`, `process_users` (N:M com advogados) e `movements` (andamentos `PENDING` ou `VALIDATED`).
  - **Máquina de Estados do Processo:**
    - Todo processo nasce `ATIVO`.
    - `ATIVO` → `SUSPENSO`, `ENCERRADO` ou `ARQUIVADO`.
    - `SUSPENSO` → `ATIVO` ou `ARQUIVADO`.
    - `ENCERRADO` → `ARQUIVADO`.
    - `ARQUIVADO` → **estado final** (não permite transições).

---

## 5. Integrações com Tribunais: DataJud (CNJ) vs Infosimples

O `ProcessesService` decodifica os **20 dígitos do número CNJ** (`NNNNNNN-DD.AAAA.J.TR.OOOO`), extraindo o segmento `J` (`substring(13, 14)`) e o tribunal `TR` (`substring(14, 16)`):

| Critério | API DataJud (CNJ) — `GET /processes/datajudi` | API Infosimples — `GET /processes/infosimples` |
| :--- | :--- | :--- |
| **Funcionamento** | Consulta a base nacional do CNJ (`api-publica.datajud.cnj.jus.br`) via Elasticsearch. | Scraping em tempo real (RPA) no portal do Tribunal Estadual (`api.infosimples.com`) usando `INFOSIMPLES_TOKEN`. |
| **Cobertura** | **Nacional:** TJs (`J=8`), TRFs (`J=4`, inclui TRF4), TRTs (`J=5`), STJ (`J=3`) e STF (`J=1`). | **Apenas TJs Estaduais (`J=8`):** TJPR, TJSP (1º e 2º grau), TJRJ, TJMG, TJRS, TJSC, TJMS. Bloqueia TRF4 e TRTs orientando usar o DataJud. |
| **Dados e LGPD** | Possui delay de sincronização e **omite nomes de partes e advogados** (LGPD). | **Tempo Real (Live):** Traz comarca, vara, juiz, partes (autor/réu) e texto integral das movimentações públicas. |
| **Custo** | **Gratuito**. | **Pré-pago** (~R$ 0,20 por consulta com código 200). |

---

## 6. Anatomia do Frontend (`frontend/src/`)

- **Rotas Públicas:** `/` (`app/page.tsx` — Landing Page) e `/login` (`app/login/page.tsx` — Autenticação).
- **Grupo Autenticado `(admin)` (`app/(admin)/layout.tsx`):** Renderiza `Sidebar.tsx` (menu retrátil) e `Header.tsx` (cabeçalho contextual).
- **Comunicação via Custom Events (`window.dispatchEvent`):**
  1. **`'open-new-modal'`:** Disparado pelo botão de ação no `Header.tsx` ("Novo Processo", "Nova Tarefa", "Novo Contato", "Novo Lançamento", "Novo Evento") e escutado pela página ativa para abrir seu `<Modal />`.
  2. **`'wise-process-groups-updated'` (`MOVEMENT_UPDATE_EVENT`):** Disparado por `services/movementStorage.ts` sempre que uma nova movimentação é adicionada, atualizando os contadores e listas em tempo real.

---

## 7. Roteiro Prático de Estudos (Passo a Passo)

1. **Etapa 1 (Fundação Backend):** Leia `backend/src/main.ts`, `backend/src/app.module.ts`, `backend/src/config/supabase.config.ts` e `backend/src/middleware/logger.middleware.ts`.
2. **Etapa 2 (Fluxo de Autenticação Ponta a Ponta):** Leia `backend/src/modules/auth/` (`auth.service.ts`, `jwt.strategy.ts`, `jwt-auth.guard.ts`, `public.decorator.ts`) e conecte com `frontend/src/services/api.ts` e `frontend/src/app/login/page.tsx`.
3. **Etapa 3 (Regras Operacionais e Máquinas de Estado):** Leia `tasks.service.ts`, `agenda.service.ts`, `users.service.ts`, `clients.service.ts` e `financial.service.ts`.
4. **Etapa 4 (Núcleo Jurídico e APIs de Tribunais):** Leia `backend/src/modules/processes/processes.service.ts`, `processes.repository.ts` e `backend/DOCUMENTACAO_APIS.md`.
5. **Etapa 5 (Interface e Eventos no Frontend):** Leia `frontend/src/types/index.ts`, `Header.tsx`, `Sidebar.tsx`, `movementStorage.ts`, `processos/page.tsx` e `movimentacoes/page.tsx`.

