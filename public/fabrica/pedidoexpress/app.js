const items=[['Smash da Casa',3290],['Pizza Margherita',4990],['Suco de laranja',900]]
const $=id=>document.getElementById(id),money=c=>(c/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'})
const qty=items.map(()=>0)
function draw(){
 const sum=qty.reduce((v,n,i)=>v+n*items[i][1],0)
 $('bag').textContent=qty.map((n,i)=>n?n+' × '+items[i][0]:'').filter(Boolean).join(' • ')||'Sua sacola está vazia'
 $('total').textContent=money(sum?sum+Number($('delivery').value):0)
 $('finish').disabled=!sum
 $('result').textContent=''
 items.forEach((item,i)=>{
 $('n'+i).textContent=qty[i]
 $('minus'+i).disabled=!qty[i]
 $('plus'+i).disabled=qty[i]>=20
 })
}
items.forEach(([name,c],i)=>{
 const row=document.createElement('article')
 row.innerHTML='<b>'+name+'<br>'+money(c)+'</b><button id=minus'+i+' aria-label="Remover '+name+'">−</button><span id=n'+i+'></span><button id=plus'+i+' aria-label="Adicionar '+name+'">+</button>'
 $('menu').append(row)
 $('plus'+i).onclick=()=>{qty[i]++;draw()}
 $('minus'+i).onclick=()=>{qty[i]--;draw()}
})
$('delivery').onchange=draw
$('finish').onclick=()=>{
 const summary=$('bag').textContent+' • '+$('delivery').selectedOptions[0].text+' • '+$('total').textContent
 qty.fill(0);draw();$('result').textContent='Pedido simulado • '+summary
}
draw()
