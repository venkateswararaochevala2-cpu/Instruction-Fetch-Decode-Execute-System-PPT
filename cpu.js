const bin=(n,w=4)=>Number(n).toString(2).padStart(w,'0');
const names=['LOAD','ADD','SUB','AND','OR','XOR','SHL','SHR','HALT'];
const original=[...(typeof CIRCUIT_DATA !== "undefined" ? CIRCUIT_DATA : require("./circuit-data.js")).rom];
const shortProgram=[5,19,128,...Array(13).fill(0)];
const decode=byte=>({opcode:byte>>4,op:(byte>>4)&7,operand:byte&15,halt:!!(byte&128)});
function alu(a,b,op){
 const sub=+(op===2),arith=+(op===1||op===2);let carry=sub,sum=0,rows=[];
 for(let i=0;i<4;i++){const x=(a>>i)&1,original=(b>>i)&1,y=original^sub,cin=carry,p=x^y,g=x&y,h=p&cin,s=p^cin;carry=g|h;sum|=s<<i;rows.push({i,x,original,y,cin,p,g,h,s,carry});}
 const choices=[b,sum,sum,a&b,a|b,a^b,(a<<1)&15,a>>1];
 return {a,b,op,sub,arith,rows,choices,y:choices[op],carry:carry&arith,rawCarry:carry};
}
class CPU {
 constructor(program=shortProgram){this.rom=[...program];this.manual=false;this.manualByte=5;this.reset();}
 reset(){Object.assign(this,{pc:0,ir:0,b:0,acc:0,carry:0,t0:0,t1:0,t2:0,halted:0,tick:0,last:'Reset · ready to prime T0',history:[],calculation:null});}
 signals(){const d=decode(this.ir);return {t0:this.t0,t1:this.t1,exec:+(this.t2&&!d.halt),sub:+(d.op===2),arith:+(d.op===1||d.op===2),op:d.op,halted:this.halted};}
 step(){
  if(this.halted)return;const old={...this},d=decode(old.ir),s=this.signals();this.tick++;this.calculation=null;
  if(s.t0){this.ir=this.manual?this.manualByte:this.rom[old.pc];this.last='Fetch · IR ← '+bin(this.ir,8);}
  else if(s.t1){this.b=d.operand;this.last=d.halt?'Decode · HALTED ← 1':'Decode · B ← '+bin(this.b);}
  else if(s.exec){const r=alu(old.acc,old.b,d.op);this.acc=r.y;this.carry=r.carry;this.pc=(old.pc+1)&15;this.calculation=r;this.last='Execute · '+names[d.op]+' = '+this.acc;}
  else this.last='Clock · prime T0';
  this.t0=+(!(old.t0||old.t1||old.halted));this.t1=old.t0;this.t2=+(old.t1&&!d.halt);this.halted=+(old.halted||(old.t1&&d.halt));
  this.history.unshift({tick:this.tick,text:this.last,acc:this.acc});
 }
}
if(typeof module!=='undefined')module.exports={CPU,alu,decode,original,shortProgram};
