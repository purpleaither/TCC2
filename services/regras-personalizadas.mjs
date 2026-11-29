const respostasRespiratorias = {"cough_level":["Não tossi","Poucas vezes","Várias vezes","O tempo todo"],"secretion_level":["Não tive catarro","Fácil","Um pouco difícil","Muito difícil"],"airway_dryness":["Não senti","Senti um pouco","Senti bastante","Senti muito"]};
export const campos = {
 pain_rest: ['Dor em repouso', null], pain_movement: ['Dor em movimento', null],
 stiffness: ['Rigidez',['Nenhuma','Leve','Moderada','Intensa']],
 fatigue: ['Fadiga',['Nenhuma','Leve','Moderada','Intensa']],
 mood: ['Humor',['Bem','Regular','Desanimado']],
 dyspnea_rest: ['Falta de ar em repouso',null,10],
 dyspnea_exertion: ['Falta de ar ao se mexer',null,10],
 cough_level: ['Frequência da tosse',null,3], secretion_level: ['Dificuldade para eliminar catarro',null,3],
 airway_dryness: ['Intensidade do ressecamento no nariz, garganta ou boca',null,3],
 activity_level: ['Atividade',['Nenhuma','Leve','Moderada','Intensa']]
};
export function avaliar(regra, valor) {
 const campo=campos[regra.campo];
 if(!campo || valor==null || regra.valor==null) return false;
 const valido=v=>campo[1]?campo[1].includes(v):typeof v==='number'&&Number.isInteger(v)&&v>=0&&v<=(campo[2]??10);
 if(!valido(valor)||!valido(regra.valor))return false;
 if(campo[1]&&!['eq','ne'].includes(regra.operador))return false;
 return ({eq:()=>valor===regra.valor,ne:()=>valor!==regra.valor,gt:()=>valor>regra.valor,gte:()=>valor>=regra.valor,lt:()=>valor<regra.valor,lte:()=>valor<=regra.valor}[regra.operador]||(()=>false))();
}
export function montarRegras(db, paciente, container) {
 container.replaceChildren();
 if(!paciente)return;
 const el=(tag,txt)=>{const n=document.createElement(tag);if(txt)n.textContent=txt;return n;};
 const form=el('form'), status=el('p'), lista=el('div'), historico=el('details'), eventosLista=el('div'), painelLista=el('div'), painelFormulario=el('div');
 painelFormulario.hidden=true;const tituloFormulario=el('h2','Nova regra');tituloFormulario.className='page-title';
 function abrirFormulario(titulo){painelLista.hidden=true;painelFormulario.hidden=false;tituloFormulario.textContent=titulo;form.hidden=false;}
 function fecharFormulario(){painelFormulario.hidden=true;painelLista.hidden=false;}
 form.className='card';form.hidden=true;status.className='card-text-small';historico.className='card monitoring-topic';historico.append(el('summary','Histórico de execução'),eventosLista);
 const nova=el('button','Nova regra');nova.type='button';nova.className='btn';nova.onclick=()=>{limparEdicao();abrirFormulario('Nova regra');cancelar.hidden=false;campo.focus();};
 status.setAttribute('role','status');
 const campo=el('select'), operador=el('select'), valor=el('select'), nome=el('input'), acao=el('select'), conteudo=el('textarea');
 const frase=el('div'), comparacao=el('span'), efeito=el('span'), previa=el('p'), mais=el('details');
 frase.style.cssText='display:flex;flex-wrap:wrap;align-items:center;gap:.35rem;min-width:0';
 const opts=(s,items)=>{s.replaceChildren(...items.map(([v,t])=>{const o=el('option',t);o.value=v;return o;}));};
 const rotular=(n,t)=>{n.className='form-input';n.setAttribute('aria-label',t);n.style.maxWidth='100%';n.style.minWidth='0';};
 for(const [n,t] of [[campo,'SE - variável'],[valor,'Valor'],[operador,'Condição'],[acao,'ENTÃO - ação'],[nome,'Nome'],[conteudo,'Conteúdo']])rotular(n,t);
 for(const [n,w] of [[campo,'12rem'],[operador,'9rem'],[valor,'7rem'],[acao,'12rem']]){n.style.width=w;n.style.maxWidth='100%';n.style.boxSizing='border-box';n.style.minHeight='36px';n.style.height='auto';n.style.padding='4px 6px';n.style.margin='0';n.style.flex='0 1 auto';} nome.maxLength=120;conteudo.required=true;conteudo.maxLength=2000;conteudo.rows=2;conteudo.style.minHeight='64px';
 opts(campo,Object.entries(campos).map(([k,v])=>[k,v[0]]));
 const acoesBasicas=[['mensagem','Mensagem'],['orientacao','Orientação'],['alerta','Alerta profissional']];
 const acoesTreino=[['substituir_exercicio','Substituir exercício'],['suspender_exercicio','Suspender exercício'],['suspender_treino','Suspender treino']];
 const restritas=new Set(['mood','activity_level','airway_dryness']);
 function atualizarAcoes(){const anterior=acao.value;opts(acao,[...acoesBasicas,...(restritas.has(campo.value)?[]:acoesTreino)]);if(Array.from(acao.options).some(o=>o.value===anterior))acao.value=anterior;}
 atualizarAcoes();
 const adaptacao=el('div'), alvo=el('select'), alternativa=el('select'), series=el('input'), repeticoes=el('input'), duracao=el('input'), frequencia=el('input'), instrucoes=el('textarea'), descanso=el('input'), sustento=el('input');
 for(const n of [descanso,sustento]){n.type='number';n.min='0';n.max='2147483647';n.step='1';}
 function segundosOpcionais(n){if(n.value.trim()==='')return null;const v=Number(n.value);if(!Number.isSafeInteger(v)||v<0||v>2147483647)throw Error('Informe um tempo inteiro e não negativo.');return v;}
 series.type='number';series.min='1';series.max='32767';series.step='1';
 for(const [n,t] of [[alvo,'Exercício original'],[alternativa,'Exercício alternativo do plano'],[series,'Séries'],[repeticoes,'Repetições'],[duracao,'Duração'],[frequencia,'Frequência'],[instrucoes,'Instruções'],[descanso,'Descanso entre séries (segundos)'],[sustento,'Sustento inspiratório (segundos)']]){rotular(n,t);if(n.tagName==='SELECT'){n.style.width='12rem';n.style.padding='4px 6px';n.style.minHeight='36px';}const g=el('label');g.className='form-group';g.append(el('span',t),n);adaptacao.append(g);}
 let exercicios=[];
 function preencherExercicios(){const a=alvo.value,b=alternativa.value;opts(alvo,[['','Selecione'],...exercicios.map(e=>[e.id,e.exercise_name])]);alvo.value=a;opts(alternativa,[['','Selecione'],...exercicios.filter(e=>e.id!==alvo.value).map(e=>[e.id,e.exercise_name])]);alternativa.value=b;}
 alvo.onchange=preencherExercicios;
 async function carregarExercicios(){const p=await db.from('care_plans').select('id').eq('patient_id',paciente);if(p.error||!p.data?.length)return;const e=await db.from('plan_exercises').select('id,exercise_name').in('plan_id',p.data.map(x=>x.id));if(!e.error){exercicios=e.data||[];preencherExercicios();}}
 function atualizarAdaptacao(){const sub=acao.value==='substituir_exercicio',ind=sub||acao.value==='suspender_exercicio';adaptacao.hidden=!ind;for(const n of [alvo,alternativa,series,repeticoes,duracao,frequencia,instrucoes,descanso,sustento]){const vis=n===alvo?ind:sub;n.parentElement.hidden=!vis;n.disabled=!vis;n.required=vis&&[alvo,alternativa,series,frequencia,instrucoes].includes(n);}}
 void carregarExercicios();
 const termos={eq:'for igual a',ne:'for diferente de',gt:'for maior que',gte:'for a partir de',lt:'for menor que',lte:'for até'};
 const padrao=()=>campos[campo.value][1]?'eq':'gte';
 function rotulo(v){if(campos[campo.value][2]===3)return respostasRespiratorias[campo.value][v];if(!campos[campo.value][1]&&(Number(v)===0||Number(v)===10)){const dor=campo.value.startsWith('pain_');return v+' ('+(Number(v)===0?(dor?'sem dor':'nenhuma falta de ar'):(dor?'pior dor imaginável':'falta de ar máxima'))+')';}return String(v);}
 function atualizar(){const c=campos[campo.value][1];opts(operador,[['eq','Igual'],['ne','Diferente'],...(!c?[['gt','Maior'],['gte','Maior ou igual'],['lt','Menor'],['lte','Menor ou igual']]:[])]);operador.value=padrao();opts(valor,(c||Array.from({length:(campos[campo.value][2]??10)+1},(_,i)=>i)).map(v=>[v,rotulo(v)]));}
 const regra=()=>({nome:nome.value.trim()||(campos[campo.value][0]+', '+termos[operador.value].replace(/^for /,'')+' '+rotulo(valor.value)).slice(0,120),campo:campo.value,operador:operador.value,valor:campos[campo.value][1]?valor.value:Number(valor.value),acao:acao.value,conteudo:conteudo.value,patient_id:paciente});
 function atualizarPrevia(){atualizarAdaptacao();const r=regra();comparacao.textContent=termos[r.operador];efeito.textContent=r.acao==='substituir_exercicio'?', substituir um exercício hoje:':r.acao==='suspender_exercicio'?', suspender um exercício hoje:':r.acao==='suspender_treino'?', suspender o treino hoje:':r.acao==='alerta'?', registrar um alerta para você:':r.acao==='orientacao'?', mostrar orientação para o paciente:':', mostrar para o paciente:';conteudo.setAttribute('aria-label',r.acao==='alerta'?'Texto do alerta para você':'Conteúdo');const valores=Array.from(valor.options,o=>campos[r.campo][1]?o.value:Number(o.value));const i=valores.indexOf(r.valor);previa.textContent=[i,i-1,i+1].filter(j=>j>=0&&j<valores.length).map(j=>'Com '+rotulo(valores[j])+', '+(acoesTreino.some(([a])=>a===r.acao)?'a adaptação':r.acao==='alerta'?'o alerta':'a '+(r.acao==='orientacao'?'orientação':'mensagem'))+(avaliar(r,valores[j])?' seria aplicada.':' não seria aplicada.')).join(' ');}
 campo.onchange=()=>{atualizar();atualizarAcoes();atualizarPrevia();};for(const n of [operador,valor,acao])n.onchange=atualizarPrevia;
 frase.append(el('span','Se'),campo,operador,valor,el('span','Então'),acao);conteudo.style.width='100%';previa.setAttribute('aria-live','polite');previa.className='card-text-small';
 nome.placeholder='Nome (opcional)';
 const aviso=el('p','Diário do dia. Regras não são protocolos validados.');aviso.className='card-text-small';
 const nota=el('p','Revise e ative após salvar.');nota.className='card-text-small';
 const salvar=el('button','Criar regra');salvar.type='submit';salvar.className='btn';
 let editando=null;
 const cancelar=el('button','Voltar');cancelar.type='button';cancelar.className='btn btn-outline';cancelar.hidden=true;
 form.append(frase,adaptacao,conteudo,nome,salvar,cancelar);
 function limparEdicao(){editando=null;form.reset();campo.selectedIndex=0;atualizarAcoes();acao.value='mensagem';nome.value='';conteudo.value='';mais.open=false;atualizar();atualizarPrevia();salvar.textContent='Criar regra';cancelar.hidden=true;form.hidden=true;fecharFormulario();}
 cancelar.onclick=()=>{limparEdicao();status.textContent='Edição cancelada.';};
 async function editar(r){abrirFormulario('Editar regra');editando=r;nome.value=r.nome;campo.value=r.campo;atualizar();atualizarAcoes();operador.value=r.operador;valor.value=String(r.valor);acao.value=r.acao;conteudo.value=r.conteudo;await carregarExercicios();if(editando!==r)return;alvo.value=r.exercicio_alvo_id||'';preencherExercicios();alternativa.value=r.exercicio_alternativo_id||'';const p=r.prescricao_alternativa||{};series.value=p.series??'';repeticoes.value=p.repetitions??'';duracao.value=p.duration??'';frequencia.value=p.frequency??'';instrucoes.value=p.instructions??'';descanso.value=p.rest_seconds??'';sustento.value=p.inspiratory_hold_seconds??'';mais.open=r.operador!==padrao()||r.acao!=='mensagem';atualizarPrevia();salvar.textContent='Salvar edição';cancelar.hidden=false;status.textContent='A regra ficará desativada após salvar. Revise e ative novamente.';campo.focus();}
 atualizar();atualizarPrevia();
 async function carregar(){
 const {data,error}=await db.from('personalized_rules').select('*').eq('patient_id',paciente);
 if(error){status.textContent='Regras indisponíveis.';return;}
 lista.replaceChildren();eventosLista.replaceChildren();
 if(!data.length){const vazio=el('p','Nenhuma regra cadastrada.');vazio.className='card-text';lista.append(vazio);}
 for(const r of data){const p=el('p',r.nome+' - '+(r.ativa?'Ativa':'Desativada'));const b=el('button',r.ativa?'Desativar':'Ativar');b.type='button';b.onclick=async()=>{b.disabled=true;const {error}=await db.from('personalized_rules').update({ativa:!r.ativa}).eq('id',r.id);if(error){status.textContent='Não foi possível alterar a regra.';b.disabled=false;}else await carregar();};const e=el('button','Editar');e.type='button';e.onclick=()=>editar(r);p.className='card-title';b.className='btn btn-outline';e.className='btn btn-outline';const card=el('div');card.className='card';const botoes=el('div');botoes.style.cssText='display:flex;flex-wrap:wrap;gap:8px';for(const n of [b,e]){n.style.cssText='width:auto;flex:1 1 100px;min-height:44px;margin:0;padding:8px 12px';}card.style.padding='12px';botoes.append(b,e);card.append(p,botoes);lista.append(card);}
 const eventos=await db.from('personalized_rule_events').select('acao,conteudo,executed_at,invalidated_at').eq('patient_id',paciente).order('executed_at',{ascending:false}).limit(50);
 if(!eventos.error)for(const e of eventos.data){const p=el('p',new Date(e.executed_at).toLocaleString('pt-BR')+' - '+e.acao+': '+e.conteudo+(e.invalidated_at?' - Invalidado por correção do diário':''));p.className='card-text';eventosLista.append(p);}if(!eventosLista.children.length)eventosLista.append(el('p',eventos.error?'Histórico indisponível.':'Nenhum evento registrado.'));
 }
 form.onsubmit=async e=>{e.preventDefault();salvar.disabled=true;try{const dados=regra();const sub=dados.acao==='substituir_exercicio', individual=sub||dados.acao==='suspender_exercicio';
 dados.exercicio_alvo_id=individual?alvo.value:null;
 dados.exercicio_alternativo_id=sub?alternativa.value:null;
 dados.prescricao_alternativa=sub?{series:Number(series.value),repetitions:repeticoes.value.trim(),duration:duracao.value.trim(),frequency:frequencia.value.trim(),instructions:instrucoes.value.trim(),rest_seconds:segundosOpcionais(descanso),inspiratory_hold_seconds:segundosOpcionais(sustento)}:null;
 if(individual&&!exercicios.some(x=>x.id===alvo.value)){status.textContent='Selecione um exercício do plano.';return;}
 if(sub&&(!exercicios.some(x=>x.id===alternativa.value)||alvo.value===alternativa.value||!Number.isSafeInteger(dados.prescricao_alternativa.series)||dados.prescricao_alternativa.series<1||dados.prescricao_alternativa.series>32767||!dados.prescricao_alternativa.frequency||!dados.prescricao_alternativa.instructions||(!dados.prescricao_alternativa.repetitions&&!dados.prescricao_alternativa.duration))){status.textContent='Confira o exercício alternativo e preencha a prescrição completa.';return;}const atual=editando;if(atual){delete dados.patient_id;const {data,error}=await db.from('personalized_rules').update({...dados,ativa:false}).eq('id',atual.id).eq('patient_id',paciente).eq('versao',atual.versao).select('id').single();if(error||!data)throw Error('Conflito de edição');limparEdicao();status.textContent='Regra editada e desativada. Revise antes de reativar.';}else{const {error}=await db.from('personalized_rules').insert(dados);if(error)throw error;limparEdicao();status.textContent='Regra criada.';}await carregar();}catch(err){status.textContent='Não foi possível salvar a regra. '+(err?.message||'Confira os dados e tente novamente.');}finally{salvar.disabled=false;}};
 painelLista.append(nova,lista,historico);painelFormulario.append(tituloFormulario,form);container.append(painelLista,painelFormulario,status);void carregar();
}
export async function mostrarOrientacoes(db,paciente,container,registroId){
 const marker=document.createElement('span');container.replaceChildren(marker);container.hidden=true;
 let consulta=db.from('personalized_rule_events').select('conteudo,executed_at').eq('patient_id',paciente).in('acao',['mensagem','orientacao']).is('invalidated_at',null);
 if(registroId)consulta=consulta.eq('registro_id',registroId);
 const {data,error}=await consulta.order('executed_at',{ascending:false}).limit(20);
 if(error||!marker.isConnected||!data.length)return;
 container.replaceChildren();container.hidden=false;container.className='card';const heading=document.createElement('h2');heading.className='card-title';heading.textContent='Orientações do fisioterapeuta';container.append(heading);
 for(const e of data){const p=document.createElement('p');p.className='card-text';p.textContent=e.conteudo+' ('+new Date(e.executed_at).toLocaleString('pt-BR')+')';container.append(p);}
}

export function mostrarAdaptacoesDiario(container,eventos,exercicios,dia){
 let painel=container.querySelector('[data-adaptacoes-diario]');
 if(!painel){painel=document.createElement('section');painel.dataset.adaptacoesDiario='';painel.className='card';painel.setAttribute('aria-live','polite');container.append(painel);}
 painel.replaceChildren();
 const adicionar=(tag,texto)=>{const n=document.createElement(tag);n.textContent=texto;painel.append(n);};
 if(eventos===null){adicionar('p','Não foi possível verificar as adaptações do treino de hoje. Consulte a tela de exercícios antes de iniciar.');container.hidden=false;return;}
 const vigentes=eventos.filter(e=>!e.invalidated_at&&e.data_referencia===dia&&['substituir_exercicio','suspender_exercicio','suspender_treino'].includes(e.acao));
 if(!vigentes.length){painel.remove();container.hidden=!container.children.length;return;}
 container.hidden=false;
 adicionar('h2','Adaptações do treino de hoje');
 adicionar('p','Condutas previamente definidas pelo seu fisioterapeuta, válidas até 23h59 de Brasília ou até uma correção do diário alterar a condição.');
 for(const e of vigentes){
 const original=exercicios.find(x=>x.id===e.exercicio_alvo_id)?.exercise_name||'Exercício do plano';
 if(e.acao==='suspender_treino')adicionar('h3','Treino suspenso hoje');
 else if(e.acao==='suspender_exercicio')adicionar('h3',original+' - Suspenso hoje');
 else {adicionar('h3',original+' - Substituído por '+(e.exercicio_alternativo?.exercise_name||'exercício alternativo'));const p=e.prescricao_alternativa||{};for(const [k,label] of [['series','Séries'],['repetitions','Repetições'],['duration','Duração'],['frequency','Frequência'],['rest_seconds','Descanso (segundos)'],['inspiratory_hold_seconds','Sustento inspiratório (segundos)'],['instructions','Instruções']])if(p[k]!=null&&p[k]!=='')adicionar('p',label+': '+p[k]);}
 if(e.conteudo)adicionar('p',e.conteudo);
 }
 adicionar('p','Em caso de piora importante, entre em contato com seu fisioterapeuta ou procure atendimento.');
}
