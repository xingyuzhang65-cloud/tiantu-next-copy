export function fillTemplate(book:any,warehouses:string[],ports:string[],headers:string[]){
 const sheet=book.addWorksheet('拖车费单价配置',{views:[{state:'frozen',ySplit:1}]});
 const dict=book.addWorksheet('基础数据',{state:'hidden'});
 sheet.addRow(headers);
 sheet.columns.forEach((column:any,i:number)=>column.width=[26,28,32][i]);
 const row=sheet.getRow(1);
 row.height=24;
 row.font={bold:true,color:{argb:'FFFFFFFF'}};
 row.fill={type:'pattern',pattern:'solid',fgColor:{argb:'FF114C95'}};
 row.alignment={vertical:'middle',horizontal:'center'};
 dict.getColumn(1).values=['拣货仓库',...warehouses];
 dict.getColumn(2).values=['起运港',...ports];
 book.definedNames.add('基础数据!$A$2:$A$'+Math.max(2,warehouses.length+1),'TruckingWarehouses');
 book.definedNames.add('基础数据!$B$2:$B$'+Math.max(2,ports.length+1),'TruckingDeparturePlaces');
 const list=(range:string,formula:string,error:string)=>sheet.dataValidations.add(range,{
   type:'list',allowBlank:false,showErrorMessage:true,errorStyle:'stop',errorTitle:'请选择有效选项',error,formulae:[formula]
 });
 list('A2:A1001','TruckingWarehouses','请从下拉列表选择拣货仓库');
 list('B2:B1001','TruckingDeparturePlaces','请从下拉列表选择起运港（港口或机场）');
 return book.xlsx.writeBuffer();
}
