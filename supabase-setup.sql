-- =============================================================
-- SoftWAR! — Ranking online (Supabase)
-- Cole tudo no SQL Editor do seu projeto e clique em "Run".
-- Pode rodar de novo sem problema: os comandos são idempotentes.
-- =============================================================

-- -------------------------------------------------------------
-- Limite máximo de pontuação, calculado a partir do js/config.js
-- -------------------------------------------------------------
-- Bugs:   a fase termina ao bater a meta, então o máximo é exato:
--         (10 + 20 + 30) bugs x 10 pts                      =   600
-- Cafés:  só nas fases 2 e 3. Primeiro item aos 6 s, depois 1 a cada 7 s,
--         em 60 s de fase: 6, 13, 20, 27, 34, 41, 48, 55 s = 8 itens.
--         Supondo todos Café: 8 x 50 pts x 2 fases           =   800
-- Vidas:  bônus de 100 por vida ao fim de cada fase; não há como ganhar
--         vida, então no máximo 3 vidas: 3 x 100 x 3 fases   =   900
--                                                    TOTAL   = 2.300
-- "Reiniciar fase" (pausa) restaura os pontos do início da fase,
-- então repetir fases não soma pontos.
-- Margem: ~2x para não barrar ajustes futuros de balanceamento -> 5.000.
-- Se mudar metas, pontos ou tempo no config.js, recalcule este limite.
-- -------------------------------------------------------------

create table if not exists public.scores (
  id          bigint generated always as identity primary key,
  name        text        not null,
  score       int         not null,
  created_at  timestamptz not null default now(),

  -- Nome: 1 a 12 caracteres, só os que o jogo aceita (A-Z, 0-9, espaço, _ e -)
  constraint scores_name_length check (char_length(name) between 1 and 12),
  constraint scores_name_chars  check (name ~ '^[A-Z0-9 _-]+$'),
  -- Pontuação: entre 0 e o limite calculado acima
  constraint scores_score_range check (score between 0 and 5000)
);

-- Ordenação do top 10
create index if not exists scores_score_desc_idx
  on public.scores (score desc, created_at asc);

-- -------------------------------------------------------------
-- Segurança: RLS ligado, só INSERT e SELECT para o papel anon.
-- Sem políticas de UPDATE/DELETE: ninguém com a chave pública
-- consegue alterar ou apagar placares.
-- -------------------------------------------------------------
alter table public.scores enable row level security;

drop policy if exists "anon pode inserir placar" on public.scores;
create policy "anon pode inserir placar"
  on public.scores for insert
  to anon
  with check (true);   -- a validação fica nos CHECKs da tabela

drop policy if exists "anon pode ler placares" on public.scores;
create policy "anon pode ler placares"
  on public.scores for select
  to anon
  using (true);

-- Reforço nas permissões: o anon só escolhe "name" e "score" ao inserir
-- (id e created_at são sempre gerados pelo banco) e não pode alterar nada.
revoke all on public.scores from anon, authenticated;
grant select on public.scores to anon;
grant insert (name, score) on public.scores to anon;

-- -------------------------------------------------------------
-- Honestidade: estas regras barram valores absurdos (score negativo,
-- acima de 5.000, nomes gigantes), mas NÃO impedem trapaça total.
-- A chave anon é pública: qualquer pessoa pode enviar um placar falso
-- dentro do limite sem jogar. Para impedir isso seria preciso validar
-- a partida num servidor, o que está fora do escopo deste jogo.
-- Placares falsos podem ser apagados por você no Table Editor.
-- -------------------------------------------------------------
