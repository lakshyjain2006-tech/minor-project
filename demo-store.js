const collections = {};
let serial = Promise.resolve(), seq=0;
const db = {
    collection(name){
        const data=collections[name]??=new Map();
        const query=(filters=[])=>({
            doc(id='record'+(++seq)){
                return {id,async get(){return {id,exists:data.has(id),data:()=>data.get(id),ref:this}},
                    async update(value){this.put(value)},put(value){data.set(id,{...data.get(id),...value})}};
            },
            async add(value){const ref=this.doc();ref.put(value);return ref},
            where(key,op,value){return query([...filters,r=>op==='in'?value.includes(r[key]):r[key]===value])},
            startAt(){return this},endAt(){return this},limit(){return this},orderBy(){return this},
            async get(){
                const docs=[];
                for(const [id,d] of data)if(filters.every(f=>f(d)))docs.push(await this.doc(id).get());
                return {docs,size:docs.length,empty:docs.length===0,forEach:f=>docs.forEach(f)};
            }
        });
        return query();
    },
    runTransaction(fn){
        const result=serial.then(async()=>{
            const writes=[];
            const write=(ref,data)=>writes.push(()=>ref.put(data));
            const output=await fn({get:ref=>ref.get(),getAll:(...refs)=>Promise.all(refs.map(r=>r.get())),create:write,update:write});
            writes.forEach(f=>f());
            return output;
        });
        serial=result.catch(()=>{});
        return result;
    }
};
module.exports={db,collections};
