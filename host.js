// usage: node host.js file.wasm calls.json [skipIndex,...]  -> one JSON line per call
// Minimal Soroban host in JS: enough of the env interface to run solang output.
const fs=require('fs');const [,,wasm,cf,skip]=process.argv;
const U=(1n<<64n)-1n,u=v=>BigInt.asUintN(64,v),s=v=>BigInt.asIntN(64,v);
const env=JSON.parse(fs.readFileSync(__dirname+'/env.json'));const names={};
for(const m of env.modules)for(const f of m.functions)names[m.export+'.'+f.export]=f.name;
const T={u64:64,i64:65,u128:68,i128:69,u256:70,i256:71,bytes:72,str:73,sym:74,vec:75,map:76,addr:77};
const SM={u64:6,i64:7,u128:10,i128:11,u256:12,i256:13};
const objs=[null];let mem;let store=new Map();
const mk=(t,v)=>{objs.push({t,v});return s((BigInt(objs.length-1)<<32n)|BigInt(T[t]))};
const u32v=n=>s((BigInt(n)<<32n)|4n), VOID=2n;
class Trap extends Error{};const trap=m=>{throw new Trap(m)};
const ob=(v,t)=>{v=u(v);const o=objs[Number(v>>32n)];if(Number(v&255n)!==T[t]||!o||o.t!==t)trap('bad object '+t+' tag '+(v&255n));return o.v};
const n32=v=>{v=u(v);if((v&0xffffffffn)!==4n)trap('bad u32val '+v.toString(16));return Number(v>>32n)};
// decode any Val to {t,v}
function de(v){v=u(v);const g=Number(v&255n);const body=v>>8n;
 if(g===0||g===1){if(body)trap('bad bool val');return{t:'bool',v:!!g}} if(g===2)return{t:'void'};
 if(g===3)return{t:'err',v:v};
 if(g===4||g===5){if((v>>8n)&0xffffffn)trap('bad 32val '+v.toString(16));return g===4?{t:'u32',v:v>>32n}:{t:'i32',v:BigInt.asIntN(32,v>>32n)}}
 for(const k in SM)if(SM[k]===g)return{t:k,v:k[0]==='i'?BigInt.asIntN(56,body):body};
 if(g===8||g===9)return{t:g===8?'tp':'du',v:body};
 if(g===14){let r='',b=body;const A="?_0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";while(b){r=A[Number(b&63n)]+r;b>>=6n}return{t:'sym',v:r}}
 for(const k in T)if(T[k]===g){const o=objs[Number(v>>32n)];if(!o||o.t!==k||((v>>8n)&0xffffffn))trap('bad obj val');return o}
 trap('bad tag '+g)}
const canon=v=>{const o=de(v);if(o.t==='vec')return'['+o.v.map(canon)+']';if(o.t==='map')return'{'+o.v.map(e=>canon(e[0])+':'+canon(e[1]))+'}';
 return o.t+':'+(Buffer.isBuffer(o.v)?o.v.toString('hex'):o.v)};
const RK=['bool','void','err','u32','i32','u64','i64','x','y','u128','i128','u256','i256','bytes','str','sym','vec','map','addr'];
function cmp(a,b){a=de(a);b=de(b);if(a.t!==b.t)return RK.indexOf(a.t)<RK.indexOf(b.t)?-1:1;
 if(a.t==='vec'){for(let i=0;i<Math.min(a.v.length,b.v.length);i++){const c=cmp(a.v[i],b.v[i]);if(c)return c}return Math.sign(a.v.length-b.v.length)}
 if(a.t==='map'){for(let i=0;i<Math.min(a.v.length,b.v.length);i++){const c=cmp(a.v[i][0],b.v[i][0])||cmp(a.v[i][1],b.v[i][1]);if(c)return c}return Math.sign(a.v.length-b.v.length)}
 if(Buffer.isBuffer(a.v))return Buffer.compare(a.v,b.v);return a.v<b.v?-1:a.v>b.v?1:0}
const rd=(p,l)=>{p=n32(p);l=n32(l);if(p+l>mem.buffer.byteLength)trap('oob');return Buffer.from(new Uint8Array(mem.buffer,p,l))};
const vals=(p,l)=>{p=n32(p);l=n32(l);const d=new DataView(mem.buffer);return Array.from({length:l},(_,i)=>d.getBigInt64(p+8*i,true))};
const cp=(b,bp,lp,l)=>{bp=n32(bp);lp=n32(lp);l=n32(l);if(bp+l>b.length||lp+l>mem.buffer.byteLength)trap('oob');new Uint8Array(mem.buffer).set(b.subarray(bp,bp+l),lp);return VOID};
const idx=(a,i)=>{i=n32(i);if(i>=a.length)trap('index');return i};
const p2=(a,b)=>(u(a)<<64n)|u(b),p4=(a,b,c,d)=>(p2(a,b)<<128n)|p2(c,d);
const sk=(k,t)=>{let c;try{c=canon(k)}catch(e){c='raw'+u(k)}return u(t)+'|'+c};const chk=v=>(de(v),v);
const mput=(m,k,v)=>{m=m.slice();const i=m.findIndex(e=>cmp(e[0],k)===0);if(i>=0)m[i]=[k,v];else{m.push([k,v]);m.sort((x,y)=>cmp(x[0],y[0]))}return m};
const H={
 log_from_linear_memory:()=>VOID,contract_event:()=>VOID,fail_with_error:()=>trap('fail_with_error'),
 obj_cmp:(a,b)=>BigInt(cmp(a,b)),get_current_contract_address:()=>mk('addr',Buffer.alloc(32,7)),
 obj_from_u64:a=>mk('u64',u(a)),obj_to_u64:a=>s(ob(a,'u64')),obj_from_i64:a=>mk('i64',s(a)),obj_to_i64:a=>ob(a,'i64'),
 obj_from_u128_pieces:(a,b)=>mk('u128',p2(a,b)),obj_from_i128_pieces:(a,b)=>mk('i128',BigInt.asIntN(128,p2(a,b))),
 obj_to_u128_lo64:a=>s(ob(a,'u128')),obj_to_u128_hi64:a=>s(ob(a,'u128')>>64n),obj_to_i128_lo64:a=>s(ob(a,'i128')),obj_to_i128_hi64:a=>s(ob(a,'i128')>>64n),
 obj_from_u256_pieces:(a,b,c,d)=>mk('u256',p4(a,b,c,d)),obj_from_i256_pieces:(a,b,c,d)=>mk('i256',BigInt.asIntN(256,p4(a,b,c,d))),
 map_new:()=>mk('map',[]),map_put:(m,k,v)=>mk('map',mput(ob(m,'map'),k,chk(v))),
 map_get:(m,k)=>{const e=ob(m,'map').find(e=>cmp(e[0],k)===0);return e?e[1]:trap('map_get')},
 map_del:(m,k)=>{const a=ob(m,'map'),i=a.findIndex(e=>cmp(e[0],k)===0);return i<0?trap('map_del'):mk('map',a.filter((_,j)=>j!==i))},
 map_len:m=>u32v(ob(m,'map').length),map_has:(m,k)=>ob(m,'map').some(e=>cmp(e[0],k)===0)?1n:0n,
 map_new_from_linear_memory:(k,v,l)=>trap('NOHOST map_new_lm'),
 vec_new:()=>mk('vec',[]),vec_put:(a,i,v)=>{a=ob(a,'vec').slice();a[idx(a,i)]=chk(v);return mk('vec',a)},
 vec_get:(a,i)=>{a=ob(a,'vec');return a[idx(a,i)]},vec_len:a=>u32v(ob(a,'vec').length),
 vec_push_back:(a,v)=>mk('vec',ob(a,'vec').concat([chk(v)])),vec_pop_back:a=>{a=ob(a,'vec');return a.length?mk('vec',a.slice(0,-1)):trap('pop')},
 vec_new_from_linear_memory:(p,l)=>mk('vec',vals(p,l).map(chk)),
 vec_unpack_to_linear_memory:(a,p,l)=>{a=ob(a,'vec');if(a.length!==n32(l))trap('unpack len');const d=new DataView(mem.buffer);a.forEach((v,i)=>d.setBigInt64(n32(p)+8*i,v,true));return VOID},
 put_contract_data:(k,v,t)=>{chk(v);store.set(sk(k,t),v);return VOID},has_contract_data:(k,t)=>store.has(sk(k,t))?1n:0n,
 get_contract_data:(k,t)=>{const v=store.get(sk(k,t));return v===undefined?trap('missing storage'):v},
 del_contract_data:(k,t)=>{store.delete(sk(k,t));return VOID},
 bytes_new:()=>mk('bytes',Buffer.alloc(0)),bytes_len:a=>u32v(ob(a,'bytes').length),bytes_get:(a,i)=>{a=ob(a,'bytes');return u32v(a[idx(a,i)])},
 bytes_put:(a,i,v)=>{a=Buffer.from(ob(a,'bytes'));v=n32(v);if(v>255)trap('byte');a[idx(a,i)]=v;return mk('bytes',a)},
 bytes_push:(a,v)=>{v=n32(v);if(v>255)trap('byte');return mk('bytes',Buffer.concat([ob(a,'bytes'),Buffer.from([v])]))},
 bytes_pop:a=>{a=ob(a,'bytes');return a.length?mk('bytes',Buffer.from(a.subarray(0,-1))):trap('pop')},
 bytes_slice:(a,i,j)=>{a=ob(a,'bytes');i=n32(i);j=n32(j);if(i>j||j>a.length)trap('slice');return mk('bytes',Buffer.from(a.subarray(i,j)))},
 bytes_append:(a,b)=>mk('bytes',Buffer.concat([ob(a,'bytes'),ob(b,'bytes')])),
 bytes_new_from_linear_memory:(p,l)=>mk('bytes',rd(p,l)),string_new_from_linear_memory:(p,l)=>mk('str',rd(p,l)),symbol_new_from_linear_memory:(p,l)=>mk('sym',rd(p,l).toString()),
 string_len:a=>u32v(ob(a,'str').length),bytes_copy_to_linear_memory:(a,b,c,d)=>cp(ob(a,'bytes'),b,c,d),string_copy_to_linear_memory:(a,b,c,d)=>cp(ob(a,'str'),b,c,d),
 compute_hash_sha256:a=>mk('bytes',require('crypto').createHash('sha256').update(ob(a,'bytes')).digest()),
};
for(const [t,b] of [['u256',256],['i256',256]])[['hi_hi',192n],['hi_lo',128n],['lo_hi',64n],['lo_lo',0n]].forEach(([n,sh])=>H['obj_to_'+t+'_'+n]=a=>s(ob(a,t)>>sh));
const mod=new WebAssembly.Module(fs.readFileSync(wasm));const io={};
for(const i of WebAssembly.Module.imports(mod)){const n=names[i.module+'.'+i.name];(io[i.module]??={})[i.name]=H[n]||(()=>trap('NOHOST '+n))}
const enc=([t,v])=>{switch(t){case'bool':return v?1n:0n;case'u32':return s((BigInt(v)<<32n)|4n);case'i32':return s((BigInt.asUintN(32,BigInt(v))<<32n)|5n);
 case'bytes':return mk('bytes',Buffer.from(v,'hex'));case'str':return mk('str',Buffer.from(v));case'vec':return mk('vec',v.map(enc));
 default:v=BigInt(v);const sg=t[0]==='i';if(sg?BigInt.asIntN(56,v)===v:v<(1n<<56n))return s((v<<8n)|BigInt(SM[t]));return mk(t,v)}};
const fmt=v=>{const o=de(v);switch(o.t){case'void':return'void';case'vec':return'['+o.v.map(fmt).join(' ')+']';case'map':return'['+o.v.map(e=>fmt(e[1])).join(' ')+']';
 case'bytes':return'0x'+o.v.toString('hex');case'str':return'"'+o.v.toString('latin1')+'"';case'addr':case'sym':case'err':return o.t+o.v;default:return String(o.v)}};
const typ=v=>{const o=de(v);return o.t==='vec'||o.t==='map'?o.t+'('+o.v.map(e=>typ(o.t==='map'?e[1]:e))+')':o.t};
const calls=JSON.parse(fs.readFileSync(cf));const sk0=new Set((skip||'').split(',').filter(Boolean).map(Number));
const run=(f,a)=>{const inst=new WebAssembly.Instance(mod,io);mem=inst.exports.memory;const save=new Map(store);
 try{const r=inst.exports[f](...a.map(enc));return{r:fmt(r),t:typ(r)}}catch(e){store=save;if(e instanceof TypeError)return{r:'HARNESS '+e.message};return{r:'REVERT',m:e.message}}};
const out=x=>fs.writeSync(1,JSON.stringify(x)+'\n');
if(WebAssembly.Module.exports(mod).some(e=>e.name==='__constructor')){const r=run('__constructor',[]);if(r.r!=='void')out({ctor:r})}
calls.forEach(([f,a],i)=>{if(sk0.has(i))return out({r:'HANG'});out(run(f,a))});
