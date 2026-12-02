-- Baseline V1 anterior às migrations incrementais. MySQL 8.4/InnoDB/utf8mb4.

-- Revisado a partir dos mapeamentos V1; não contém contas nem dados de demonstração.

-- Não aplicar manualmente sobre banco existente; usar Flyway em schema vazio.

create table api_key (
    created_at datetime(6) not null,
    expires_at datetime(6),
    id bigint not null auto_increment,
    last_used_at datetime(6),
    revoked_at datetime(6),
    usuario_id bigint,
    key_prefix varchar(20) not null,
    key_hash varchar(64) not null,
    name varchar(120) not null,
    access_plan enum ('ADMIN','ALUNO','PROFESSOR') not null,
    status enum ('ACTIVE','EXPIRED','REVOKED') not null,
    primary key (id)
) engine=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

create table atividade_aerobica (
    distancia_metros float(53) not null,
    duracao_segundos integer not null,
    xp_gerado integer not null,
    data_fim datetime(6),
    data_inicio datetime(6),
    id bigint not null auto_increment,
    usuario_id bigint not null,
    tipo varchar(60) not null,
    observacao varchar(500),
    primary key (id)
) engine=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

create table atividade_aerobica_ponto (
    latitude float(53) not null,
    longitude float(53) not null,
    atividade_id bigint not null,
    id bigint not null auto_increment,
    registrado_em datetime(6) not null,
    primary key (id)
) engine=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

create table avaliacao_aluno (
    dias_semana integer,
    duracao_minutos integer,
    atualizado_em datetime(6) not null,
    criado_em datetime(6) not null,
    id bigint not null auto_increment,
    metodologia_id bigint,
    versao bigint,
    vinculo_id bigint not null,
    local_treino varchar(120),
    objetivo_revisado varchar(120) not null,
    experiencia varchar(400),
    observacoes varchar(2000),
    restricoes varchar(2000),
    primary key (id)
) engine=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

create table desafio (
    ativo bit not null,
    manual bit not null,
    meta integer not null,
    xp integer not null,
    xp_multiplicador float(53) not null,
    id bigint not null auto_increment,
    categoria varchar(80),
    regra varchar(80),
    tipo varchar(80) not null,
    titulo varchar(160) not null,
    descricao varchar(500),
    dica varchar(500),
    primary key (id)
) engine=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

create table exercicio (
    quantidade_series integer not null,
    repeticoes integer not null,
    grupo_muscular_id bigint not null,
    id bigint not null auto_increment,
    musculo_id bigint not null,
    nome varchar(120) not null,
    descricao varchar(500),
    video varchar(255),
    primary key (id)
) engine=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

create table grupo_muscular (
    id bigint not null auto_increment,
    nome varchar(100) not null,
    primary key (id)
) engine=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

create table idempotency_record (
    response_status integer,
    created_at datetime(6) not null,
    expires_at datetime(6) not null,
    id bigint not null auto_increment,
    updated_at datetime(6) not null,
    http_method varchar(12) not null,
    request_hash varchar(64) not null,
    user_identifier varchar(120) not null,
    idempotency_key varbinary(640) not null,
    request_path varchar(255) not null,
    response_body mediumtext,
    status enum ('COMPLETED','FAILED','PROCESSING') not null,
    primary key (id)
) engine=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

create table metodologia_profissional (
    ativo bit not null,
    criado_em datetime(6) not null,
    id bigint not null auto_increment,
    profissional_id bigint not null,
    versao_regra varchar(40) not null,
    nome varchar(120) not null,
    nome_chave varchar(120) not null,
    objetivo varchar(120) not null,
    descricao varchar(2000) not null,
    primary key (id)
) engine=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

create table musculo (
    grupo_muscular_id bigint not null,
    id bigint not null auto_increment,
    nome varchar(100) not null,
    primary key (id)
) engine=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

create table plano_treino (
    ativo bit not null,
    ordem integer not null,
    destinatario_id bigint,
    id bigint not null auto_increment,
    frequencia_semanal varchar(80),
    nivel varchar(80),
    nome varchar(120) not null,
    objetivo varchar(120) not null,
    foco varchar(160),
    metodologias varchar(500),
    tags varchar(500),
    resumo varchar(600),
    primary key (id)
) engine=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

create table plano_treino_item (
    ordem integer not null,
    id bigint not null auto_increment,
    plano_treino_id bigint not null,
    treino_id bigint not null,
    nome_exibicao varchar(255),
    primary key (id)
) engine=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

create table profissional (
    ativo bit not null,
    id bigint not null auto_increment,
    nome varchar(120) not null,
    senha_hash varchar(120) not null,
    email varchar(160) not null,
    primary key (id)
) engine=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

create table profissional_aluno (
    ativo bit not null,
    criado_em datetime(6) not null,
    id bigint not null auto_increment,
    profissional_id bigint not null,
    usuario_id bigint not null,
    primary key (id)
) engine=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

create table publicacao_prescricao (
    criado_em datetime(6) not null,
    id bigint not null auto_increment,
    plano_id bigint not null,
    versao bigint not null,
    vinculo_id bigint not null,
    operacao varchar(36) not null,
    primary key (id)
) engine=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

create table rascunho_prescricao (
    id bigint not null auto_increment,
    versao bigint,
    vinculo_id bigint not null,
    conteudo mediumtext not null,
    primary key (id)
) engine=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

create table resultado_treino (
    data date not null,
    peso_anterior float(53),
    peso_recomendado float(53),
    quantidade_series_treino integer not null,
    volume_total float(53),
    id bigint not null auto_increment,
    treino_id bigint not null,
    usuario_id bigint not null,
    status varchar(30),
    lista_serie_repeticao varchar(500),
    primary key (id)
) engine=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

create table serie_executada (
    numero_serie integer not null,
    peso float(53) not null,
    repeticoes integer not null,
    exercicio_id bigint not null,
    id bigint not null auto_increment,
    resultado_treino_id bigint not null,
    primary key (id)
) engine=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

create table sessao_profissional_mobile (
    expira_em datetime(6) not null,
    profissional_id bigint not null,
    token_hash varchar(64) not null,
    primary key (token_hash)
) engine=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

create table treino (
    destinatario_id bigint,
    id bigint not null auto_increment,
    criador_nome varchar(120),
    metodologia varchar(120) not null,
    nome varchar(120) not null,
    objetivo varchar(120) not null,
    orientacao varchar(2000),
    primary key (id)
) engine=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

create table treino_exercicio (
    exercicio_id bigint not null,
    treino_id bigint not null
) engine=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

create table treino_serie (
    carga_sugerida float(53),
    descanso_segundos integer,
    numero_serie integer,
    ordem_exercicio integer,
    peso float(53),
    prox_serie_max float(53),
    prox_serie_rep integer,
    repeticoes_max integer,
    repeticoes_min integer,
    reps integer,
    rir integer,
    uma_rep_max float(53),
    exercicio_id bigint,
    id bigint not null auto_increment,
    treino_id bigint,
    video_youtube_id varchar(11),
    tempo_execucao varchar(40),
    observacao varchar(500),
    treino varchar(255),
    primary key (id)
) engine=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

create table usuario (
    idade integer not null,
    peso_corporal float(53) not null,
    id bigint not null auto_increment,
    nome varchar(120) not null,
    objetivo varchar(120) not null,
    senha varchar(120) not null,
    email varchar(160) not null,
    primary key (id)
) engine=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

create table usuario_plano_treino (
    ativo bit not null,
    criado_em datetime(6) not null,
    id bigint not null auto_increment,
    plano_treino_id bigint not null,
    usuario_id bigint not null,
    primary key (id)
) engine=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

create table usuario_xp (
    desafios_concluidos integer not null,
    meta_xp_semana integer not null,
    nivel integer not null,
    xp_semana integer not null,
    xp_total integer not null,
    atualizado_em datetime(6) not null,
    id bigint not null auto_increment,
    usuario_id bigint not null,
    primary key (id)
) engine=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

create table usuario_desafio (
    concluido bit not null,
    progresso integer not null,
    progresso_meta integer not null,
    xp_ganho integer not null,
    concluido_em datetime(6),
    desafio_id bigint not null,
    id bigint not null auto_increment,
    usuario_id bigint not null,
    status varchar(255) not null,
    primary key (id)
) engine=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

create table usuario_treino (
    ativo bit not null,
    data_inicio date not null,
    id bigint not null auto_increment,
    treino_id bigint not null,
    usuario_id bigint not null,
    primary key (id)
) engine=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

create index idx_api_key_prefix on api_key (key_prefix);

create index idx_api_key_status on api_key (status);

create index idx_api_key_usuario on api_key (usuario_id);

alter table api_key add constraint uk_api_key_hash unique (key_hash);

alter table avaliacao_aluno add constraint uk_avaliacao_vinculo unique (vinculo_id);

create index idx_idempotency_key on idempotency_record (idempotency_key);

create index idx_idempotency_status on idempotency_record (status);

alter table idempotency_record add constraint uk_idempotency_scope unique (idempotency_key, http_method, request_path, user_identifier);

alter table metodologia_profissional add constraint uk_metodologia_profissional_nome unique (profissional_id, nome_chave);

alter table profissional add constraint UK6guuncqkx1katspvyj4cfsh1l unique (email);

alter table profissional_aluno add constraint uk_profissional_aluno unique (profissional_id, usuario_id);

alter table publicacao_prescricao add constraint uk_publicacao_operacao unique (vinculo_id, operacao);

alter table rascunho_prescricao add constraint uk_rascunho_vinculo unique (vinculo_id);

create index ix_sessao_mobile_expira on sessao_profissional_mobile (expira_em);

alter table usuario add constraint UK5171l57faosmj8myawaucatdw unique (email);

alter table usuario_xp add constraint UKn7qpfxjismkd8k4kjk0w5d1ej unique (usuario_id);

alter table usuario_desafio add constraint UKkexko11j6rj90ytojsf9lbbcv unique (usuario_id, desafio_id);

alter table api_key add constraint FKk4res0473bsb0xj6vm6wx0l4v foreign key (usuario_id) references usuario (id);

alter table atividade_aerobica add constraint FKo3x62kd8rny4fwwekj1tfjld7 foreign key (usuario_id) references usuario (id);

alter table atividade_aerobica_ponto add constraint FKat4kglcroshmcw0vuq3oyabog foreign key (atividade_id) references atividade_aerobica (id);

alter table avaliacao_aluno add constraint FKi02vkqrx7optj5ad90ptc0r08 foreign key (metodologia_id) references metodologia_profissional (id);

alter table avaliacao_aluno add constraint FK5rarw7pd3frssr06hy93obylw foreign key (vinculo_id) references profissional_aluno (id);

alter table exercicio add constraint FK3k13kaejua5umef307h39g6ym foreign key (grupo_muscular_id) references grupo_muscular (id);

alter table exercicio add constraint FKd5ie3i646argtpirw9uav6u19 foreign key (musculo_id) references musculo (id);

alter table metodologia_profissional add constraint FK4grmkifcq2wurt706l75q8flu foreign key (profissional_id) references profissional (id);

alter table musculo add constraint FK7d9bbynbckp0hafmieb4mipoq foreign key (grupo_muscular_id) references grupo_muscular (id);

alter table plano_treino add constraint FKrfvdna8xtk97gl8uoam476a8g foreign key (destinatario_id) references usuario (id);

alter table plano_treino_item add constraint FKrtys5owui6qana7hnglw23c2r foreign key (plano_treino_id) references plano_treino (id);

alter table plano_treino_item add constraint FK9iqj0puit6sun1whyrkcoiefj foreign key (treino_id) references treino (id);

alter table profissional_aluno add constraint FKo12dcnthwegwupisl7ilg8bmy foreign key (profissional_id) references profissional (id);

alter table profissional_aluno add constraint FKlg4tdx6e4q1kpokqg1ta1karf foreign key (usuario_id) references usuario (id);

alter table publicacao_prescricao add constraint FKqy6hu6f25mqy6hbvqdiqv6mqt foreign key (plano_id) references plano_treino (id);

alter table publicacao_prescricao add constraint FKpjcqiyvqxqd4jj35p8qspw60g foreign key (vinculo_id) references profissional_aluno (id);

alter table rascunho_prescricao add constraint FKnly259xojhpvthq2ksfityg4e foreign key (vinculo_id) references profissional_aluno (id);

alter table resultado_treino add constraint FKeionwsb1e5d2g2nihciu3jvx8 foreign key (treino_id) references treino (id);

alter table resultado_treino add constraint FKjl0nirglrywvteywoef532buu foreign key (usuario_id) references usuario (id);

alter table serie_executada add constraint FKk5o9qh96av7t57mkm3dqxiwrl foreign key (exercicio_id) references exercicio (id);

alter table serie_executada add constraint FK9cgrmp3q4mqi7i36volt6tk5p foreign key (resultado_treino_id) references resultado_treino (id);

alter table sessao_profissional_mobile add constraint FKn25wa9bhj1nggbwft729mu7ud foreign key (profissional_id) references profissional (id);

alter table treino add constraint FKg6n5b046l5ftne6el7k7qchi3 foreign key (destinatario_id) references usuario (id);

alter table treino_exercicio add constraint FK3tsu3uc7djto1lj964dx19xu9 foreign key (exercicio_id) references exercicio (id);

alter table treino_exercicio add constraint FKhrvgycsvjg1yn5k3ghm8fha2r foreign key (treino_id) references treino (id);

alter table treino_serie add constraint FKp44l3req9ski23raexb3r7479 foreign key (exercicio_id) references exercicio (id);

alter table treino_serie add constraint FKjpm42pmvxn6fj60nnwol7cw7j foreign key (treino_id) references treino (id);

alter table usuario_plano_treino add constraint FKrw87091wn733e6cest6pkd4i5 foreign key (plano_treino_id) references plano_treino (id);

alter table usuario_plano_treino add constraint FKi7bdcbklhro7vpyctlu21rfr6 foreign key (usuario_id) references usuario (id);

alter table usuario_xp add constraint FK7fpgoe8kr0clhsp0u6xw7cnwu foreign key (usuario_id) references usuario (id);

alter table usuario_desafio add constraint FK20jjyfwpps0oreo7t0wotx5y9 foreign key (desafio_id) references desafio (id);

alter table usuario_desafio add constraint FK6rch7dyuub1s0t9onf797qsup foreign key (usuario_id) references usuario (id);

alter table usuario_treino add constraint FKo0nemwjprw0rldrx0wqwjw1qh foreign key (treino_id) references treino (id);

alter table usuario_treino add constraint FK7s4dw943gbu8ur5c5agru9jt3 foreign key (usuario_id) references usuario (id);
