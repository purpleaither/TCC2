const VARIAVEIS_RESTRITAS = new Set(['mood','activity_level','airway_dryness']);

export function dataBrasilia(data = new Date()) {
  return new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit'
  }).format(new Date(data));
}

export function validarSubstituicao(regra, exercicios) {
  if (VARIAVEIS_RESTRITAS.has(regra.campo)) {
    throw new Error('Esta variável não permite alterações no treino.');
  }
  const original = exercicios.find(e => e.id === regra.exercicio_alvo_id);
  if (!original) throw new Error('Exercício original inválido.');
  const alternativo = regra.exercicio_alternativo;
  if (!alternativo?.id || !alternativo?.exercise_name) {
    throw new Error('Selecione o exercício alternativo.');
  }
  if (original.id === alternativo.id) throw new Error('Selecione um exercício diferente.');
  const p = regra.prescricao_alternativa;
  if (!p || !Number.isInteger(p.series) || p.series < 1 || p.series > 32767 ||
      ['repetitions','duration'].some(k=>p[k]!=null&&typeof p[k]!=='string') ||
      typeof p.frequency!=='string' || typeof p.instructions!=='string' ||
      !p.frequency.trim() || !p.instructions.trim() ||
      (!p.repetitions?.trim() && !p.duration?.trim())) {
    throw new Error('Defina a prescrição do exercício alternativo.');
  }
  for (const k of ['rest_seconds','inspiratory_hold_seconds']) {
    if (p[k] != null && (!Number.isInteger(p[k]) || p[k]<0 || p[k]>2147483647)) throw new Error('Tempo inválido.');
  }
  return true;
}

export function substituicaoVigente(evento, agora = new Date()) {
  return evento.acao === 'substituir_exercicio' &&
    !evento.invalidated_at && evento.data_referencia === dataBrasilia(agora);
}

export function aplicarSubstituicoes(exercicios, eventos, agora = new Date()) {
  const substituicoes = new Map();
  for (const evento of eventos) {
    if (!substituicaoVigente(evento, agora)) continue;
    const alvo = evento.exercicio_alvo_id;
    if (substituicoes.has(alvo)) {
      const anterior = substituicoes.get(alvo);
      const canon = obj => JSON.stringify(Object.entries(obj ?? {}).sort(([a],[b]) => a.localeCompare(b)));
      if (anterior.regra_id && anterior.regra_id === evento.regra_id &&
          anterior.versao === evento.versao &&
          anterior.exercicio_alternativo_id === evento.exercicio_alternativo_id &&
          canon(anterior.prescricao_alternativa) === canon(evento.prescricao_alternativa) &&
          canon(anterior.exercicio_alternativo) === canon(evento.exercicio_alternativo)) {
        if (String(evento.id) < String(anterior.id)) substituicoes.set(alvo, evento);
        continue;
      }
      throw new Error('Existem regras conflitantes para este exercício.');
    }
    substituicoes.set(alvo, evento);
  }
  return exercicios.map(original => {
    const evento = substituicoes.get(original.id);
    if (!evento) return { ...original };
    const alternativo = evento.exercicio_alternativo;
    const prescricao = evento.prescricao_alternativa;
    return {
      ...alternativo,
      series: prescricao.series,
      repetitions: prescricao.repetitions ?? null,
      duration: prescricao.duration ?? null,
      frequency: prescricao.frequency,
      instructions: prescricao.instructions,
      rest_seconds: prescricao.rest_seconds ?? null,
      inspiratory_hold_seconds: prescricao.inspiratory_hold_seconds ?? null,
      substituido: true,
      exercicio_original_id: original.id,
      exercicio_original_nome: original.exercise_name,
      evento_regra_id: evento.id,
      data_referencia: evento.data_referencia,
      aviso: 'Exercício alternativo definido pelo seu fisioterapeuta para hoje.'
    };
  });
}

export function registrarExercicioRealizado(exercicio) {
  return {
    exercise_id: exercicio.id,
    exercise_name: exercicio.exercise_name,
    series: exercicio.series,
    repetitions: exercicio.repetitions,
    duration: exercicio.duration,
    frequency: exercicio.frequency,
    instructions: exercicio.instructions,
    rest_seconds: exercicio.rest_seconds ?? null,
    inspiratory_hold_seconds: exercicio.inspiratory_hold_seconds ?? null,
    substituido: Boolean(exercicio.substituido),
    exercicio_original_id: exercicio.exercicio_original_id ?? null,
    evento_regra_id: exercicio.evento_regra_id ?? null
  };
}
