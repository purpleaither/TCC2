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
 const form=el('form'), status=el('p'), lista=el('div'), historico=el('details'), eventosLista=el('div');
 form.className='card';form.hidden=true;status.className='card-text-small';historico.className='card monitoring-topic';historico.append(el('summary','Histórico de execução'),eventosLista);
 const nova=el('button','Nova regra');nova.type='button';nova.className='btn';nova.onclick=()=>{limparEdicao();form.hidden=false;cancelar.hidden=false;nome.focus();};
 status.setAttribute('role','status');
 const simValor=el('select');
 const campo=el('select'), operador=el('select'), valor=el('select'), nome=el('input'), acao=el('select'), conteudo=el('textarea');
 const opts=(s,items)=>{s.replaceChildren(...items.map(([v,t])=>{const o=el('option',t);o.value=v;return o;}));};
 const label=(t,n)=>{const l=el('label',t);l.className='form-label';n.className='form-input';n.setAttribute('aria-label',t);l.append(n);const g=el('div');g.className='form-group';g.append(l);form.append(g);};
 nome.required=true;nome.maxLength=120;conteudo.required=true;conteudo.maxLength=2000;
 opts(campo,Object.entries(campos).map(([k,v])=>[k,v[0]]));
 opts(acao,[['mensagem','Mensagem'],['orientacao','Orientação'],['alerta','Alerta profissional']]);
 function atualizar(){const c=campos[campo.value][1];opts(operador,[['eq','Igual'],['ne','Diferente'],...(!c?[['gt','Maior'],['gte','Maior ou igual'],['lt','Menor'],['lte','Menor ou igual']]:[])]);opts(valor,(c||Array.from({length:(campos[campo.value][2]??10)+1},(_,i)=>i)).map(v=>[v,campos[campo.value][2]===3?respostasRespiratorias[campo.value][v]:String(v)]));}
 const atualizarCampos=()=>{atualizar();simValor.replaceChildren(...Array.from(valor.options,o=>o.cloneNode(true)));};
 campo.onchange=atualizarCampos;atualizarCampos();
 const aviso=el('p','A condição utiliza o valor registrado no diário do dia. Estas regras não são protocolos validados. Revise as regras existentes de tosse, catarro e ressecamento: as escalas do diário mudaram.');aviso.className='card-text';form.append(aviso);
 label('Nome',nome);label('SE - variável',campo);label('Condição',operador);label('Valor',valor);label('ENTÃO - ação',acao);label('Conteúdo',conteudo);
 const salvar=el('button','Criar regra desativada');salvar.type='submit';salvar.className='btn';form.append(salvar);
 let editando=null;
 const cancelar=el('button','Cancelar edição');cancelar.type='button';cancelar.className='btn btn-outline';cancelar.hidden=true;form.append(cancelar);
 function limparEdicao(){editando=null;form.reset();atualizarCampos();salvar.textContent='Criar regra desativada';cancelar.hidden=true;form.hidden=true;}
 cancelar.onclick=()=>{limparEdicao();status.textContent='Edição cancelada.';};
 function editar(r){form.hidden=false;editando=r;nome.value=r.nome;campo.value=r.campo;atualizarCampos();operador.value=r.operador;valor.value=String(r.valor);acao.value=r.acao;conteudo.value=r.conteudo;salvar.textContent='Salvar edição';cancelar.hidden=false;status.textContent='A regra ficará desativada após salvar. Revise e ative novamente.';nome.focus();}
 label('Valor fictício para simulação',simValor);
 const sim=el('button','Simular');sim.type='button';sim.className='btn btn-outline';form.append(sim);
 const regra=()=>({nome:nome.value,campo:campo.value,operador:operador.value,valor:campos[campo.value][1]?valor.value:Number(valor.value),acao:acao.value,conteudo:conteudo.value,patient_id:paciente});
 sim.onclick=()=>{const r=regra();const v=simValor.value;status.textContent=avaliar(r,campos[r.campo][1]?v:Number(v))?'Condição atendida':'Condição não atendida';};
 async function carregar(){
 const {data,error}=await db.from('personalized_rules').select('*').eq('patient_id',paciente);
 if(error){status.textContent='Regras indisponíveis.';return;}
 lista.replaceChildren();eventosLista.replaceChildren();
 if(!data.length){const vazio=el('p','Nenhuma regra cadastrada.');vazio.className='card-text';lista.append(vazio);}
 for(const r of data){const p=el('p',r.nome+' - '+(r.ativa?'Ativa':'Desativada'));const b=el('button',r.ativa?'Desativar':'Ativar');b.type='button';b.onclick=async()=>{b.disabled=true;const {error}=await db.from('personalized_rules').update({ativa:!r.ativa}).eq('id',r.id);if(error){status.textContent='Não foi possível alterar a regra.';b.disabled=false;}else await carregar();};const e=el('button','Editar');e.type='button';e.onclick=()=>editar(r);p.className='card-title';b.className='btn btn-outline';e.className='btn btn-outline';const card=el('div');card.className='card';card.append(p,b,e);lista.append(card);}
 const eventos=await db.from('personalized_rule_events').select('acao,conteudo,executed_at,invalidated_at').eq('patient_id',paciente).order('executed_at',{ascending:false}).limit(50);
 if(!eventos.error)for(const e of eventos.data){const p=el('p',new Date(e.executed_at).toLocaleString('pt-BR')+' - '+e.acao+': '+e.conteudo+(e.invalidated_at?' - Invalidado por correção do diário':''));p.className='card-text';eventosLista.append(p);}if(!eventosLista.children.length)eventosLista.append(el('p',eventos.error?'Histórico indisponível.':'Nenhum evento registrado.'));
 }
 form.onsubmit=async e=>{e.preventDefault();salvar.disabled=true;try{const dados=regra();const atual=editando;if(atual){delete dados.patient_id;const {data,error}=await db.from('personalized_rules').update({...dados,ativa:false}).eq('id',atual.id).eq('patient_id',paciente).eq('versao',atual.versao).select('id').single();if(error||!data)throw Error('Conflito de edição');limparEdicao();status.textContent='Regra editada e desativada. Revise antes de reativar.';}else{const {error}=await db.from('personalized_rules').insert(dados);if(error)throw error;limparEdicao();status.textContent='Regra criada.';}await carregar();}catch{status.textContent='Não foi possível salvar a regra. Confira se ela foi alterada em outra sessão.';}finally{salvar.disabled=false;}};
 container.append(nova,form,status,lista,historico);void carregar();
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
