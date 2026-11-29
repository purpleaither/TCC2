import { dataBrasilia } from './substituicao-exercicio.mjs';

const RESTRITAS = new Set(['mood', 'activity_level', 'airway_dryness']);

export function validarSuspensaoTreino(regra) {
  if (regra.acao !== 'suspender_treino') throw new Error('Ação inválida.');
  if (RESTRITAS.has(regra.campo)) throw new Error('Esta variável não permite alterações no treino.');
  if (regra.exercicio_alvo_id || regra.exercicio_alternativo_id ||
      regra.exercicio_alternativo || regra.prescricao_alternativa) {
    throw new Error('A suspensão do treino não deve selecionar exercícios individuais.');
  }
  return true;
}

export function suspensaoTreinoVigente(evento, agora = new Date()) {
  return evento.acao === 'suspender_treino' &&
    !evento.invalidated_at &&
    evento.data_referencia === dataBrasilia(agora);
}

export function aplicarSuspensaoTreino(exercicios, eventos, agora = new Date()) {
  const suspensoes = eventos.filter(e => suspensaoTreinoVigente(e, agora));
  const suspenso = suspensoes.length > 0;
  return {
    suspenso,
    pode_concluir: !suspenso,
    status: suspenso ? 'Treino suspenso hoje' : null,
    aviso: suspenso ? 'Suspensão definida pelo seu fisioterapeuta para hoje.' : null,
    orientacoes: suspensoes.map(e => e.conteudo).filter(Boolean),
    eventos_regra_ids: suspensoes.map(e => e.id),
    exercicios: exercicios.map(e => suspenso
      ? { ...e, suspenso: true, pode_concluir: false, status: 'Suspenso hoje' }
      : { ...e })
  };
}

export function validarConclusaoTreino(eventos, agora = new Date()) {
  if (eventos.some(e => suspensaoTreinoVigente(e, agora))) {
    throw new Error('O treino está suspenso hoje pelo fisioterapeuta.');
  }
  return true;
}
