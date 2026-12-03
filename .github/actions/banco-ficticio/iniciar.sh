#!/usr/bin/env bash
set -euo pipefail

projeto="${TCC_PROJETO_LOCAL:-tcc-regressao}"
pasta="$RUNNER_TEMP/$projeto"
mkdir -p "$pasta"
supabase init --workdir "$pasta"
supabase start --workdir "$pasta"   -x studio,imgproxy,storage-api,edge-runtime,logflare,vector,supavisor,mailpit,postgres-meta

export TCC_CONTAINER_BANCO="supabase_db_$projeto"
migracoes=(
  schema.sql
  2026-11-12_weather.sql
  2026-11-13_workout_sessions.sql
  2026-11-26_symptom_optional_pain_scores.sql
  2026-11-26_symptom_pain_comparison.sql
  2026-11-26_symptom_wellbeing.sql
  2026-11-27_medidas_uv_co2.sql
  2026-11-27_respiratorio.sql
  2026-11-27_workout_snapshot_size.sql
  20261127015751_indicacao_ar_livre.sql
  symptom_record_corrections.sql
  2026-11-28_regras_personalizadas.sql
  20261129185800_adaptacoes_treino_consolidadas.sql
  20261129235000_salvamento_atomico_planos.sql
)
for arquivo in "${migracoes[@]}"; do
  docker exec -i "$TCC_CONTAINER_BANCO" psql -U postgres -v ON_ERROR_STOP=1 < "database/$arquivo"
done

export TCC_BANCO_LOCAL
TCC_BANCO_LOCAL="$(supabase status --workdir "$pasta" -o json)"
node .github/actions/banco-ficticio/contas.mjs
docker exec "$TCC_CONTAINER_BANCO" psql -U postgres -v ON_ERROR_STOP=1 -c "notify pgrst, 'reload schema';"
