(function(root){
const types=['Kitchen','MBR','CBR','GBR','TV Unit','Paneling'];
function cost(r,p){const n=k=>{const v=Number(r[k]||0);if(!Number.isFinite(v)||v<0)throw Error('Measurements must be positive numbers');return v};const rate=k=>{const v=Number(p[k]);if(!Number.isFinite(v)||v<=0)throw Error('Enter valid rates and ceiling height');return v};
switch(r.type){case 'Kitchen':return (n('base')*3+n('wall')*2+n('loft')*2)*rate('kitchen');case 'MBR':case 'CBR':case 'GBR':return (n('wardrobe')*rate('height')+n('dressing'))*rate('box');case 'TV Unit':return n('tv')*rate('box');case 'Paneling':return n('panel')*rate('height')*rate('panel');default:throw Error('Unknown item type')}}
function dimensions(text){text=text.replace(/[’‘`]/g,"'").replace(/[“”]/g,'"').replace(/(\d)\s*'\s*[-–]\s*(\d)/g,"$1' $2");const result=[];const seen=new Set();const add=(raw,ft)=>{if(ft>0&&ft<=300&&!seen.has(raw)){seen.add(raw);result.push({raw,feet:Math.round(ft*1000)/1000})}};
for(const m of text.matchAll(/(\d+(?:\.\d+)?)\s*(?:feet|foot|ft|['′])(?:\s*[-–]?\s*(\d+(?:\.\d+)?)\s*(?:inches|inch|in|["″]))?/gi))add(m[0],+m[1]+ +(m[2]||0)/12);
for(const m of text.matchAll(/(\d+(?:\.\d+)?)\s*(mm|cm|metres?|meters?|m|inches|inch|in)\b/gi)){let unit=m[2].toLowerCase();add(m[0],+m[1]*(unit==='mm'?1/304.8:unit==='cm'?1/30.48:unit.startsWith('in')?1/12:1/0.3048))}return result}
root.Estimator={cost,dimensions,types};if(typeof module!=='undefined')module.exports=root.Estimator;
})(globalThis);
