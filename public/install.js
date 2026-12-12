const products=[['Vista a Cor','Moda e reservas','#app24'],['Última Fatia','Pizzaria e ocorrências','#app26'],['Em Giro','Oficina e serviços','#app27'],['De Volta ao Cliente','Orçamentos','01.html'],['AgendaSmart','Agendamentos','/fabrica/agendasmart/index.html'],['ServicoPro','Serviços locais','/fabrica/servicopro/index.html'],['OrcaPro','Orçamentos','/fabrica/orcapro/index.html'],['PedidoExpress','Pedidos','/fabrica/pedidoexpress/index.html'],['TecOS','Ordens de serviço','/fabrica/tecos/index.html'],['Higieniza','Limpeza','/fabrica/higieniza/index.html'],['FreteCerto','Fretes','/linha2/fretecerto.html'],['Garantias','Pós-venda','/linha2/garantias.html'],['Contratos','Gestão documental','/linha2/contratos.html'],['Inspeção QR','Inspeções','/linha2/inspecao-qr.html'],['Entregas','Logística','/linha2/entregas.html'],['Manutenção Recorrente','Manutenção','/linha2/manutencao-recorrente.html'],['Documentos','Documentos digitais','/linha3/documentos.html'],['Radar Licitações','Pesquisa comercial','/linha3/radar.html']]
const search=document.querySelector('#searchApps'),catalog=document.querySelector('#catalog')
function displayCatalog(){
 const norm=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')
 catalog.replaceChildren()
 for(const [name,area,link] of products.filter(x=>norm(x.join(' ')).includes(norm(search.value.trim())))){
  let row=document.createElement('p'),a=document.createElement(link?'a':'span')
  a.textContent=name+' • '+area+(link?' • Testar ↗':' • Em avaliação')
  if(link)a.href=link
  row.append(a);catalog.append(row)
 }
 if(!catalog.childElementCount)catalog.textContent='Nenhum aplicativo encontrado.'
}
search.oninput=displayCatalog;displayCatalog()
if('serviceWorker' in navigator)navigator.serviceWorker.register('/sw.js').catch(()=>{})
window.addEventListener('beforeinstallprompt',e=>{
 e.preventDefault();const b=document.createElement('button');b.textContent='Instalar PG Criativos';b.onclick=async()=>{await e.prompt();b.remove()};document.querySelector('footer').append(b)
})
