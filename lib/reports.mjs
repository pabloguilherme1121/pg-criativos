import {PDFDocument,StandardFonts,rgb} from 'pdf-lib'
import {zipSync,strToU8} from 'fflate'
export async function pdf(rows,brand,date){
 const doc=await PDFDocument.create(),font=await doc.embedFont(StandardFonts.Helvetica),bold=await doc.embedFont(StandardFonts.HelveticaBold)
 const chars=new Set(font.getCharacterSet())
 const safe=s=>Array.from(String(s??'').replace(/\s+/g,' '),c=>chars.has(c.codePointAt(0))?c:'?').join('')
 let page,y
 const widths=[135,120,78,115,100,238]
 const text=(s,x,top,size=9,f=font,color=rgb(.07,.2,.22))=>page.drawText(safe(s),{x,y:top,size,font:f,color})
 function header(){
  page=doc.addPage([842,595]);y=497
  text(safe(brand).slice(0,65),28,554,15,bold)
  text(date+'   /   '+(rows.length-1)+' registros   /   '+doc.getPageCount(),620,554)
  page.drawRectangle({x:24,y:514,width:794,height:23,color:rgb(.05,.26,.25)})
  let x=28
  rows[0].forEach((v,i)=>{text(v,x,521,9,bold,rgb(1,1,1));x+=widths[i]})
 }
 header()
 for(const row of rows.slice(1)){
  const cells=row.map((s,i)=>{
   let line='',lines=[],w=0
   for(const ch of safe(s)){
    const a=font.widthOfTextAtSize(ch,9)
    if(w+a>widths[i]-9){lines.push(line);line='';w=0}
    line+=ch;w+=a
   }
   return [...lines,line]
  })
  const h=12*Math.max(...cells.map(c=>c.length))+10
  if(y-h<24)header()
  let x=28
  cells.forEach((lines,i)=>{lines.forEach((line,j)=>text(line,x,y-12*j));x+=widths[i]})
  y-=h;page.drawLine({start:{x:28,y:y+12},end:{x:814,y:y+12},thickness:.4,color:rgb(.8,.86,.86)})
 }
 return doc.save()
}
export function xlsx(rows){
 const xml=s=>String(s??'').replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
 const base='http://schemas.openxmlformats.org/',rel=base+'officeDocument/2006/relationships',ns=base+'spreadsheetml/2006/main'
 const link=(type,path)=>strToU8('<Relationships xmlns="'+base+'package/2006/relationships"><Relationship Id="rId1" Type="'+rel+'/'+type+'" Target="'+path+'"/></Relationships>')
 const rowXML=rows.map((r,i)=>'<row r="'+(i+1)+'">'+r.map((x,j)=>'<c r="'+String.fromCharCode(65+j)+(i+1)+'" t="inlineStr"><is><t xml:space="preserve">'+xml(x)+'</t></is></c>').join('')+'</row>').join('')
 return zipSync({
 '[Content_Types].xml':strToU8('<Types xmlns="'+base+'package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>'),
 '_rels/.rels':link('officeDocument','xl/workbook.xml'),
 'xl/_rels/workbook.xml.rels':link('worksheet','worksheets/sheet1.xml'),
 'xl/workbook.xml':strToU8('<workbook xmlns="'+ns+'" xmlns:r="'+rel+'"><sheets><sheet name="Operação" sheetId="1" r:id="rId1"/></sheets></workbook>'),
 'xl/worksheets/sheet1.xml':strToU8('<worksheet xmlns="'+ns+'"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" state="frozen"/></sheetView></sheetViews><cols><col min="1" max="5" width="26" customWidth="1"/><col min="6" max="6" width="65" customWidth="1"/></cols><sheetData>'+rowXML+'</sheetData><autoFilter ref="A1:F'+rows.length+'"/></worksheet>')
 })
}
