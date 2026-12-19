self.onmessage=async e=>{
 try{
 const {createExtractorFromData}=await import('https://esm.sh/node-unrar-js@2.0.2/esm/index.esm.js?bundle&target=es2022');
 const r=await fetch('https://cdn.jsdelivr.net/npm/node-unrar-js@2.0.2/esm/js/unrar.wasm');
 const extractor=await createExtractorFromData({data:e.data,wasmBinary:await r.arrayBuffer()});
 const entries=extractor.extract({files:f=>/\.(png|jpe?g|webp|gif|avif)$/i.test(f.name)});
 const files=[];
 for(const file of entries.files)if(file.extraction)files.push([file.fileHeader.name,file.extraction.slice()]);
 postMessage(files,files.map(f=>f[1].buffer))
 }catch{postMessage({error:true})}
}