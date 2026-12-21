export function fillTemplate(book:any,regions:string[],warehousesFor:(region:string)=>string[],ports:string[],headers:string[]){
 const sheet=book.addWorksheet('拖车费单价配置',{views:[{state:'frozen',ySplit:1}]});
 const dict=book.addWorksheet('仓库字典',{state:'hidden'});
 sheet.addRow(headers);
 sheet.columns.forEach((column:any,i:number)=>column.width=[18,26,18,32][i]);
 const row=sheet.getRow(1);
 row.height=24;
 row.font={bold:true,color:{argb:'FFFFFFFF'}};
 row.fill={type:'pattern',pattern:'solid',fgColor:{argb:'FF114C95'}};
 row.alignment={vertical:'middle',horizontal:'center'};
 regions.forEach((region,i)=>{
   const names=warehousesFor(region),col=String.fromCharCode(65+i);
   dict.getColumn(i+1).values=[region,...names];
   book.definedNames.add('仓库字典!$'+col+'$2:$'+col+'$'+Math.max(2,names.length+1),'仓库_'+region);
 });
 const list=(range:string,formula:string,error:string)=>sheet.dataValidations.add(range,{
   type:'list',allowBlank:false,showErrorMessage:true,errorStyle:'stop',errorTitle:'请选择有效选项',error,formulae:[formula]
 });
 list('A2:A1001','"'+regions.join(',')+'"','请从下拉列表选择区域');
 list('B2:B1001','INDIRECT("仓库_"&$A2)','请先选区域，再选择该区域的拣货仓库');
 list('C2:C1001','"'+ports.join(',')+'"','请从下拉列表选择起运港');
 return book.xlsx.writeBuffer();
}
