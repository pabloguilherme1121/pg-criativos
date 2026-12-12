/** Calculadora educativa em centavos. Sem efeitos, dados remotos ou tributação real. */
const MAX_TOTAL_CENTS = 10_000_000_000;
const fmt = new Intl.NumberFormat('pt-BR', { style:'currency', currency:'BRL', minimumFractionDigits:2, maximumFractionDigits:2 });

export function parseMoney(value) {
  const s=String(value??'').trim();
  if (!/^\d{1,7}(?:[.,]\d{1,2})?$/.test(s)) throw Error('Preço ou valor inválido: informe reais e até dois centavos, sem separador de milhar.');
  const [reais, cents='']=s.replace(',','.').split('.');
  return Number(reais)*100+Number(cents.padEnd(2,'0'));
}
export function parsePercent(value) {
  const s=String(value??'').trim();
  if (!/^\d{1,3}(?:[.,]\d{1,2})?$/.test(s)) throw Error('Percentual inválido.');
  const [whole, fraction='']=s.replace(',','.').split('.');
  const basisPoints=Number(whole)*100+Number(fraction.padEnd(2,'0'));
  if (basisPoints>10000) throw Error('Percentual deve estar entre 0 e 100.');
  return basisPoints;
}
export function parseQuantity(value) {
  const s=String(value??'').trim();
  if (!/^\d{1,3}$/.test(s)|| Number(s)<1) throw Error('Quantidade deve ser um inteiro de 1 a 999.');
  return Number(s);
}
const roundBps=(amount,bps)=>Number((BigInt(amount)*BigInt(bps)+5000n)/10000n);
export function formatBRL(cents) {
  if (!Number.isSafeInteger(cents)||cents<0||cents>MAX_TOTAL_CENTS) throw Error('Valor em centavos fora do intervalo.');
  return fmt.format(cents/100);
}
export function calculateQuote(rows,{discountPercent='0',surchargePercent='0'}={}) {
  if (!Array.isArray(rows)||rows.length<1||rows.length>50) throw Error('Orçamento deve conter entre 1 e 50 itens.');
  const discountBps=parsePercent(discountPercent), surchargeBps=parsePercent(surchargePercent);
  let subtotalCents=0;
  const lines=rows.map((r,index)=>{
    const description=typeof r?.description==='string'?r.description.trim():'';
    if (!description||description.length>120) throw Error(`Descrição inválida no item ${index+1} (1 a 120 caracteres).`);
    const quantity=parseQuantity(r.quantity), unitCents=parseMoney(r.price);
    const lineCents=quantity*unitCents;
    subtotalCents+=lineCents;
    if(subtotalCents>MAX_TOTAL_CENTS) throw Error('Orçamento excede limite demonstrativo.');
    return Object.freeze({description,quantity,unitCents,lineCents});
  });
  const discountCents=roundBps(subtotalCents,discountBps);
  const baseCents=subtotalCents-discountCents;
  const surchargeCents=roundBps(baseCents,surchargeBps);
  const totalCents=baseCents+surchargeCents;
  if(totalCents>MAX_TOTAL_CENTS) throw Error('Orçamento excede limite demonstrativo.');
  return Object.freeze({lines:Object.freeze(lines),subtotalCents,discountCents,surchargeCents,totalCents,discountBps,surchargeBps});
}
