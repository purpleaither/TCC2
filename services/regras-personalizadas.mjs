export const campos = {
 pain_rest: ['Dor em repouso', null], pain_movement: ['Dor em movimento', null],
 stiffness: ['Rigidez',['Nenhuma','Leve','Moderada','Intensa']],
 fatigue: ['Fadiga',['Nenhuma','Leve','Moderada','Intensa']],
 mood: ['Humor',['Bem','Regular','Desanimado']],
 dyspnea_rest: ['Falta de ar em repouso',null,10],
 dyspnea_exertion: ['Falta de ar ao se mexer',null,10],
 cough_level: ['Tosse',null,3], secretion_level: ['Secreção (catarro)',null,3],
 airway_dryness: ['Ressecamento ou irritação nas vias aéreas',null,3],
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
 const form=el('form'), status=el('p'), lista=el('div');
 status.setAttribute('role','status');
 const campo=el('select'), operador=el('select'), valor=el('select'), nome=el('input'), acao=el('select'), conteudo=el('textarea');
 const opts=(s,items)=>{s.replaceChildren(...items.map(([v,t])=>{const o=el('option',t);o.value=v;return o;}));};
 const label=(t,n)=>{const l=el('label',t);n.setAttribute('aria-label',t);l.append(n);form.append(l);};
 nome.required=true;nome.maxLength=120;conteudo.required=true;conteudo.maxLength=2000;
 opts(campo,Object.entries(campos).map(([k,v])=>[k,v[0]]));
 opts(acao,[['mensagem','Mensagem'],['orientacao','Orientação'],['alerta','Alerta profissional']]);
 function atualizar(){const c=campos[campo.value][1];opts(operador,[['eq','Igual'],['ne','Diferente'],...(!c?[['gt','Maior'],['gte','Maior ou igual'],['lt','Menor'],['lte','Menor ou igual']]:[])]);opts(valor,(c||Array.from({length:(campos[campo.value][2]??10)+1},(_,i)=>i)).map(v=>[v,campos[campo.value][2]===3?['Ausente','Leve','Moderada','Intensa'][v]:String(v)]));}
 campo.onchange=atualizar;atualizar();
 label('Nome',nome);label('SE - variável',campo);label('Condição',operador);label('Valor',valor);label('ENTÃO - ação',acao);label('Conteúdo',conteudo);
 const salvar=el('button','Criar regra desativada');salvar.type='submit';form.append(salvar);
 let editando=null;
 const cancelar=el('button','Cancelar edição');cancelar.type='button';cancelar.hidden=true;form.append(cancelar);
 function limparEdicao(){editando=null;form.reset();atualizar();salvar.textContent='Criar regra desativada';cancelar.hidden=true;}
 cancelar.onclick=()=>{limparEdicao();status.textContent='Edição cancelada.';};
 function editar(r){editando=r;nome.value=r.nome;campo.value=r.campo;atualizar();operador.value=r.operador;valor.value=String(r.valor);acao.value=r.acao;conteudo.value=r.conteudo;salvar.textContent='Salvar edição';cancelar.hidden=false;status.textContent='A regra ficará desativada após salvar. Revise e ative novamente.';nome.focus();}
 const sim=el('button','Simular');sim.type='button';form.append(sim);
 const regra=()=>({nome:nome.value,campo:campo.value,operador:operador.value,valor:campos[campo.value][1]?valor.value:Number(valor.value),acao:acao.value,conteudo:conteudo.value,patient_id:paciente});
 sim.onclick=()=>{const r=regra();const v=prompt('Valor fictício para simulação');if(v!==null)status.textContent=avaliar(r,campos[r.campo][1]?v:v.trim()===''?null:Number(v))?'Condição atendida':'Condição não atendida';};
 async function carregar(){
 const {data,error}=await db.from('personalized_rules').select('*').eq('patient_id',paciente);
 if(error){status.textContent='Regras indisponíveis.';return;}
 lista.replaceChildren();
 for(const r of data){const p=el('p',r.nome+' - '+(r.ativa?'Ativa':'Desativada'));const b=el('button',r.ativa?'Desativar':'Ativar');b.type='button';b.onclick=async()=>{b.disabled=true;const {error}=await db.from('personalized_rules').update({ativa:!r.ativa}).eq('id',r.id);if(error){status.textContent='Não foi possível alterar a regra.';b.disabled=false;}else await carregar();};const e=el('button','Editar');e.type='button';e.onclick=()=>editar(r);p.append(b,e);lista.append(p);}
 const eventos=await db.from('personalized_rule_events').select('acao,conteudo,executed_at,invalidated_at').eq('patient_id',paciente).order('executed_at',{ascending:false}).limit(50);
 if(!eventos.error)for(const e of eventos.data)lista.append(el('p',e.executed_at+' - '+e.acao+': '+e.conteudo+(e.invalidated_at?' - Invalidado por correção do diário':'')));
 }
 form.onsubmit=async e=>{e.preventDefault();salvar.disabled=true;try{const dados=regra();const atual=editando;if(atual){delete dados.patient_id;const {data,error}=await db.from('personalized_rules').update({...dados,ativa:false}).eq('id',atual.id).eq('patient_id',paciente).eq('versao',atual.versao).select('id').single();if(error||!data)throw Error('Conflito de edição');limparEdicao();status.textContent='Regra editada e desativada. Revise antes de reativar.';}else{const {error}=await db.from('personalized_rules').insert(dados);if(error)throw error;limparEdicao();status.textContent='Regra criada.';}await carregar();}catch{status.textContent='Não foi possível salvar a regra. Confira se ela foi alterada em outra sessão.';}finally{salvar.disabled=false;}};
 container.append(form,status,lista);void carregar();
}
export async function mostrarOrientacoes(db,paciente,container){
 container.replaceChildren();
 const {data,error}=await db.from('personalized_rule_events').select('conteudo,executed_at').eq('patient_id',paciente).in('acao',['mensagem','orientacao']).is('invalidated_at',null).order('executed_at',{ascending:false}).limit(20);
 if(error||!container.isConnected)return;
 for(const e of data){const p=document.createElement('p');p.textContent=e.conteudo+' ('+new Date(e.executed_at).toLocaleString('pt-BR')+')';container.append(p);}
}
