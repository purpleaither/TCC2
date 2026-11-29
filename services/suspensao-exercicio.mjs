import { dataBrasilia } from './substituicao-exercicio.mjs';

const RESTRITAS = new Set(['mood', 'activity_level', 'airway_dryness']);

export function validarSuspensao(regra, exercicios) {
  if (regra.acao !== 'suspender_exercicio') throw new Error('Ação inválida.');
  if (RESTRITAS.has(regra.campo)) throw new Error('Esta variável não permite alterações no treino.');
  if (!regra.exercicio_alvo_id || !exercicios.some(e => e.id === regra.exercicio_alvo_id)) {
    throw new Error('Selecione um exercício do plano do paciente.');
  }
  return true;
}

export function suspensaoVigente(evento, agora = new Date()) {
  return evento.acao === 'suspender_exercicio' &&
    !evento.invalidated_at &&
    evento.data_referencia === dataBrasilia(agora);
}

export function aplicarSuspensoes(exercicios, eventos, agora = new Date()) {
  const suspensos = new Map();
  for (const evento of eventos) {
    if (suspensaoVigente(evento, agora)) {
      suspensos.set(evento.exercicio_alvo_id, evento);
    }
  }
  return exercicios.map(exercicio => {
    const alvo = exercicio.exercicio_original_id ?? exercicio.id;
    const evento = suspensos.get(alvo);
    if (!evento) return { ...exercicio };
    if (exercicio.substituido) throw new Error('Regras conflitantes de suspensão e substituição.');
    return {
      ...exercicio,
      suspenso: true,
      pode_concluir: false,
      status: 'Suspenso hoje',
      evento_regra_id: evento.id,
      data_referencia: evento.data_referencia,
      aviso: 'Suspensão definida pelo seu fisioterapeuta para hoje.'
    };
  });
}

export function validarConclusaoExercicio(exercicio, eventos, agora = new Date()) {
  const alvo = exercicio.exercicio_original_id ?? exercicio.id;
  if (eventos.some(e => suspensaoVigente(e, agora) && e.exercicio_alvo_id === alvo)) {
    throw new Error('Este exercício está suspenso hoje pelo fisioterapeuta.');
  }
  return true;
}

export function filtrarExerciciosDisponiveis(exercicios, eventos, agora = new Date()) {
  return aplicarSuspensoes(exercicios, eventos, agora).filter(e => !e.suspenso);
}
