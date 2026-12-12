const pitches=[
 ['Qual peça está reservada e para quem?','Escolha cor e tamanho','Confirme a reserva','Registre a retirada'],
 ['Quais problemas do pedido ainda aguardam solução?','Registre a ocorrência','Analise o atendimento','Confirme a resolução'],
 ['O cliente já autorizou o reparo?','Identifique o veículo','Anote o diagnóstico','Acompanhe até a entrega'],
 ['Quem pediu orçamento e ainda espera um retorno?','Registre a oportunidade','Agende o próximo contato','Anote a resposta ou venda'],
 ['Como evitar horários sobrepostos na equipe?','Escolha o profissional','Confirme o horário','Conclua o atendimento'],
 ['Qual atendimento em campo está em andamento?','Cadastre o serviço','Agende a visita','Registre a conclusão'],
 ['Quanto custa cada item da proposta?','Inclua produtos e quantidades','Confira os ajustes','Registre o aceite'],
 ['O pedido já saiu da cozinha?','Confira os itens','Marque o preparo','Confirme a entrega'],
 ['Em qual etapa está o equipamento?','Abra uma ordem','Registre a autorização','Acompanhe o reparo e a retirada'],
 ['Quem vai atender em cada endereço?','Registre o local','Reserve a equipe e o horário','Confirme a execução'],
 ['O frete cotado já foi contratado?','Informe origem e destino','Registre o aceite','Acompanhe o transporte'],
 ['Qual solicitação de garantia aguarda atendimento?','Identifique a referência','Registre a solicitação','Confira o atendimento'],
 ['Qual contrato precisa de uma decisão?','Defina a vigência','Acompanhe o vencimento','Renove ou encerre'],
 ['Como localizar a inspeção de um equipamento?','Identifique o equipamento','Confira o QR','Registre pendências e inspeções'],
 ['Quais entregas precisam de outra tentativa?','Cadastre a entrega','Registre uma falha de rota','Confirme a nova tentativa'],
 ['Quando voltar ao cliente para manutenção?','Defina a frequência','Registre a visita','Confira a próxima data'],
 ['Quais documentos precisam de renovação?','Informe o responsável','Acompanhe o prazo','Renove ou arquive'],
 ['Qual proposta ainda precisa ser enviada?','Cadastre a oportunidade manualmente','Confira o prazo','Registre participação e resultado']
]
const el=id=>document.getElementById(id)
products.forEach(([name],i)=>el('pick').add(new Option(name,i)))
el('pick').onchange=()=>location.hash=Number(el('pick').value)+1
el('print').onclick=()=>window.print()
function show(){
 const n=Number(location.hash.slice(1)),i=Number.isInteger(n)&&n>=1&&n<=products.length?n-1:0
 const [name,cat,url]=products[i],[question,...steps]=pitches[i]
 el('pick').value=i;el('cat').textContent=(i+1)+' / 18   •   '+cat.toUpperCase()
 el('name').textContent=name;el('benefit').textContent=question
 el('steps').replaceChildren(...steps.map((x,j)=>{const li=document.createElement('li'),num=document.createElement('small');num.textContent='0'+(j+1);li.append(num,x);return li}))
 el('demo').href='/'+url;el('prev').href='#'+(i||18);el('next').href='#'+(i===17?1:i+2)
 document.title=name+' • PG Fábrica'
}
window.onhashchange=show;show()
