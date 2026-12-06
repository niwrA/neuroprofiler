/** Browser-only export adapter; payloads are prepared by application capabilities. */
export function downloadJson(payload,filename){
 const blob=new Blob([JSON.stringify(payload,null,2)],{type:'application/json'});
 const url=URL.createObjectURL(blob),link=document.createElement('a');
 link.href=url;link.download=filename;
 document.body.appendChild(link);
 try{link.click()}finally{link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000)}
}
export function describeSelectedFile(file){
 if(!file||typeof file.name!=='string'||!Number.isFinite(file.size)||file.size<0)throw TypeError('Invalid selected file');
 return {loaded:true,name:file.name,size:file.size,updated:Number.isFinite(file.lastModified)?new Date(file.lastModified).toLocaleDateString():'Unknown',status:'metadata_only'};
}
