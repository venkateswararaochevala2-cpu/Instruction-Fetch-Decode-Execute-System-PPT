"use strict";
const $ = id => document.getElementById(id);
const bin = (n, width=4) => n.toString(2).padStart(width,"0");
const names = ["LOAD","ADD","SUB","AND","OR","XOR","SHL","SHR","HALT"];
const demo = [...CIRCUIT_DATA.rom];
let rom = [...demo], manual = false, manualByte = 5, timer = null;
let cpu, history, last, changed;
const decode = byte => ({opcode:byte>>4, op:(byte>>4)&7, operand:byte&15, halt:!!(byte&128)});
const nameOf = byte => decode(byte).halt ? "HALT" : names[decode(byte).op];
function alu(a,b,op) {
  const sub = +(op===2), arith = +(op===1||op===2);
  let carry=sub, sum=0, rows=[];
  for(let i=0;i<4;i++){
    const x=(a>>i)&1, original=(b>>i)&1, y=original^sub, cin=carry;
    const p=x^y, g=x&y, h=p&cin, s=p^cin;
    carry=g|h; sum|=s<<i;
    rows.push({i,x,original,y,cin,p,g,h,s,carry});
  }
  const choices=[b,sum,sum,a&b,a|b,a^b,(a<<1)&15,a>>1];
  return {a,b,op,sub,arith,rows,sum,choices,y:choices[op],carry:carry&arith,rawCarry:carry};
}
function record(title, detail){
  last={title,detail}; history.unshift({tick:cpu.tick,title,detail});
  if(history.length>80)history.pop();
}
function reset(){
  pause(); cpu={pc:0,ir:0,b:0,acc:0,carry:0,t0:0,t1:0,t2:0,halted:0,tick:0}; history=[]; changed=[];
  last={title:"Ready for the clock",detail:"Reset clears PC, IR, B, ACC, CARRY and the timing flip-flops. The first clock edge primes T0."};
  render();
}
function signals(){const d=decode(cpu.ir);return {t0:cpu.t0,t1:cpu.t1,exec:cpu.t2&&!d.halt?1:0,sub:+(d.op===2),arith:+(d.op===1||d.op===2),op:d.op,halted:cpu.halted};}
function step(){
  if(cpu.halted)return;
  const old={...cpu}, d=decode(old.ir), s=signals(); cpu.tick++;
  if(s.t0){
    cpu.ir=manual?manualByte:rom[old.pc];
    record("Fetch · IR ← "+bin(cpu.ir,8), "PC "+bin(old.pc)+" selects "+(manual?"the manual instruction":"ROM["+old.pc+"]")+". IR captures "+nameOf(cpu.ir)+" "+(decode(cpu.ir).halt?"":decode(cpu.ir).operand)+".");
  }else if(s.t1){
    cpu.b=d.operand;
    record(d.halt?"Decode · HALT latch set":"Decode · B ← "+bin(cpu.b),d.halt?"Opcode bit 3 is 1. HALTED becomes 1 and T2 is suppressed.":"IR splits into opcode "+bin(d.opcode)+" and operand "+bin(d.operand)+". T1 selects the operand at the B register MUX.");
  }else if(s.exec){
    const result=alu(old.acc,old.b,d.op);
    cpu.acc=result.y;cpu.carry=result.carry;cpu.pc=(old.pc+1)&15;
    record("Execute · "+names[d.op]+" = "+cpu.acc,"ACC "+bin(old.acc)+" → "+bin(cpu.acc)+"; CARRY ← "+cpu.carry+"; PC "+bin(old.pc)+" + 0001 → "+bin(cpu.pc)+".");
    last.calculation=result;
  }else record("Clock · prime T0","With T0, T1 and HALTED low, the NOR gate sets T0 on this edge.");
  cpu.t0=+( !(old.t0||old.t1||old.halted) );
  cpu.t1=old.t0;
  cpu.t2=+(old.t1&&!d.halt);
  cpu.halted=+(old.halted||(old.t1&&d.halt));
  changed=["pc","ir","b","acc","carry"].filter(k=>cpu[k]!==old[k]);
  if(cpu.halted)pause();
  $("clockLamp").classList.remove("pulse");void $("clockLamp").offsetWidth;$("clockLamp").classList.add("pulse");
  setTimeout(()=>$("clockLamp").classList.remove("pulse"),220);
  render();
}
function run(){if(timer||cpu.halted)return; step();if(!cpu.halted){timer=setInterval(step,+$("speed").value);render();}}
function pause(){if(timer){clearInterval(timer);timer=null;}}
function byteLabel(byte){return nameOf(byte)+(decode(byte).halt?"":" "+decode(byte).operand);}
function renderBuilder(){
  const op=+$("opcode").value,n=+$("operand").value,val=(op<<4)|(n&15);
  $("rawByte").value=bin(val,8);
  $("encodingBits").innerHTML=[...bin(val,8)].map((b,i)=>'<span class="bit '+(i>=4?'operand':'')+'">'+b+'</span>').join("");
  $("encodingInfo").textContent="Opcode "+bin(op)+" · operand "+bin(n&15)+" · "+[...bin(n&15)].map((bit,i)=>Number(bit)*(8>>i)).join(" + ")+" = "+(n&15)+" · byte "+val;
}
function inputByte(){
  const n=Number($("operand").value);
  if(!/^[01]{8}$/.test($("rawByte").value)){$("inputMessage").textContent="Enter exactly eight binary digits before applying the instruction.";return null;}
  if($("operand").value===""||!Number.isInteger(n)||n<0||n>15){$("inputMessage").textContent="Enter an integer operand from 0 to 15.";return null;}
  return (+$("opcode").value<<4)|n;
}
function loadEditor(address){
  $("address").value=address;const d=decode(rom[address]);
  $("opcode").value=d.opcode;$("operand").value=d.operand;renderBuilder();renderMemory();
}
function renderMemory(){
  $("rom").innerHTML=rom.map((byte,i)=>'<tr tabindex="0" data-address="'+i+'" class="'+(i===cpu.pc&&!manual?'current ':'')+(i===+$("address").value?'editing':'')+'"><td>'+bin(i)+'</td><td>'+bin(byte,8)+'</td><td>'+byteLabel(byte)+'</td></tr>').join("");
}
function updateState(){
  const s=signals();
  $("status").innerHTML='<i></i> '+(cpu.halted?"Halted":timer?"Running":cpu.tick?"Paused":"Ready");
  $("run").disabled=!!timer||!!cpu.halted;$("pause").disabled=!timer;$("step").disabled=!!cpu.halted;
  $("ticks").textContent=cpu.tick;
  for(const [id,on] of [["stageFetch",s.t0],["stageDecode",s.t1],["stageExecute",s.exec]])$(id).classList.toggle("active",!!on);
  $("registers").innerHTML=[["pc","Program counter",4],["ir","Instruction register",8],["b","B register",4],["acc","Accumulator",4],["carry","Carry flag",1]].map(([key,label,width])=>'<article class="register-card '+(changed.includes(key)?"changed":"")+'"><header>'+label+' <span>'+width+' bit</span></header><strong>'+bin(cpu[key],width)+'</strong><small>Decimal '+cpu[key]+(key==="acc"?" · display "+displayDigits(cpu[key]).text:"")+'</small></article>').join("");
  const leds=[["FETCH",s.t0,false],["DECODE",s.t1,false],["EXECUTE",s.exec,false],["HALT",s.halted,true],["CARRY",cpu.carry,true]];
  $("signals").innerHTML=leds.map(([label,val,red])=>'<div class="signal physical-led '+(val?"on ":"")+(red?"halt":"")+'"><span class="led-dot"></span>'+label+'<b>'+val+'</b></div>').join("");
  const d=decode(cpu.ir), r=alu(cpu.acc,cpu.b,d.op);
  const nets=[["OPC",bin(d.opcode)],["OPD",bin(d.operand)],["B",bin(cpu.b)],["ACC",bin(cpu.acc)],["ALU_Y",bin(r.y)],["ALU_C",r.carry],["CAR",cpu.carry],["SUB",s.sub],["ARITH",s.arith],["OP",bin(s.op,3)]];
  $("tunnelReadouts").innerHTML=nets.map(([label,value])=>'<div class="signal"><span>'+label+'</span><b>'+value+'</b></div>').join("");
  $("modeReadout").textContent="AUTO "+Number(!!timer)+" · RESET 0 · MANUAL "+Number(manual)+" · INSTR "+bin(manualByte,8);
  $("actionTitle").textContent=last.title;$("actionDetail").textContent=last.detail;
  $("log").innerHTML=history.length?history.map(e=>'<div><span>CLK '+e.tick+'</span> · '+e.title+'</div>').join(""):"Clock edges will appear here.";
  $("romMode").classList.toggle("selected",!manual);$("manualMode").classList.toggle("selected",manual);
}
const svgNS="http://www.w3.org/2000/svg";
function svgEl(tag,attrs={},content=""){const element=document.createElementNS(svgNS,tag);Object.entries(attrs).forEach(([k,v])=>element.setAttribute(k,v));if(content)element.textContent=content;return element;}
function schematic(target){
  const svg=$(target);svg.replaceChildren();
  const defs=svgEl("defs");const marker=svgEl("marker",{id:target+"arrow",viewBox:"0 0 10 10",refX:9,refY:5,markerWidth:5,markerHeight:5,orient:"auto-start-reverse"});marker.append(svgEl("path",{d:"M0 0 L10 5 L0 10z",fill:"context-stroke"}));defs.append(marker);svg.append(defs);
  function txt(x,y,value,cls="",anchor="middle"){svg.append(svgEl("text",{x,y,class:cls,"text-anchor":anchor},value));}
  function wire(points,on=false,control=false,arrow=true){svg.append(svgEl("polyline",{points:points.map(p=>p.join(",")).join(" "),class:"wire"+(on?" on":"")+(control?" control":""),...(arrow?{"marker-end":"url(#"+target+"arrow)"}:{})}));}
  function dot(x,y,on=false){svg.append(svgEl("circle",{cx:x,cy:y,r:3,class:"node"+(on?" on":"")}));}
  function box(x,y,w,h,label,value,sub,on=false){
    svg.append(svgEl("rect",{x,y,width:w,height:h,rx:7,class:"component"+(on?" on":"")}));
    txt(x+w/2,y+19,label);if(value!==null)txt(x+w/2,y+Math.min(40,h-(sub?22:10)),value,"value");if(sub)txt(x+w/2,y+h-7,sub,"sub");
  }
  function mux(x,y,w,h,label,val,on){svg.append(svgEl("path",{d:"M"+x+" "+y+" L"+(x+w)+" "+(y+10)+" L"+(x+w)+" "+(y+h-10)+" L"+x+" "+(y+h)+" Z",class:"component"+(on?" on":"")}));txt(x+w/2,y+h/2-3,label);txt(x+w/2,y+h/2+12,val,"sub");}
  return {svg,txt,wire,dot,box,mux};
}
function drawDatapath(){
  const {svg,txt,wire,dot,box,mux}=schematic("diagram"),s=signals(),d=decode(cpu.ir),r=alu(cpu.acc,cpu.b,d.op);
  const f=!!s.t0,t=!!s.t1,e=!!s.exec,digits=displayDigits(cpu.acc);
  svg.setAttribute("viewBox","0 0 1000 610");
  function group(x,y,w,h,title){
    svg.append(svgEl("rect",{x,y,width:w,height:h,rx:9,class:"schematic-section"}));
    txt(x+12,y+20,title,"section-title","start");
  }
  function tunnel(x,y,w,label,value,on=false){
    svg.append(svgEl("rect",{x,y,width:w,height:40,rx:5,class:"tunnel "+(on?"on":"")}));
    txt(x+w/2,y+14,label,"tunnel-name");
    txt(x+w/2,y+30,String(value),"tunnel-value");
  }
  function registerRow(y,label,inputName,input,selectName,load,stored,outName,width){
    const mid=y+28;
    // The hold input receives Q feedback, and input 1 receives the named data tunnel.
    wire([[128,mid],[145,mid],[145,y+40],[157,y+40]],!!load);
    wire([[257,mid],[274,mid]],!!load);
    wire([[394,mid],[411,mid],[423,mid]],!!load);
    dot(411,mid,!load);
    wire([[411,mid],[411,y-10],[142,y-10],[142,y+17],[157,y+17]],!load);
    tunnel(20,y+8,108,inputName,bin(input,width),!!load);
    mux(157,y-1,100,58,"MUX",selectName+" "+Number(load),!!load);
    box(274,y+1,120,55,label,bin(stored,width),width+"-bit DFF",!!load);
    tunnel(423,y+8,72,outName,bin(stored,width),!!load);
  }
  group(7,8,235,228,"A. INPUTS");
  group(250,8,742,228,"B. FETCH AND DECODE");
  group(7,246,660,356,"C. EXECUTE AND STORE");
  group(675,246,317,356,"D. OUTPUT");
  box(19,36,210,57,"CLK / CLOCK MUX",timer?"CLOCK":"CLK","AUTO "+Number(!!timer),!!timer);
  tunnel(20,103,98,"RST","0",false);
  tunnel(130,103,98,"MAN",Number(manual),manual);
  tunnel(20,155,208,"INSTR",bin(manualByte,8),manual&&f);
  txt(124,220,"Matching labels = same signal","sub");
  // Fetch subcircuit gives PC and IR. IR is split into the OPC/OPD tunnels.
  box(262,36,130,57,"PC",bin(cpu.pc),"Fetch Unit",e);
  box(262,101,130,57,"ROM / INSTR",bin(manual?manualByte:rom[cpu.pc],8),manual?"MAN 1":"MAN 0",f);
  box(409,36,133,57,"IR",bin(cpu.ir,8),"8-bit register",f);
  wire([[327,93],[327,101]],f&&!manual);
  wire([[392,129],[400,129],[400,65],[409,65]],f);
  wire([[542,65],[555,65]],t);
  box(555,36,105,57,"Splitter","4 + 4","",t);
  wire([[660,56],[668,56],[668,55],[680,55]],t);
  wire([[660,75],[668,75],[668,118],[680,118]],t);
  tunnel(680,35,110,"OPD",bin(d.operand),t);
  tunnel(680,98,110,"OPC",bin(d.opcode),t);
  wire([[790,118],[803,118],[803,73],[815,73]],t);
  box(815,36,164,72,"Control unit",bin(s.op,3),"OP · "+names[d.op],t||e||f);
  txt(897,124,"T0 · T1 · EXEC · HALT","sub");
  tunnel(816,137,77,"SUB",s.sub,!!s.sub);
  tunnel(902,137,77,"ARITH",s.arith,!!s.arith);
  tunnel(263,179,131,"CLK / RST",timer?"AUTO 1":"AUTO 0",!!timer);
  tunnel(410,179,132,"T0",s.t0,f);
  tunnel(554,179,132,"T1",s.t1,t);
  tunnel(700,179,132,"EXEC",s.exec,e);
  tunnel(847,179,132,"HALT",s.halted,!!s.halted);
  // Three register lanes match the updated Main circuit's B, accumulator and carry DFFs.
  registerRow(285,"B register","OPD",d.operand,"T1",t,cpu.b,"B",4);
  registerRow(381,"Accumulator","ALU_Y",r.y,"EXEC",e,cpu.acc,"ACC",4);
  registerRow(477,"Carry flag","ALU_C",r.carry,"EXEC",e,cpu.carry,"CAR",1);
  box(509,285,146,252,"ALU",bin(r.y),"",e);
  txt(582,348,"A = ACC "+bin(cpu.acc),"sub");txt(582,371,"B = "+bin(cpu.b),"sub");
  txt(582,399,"SUB "+s.sub+"   ARITH "+s.arith,"sub");
  txt(582,422,"OP "+bin(s.op,3)+" · "+names[d.op],"sub");
  tunnel(521,447,122,"ALU_Y",bin(r.y),e);
  tunnel(521,491,122,"ALU_C",r.carry,e);
  txt(337,582,"CLK and RST feed all three D flip-flops. Matching tunnels route ALU_Y, ALU_C, ACC, B and CAR.","sub");
  // The revised physical outputs are PC, IR, RESULT, two decimal displays and five LEDs.
  box(689,278,289,59,"RESULT (binary)",bin(cpu.acc),"ACC tunnel",e);
  wire([[834,337],[834,348],[808,348],[808,359]],e);
  box(753,359,110,60,"EEPROM",bin(digits.byte,8),"Decimal lookup",e);
  wire([[863,388],[878,388]],e);
  box(878,359,100,60,"Displays",digits.text,"DECIMAL",e);
  svg.append(svgEl("circle",{cx:718,cy:376,r:12,class:"circuit-led "+(cpu.carry?"on ":"")+"red"}));
  txt(718,399,"CARRY","sub");txt(718,413,String(cpu.carry),"tunnel-value");
  txt(833,451,"EXECUTION STATE LEDS","sub");
  const lights=[["FETCH",s.t0,false],["DECODE",s.t1,false],["EXECUTE",s.exec,false],["HALT",s.halted,true]];
  lights.forEach(([name,on,red],i)=>{
    const x=718+i*76,y=480;
    svg.append(svgEl("circle",{cx:x,cy:y,r:12,class:"circuit-led "+(on?"on ":"")+(red?"red":"")}));
    txt(x,y+25,name,"sub");txt(x,y+40,String(on),"tunnel-value");
  });
  txt(833,565,"T0 · T1 · EXEC · HALT","sub");

}
function drawALU(){
  const d=decode(cpu.ir), r=last.calculation||alu(cpu.acc,cpu.b,d.op);
  $("aluOp").textContent=names[r.op]+(last.calculation?" · captured":" · live");
  $("aluSummary").innerHTML=[["A · ACC",r.a],["B · register",r.b],["Y · ALU",r.y]].map(([n,v])=>'<div><small>'+n+'</small><strong>'+bin(v)+'</strong><small>Decimal '+v+'</small></div>').join("");
  let detail="";
  if(r.arith){
    const effective=r.b^(r.sub?15:0);
    detail='<div class="calc">'+(r.sub?'SUB = 1 → B XOR 1111 = '+bin(effective)+'\n2’s complement: '+bin(effective)+' + 0001\n':'SUB = 0 → B unchanged\n')+'  '+bin(r.a)+'  (A)\n+ '+bin(effective)+'  (B XOR SUB)\n+    '+r.sub+'  (initial carry)\n──────\n'+r.rawCarry+' '+bin(r.y)+'  <em>Y = '+r.y+'</em></div><h3>Ripple-carry calculation · LSB to MSB</h3><table class="fa-table"><thead><tr><th>Bit</th><th>A</th><th>B XOR SUB</th><th>Cin</th><th>Sum</th><th>Cout</th></tr></thead><tbody>'+r.rows.map(v=>'<tr><td>FA'+v.i+'</td><td>'+v.x+'</td><td>'+v.y+'</td><td>'+v.cin+'</td><td>'+v.s+'</td><td>'+v.carry+'</td></tr>').join("")+'</tbody></table>';
  } else if(r.op===6||r.op===7){
    detail='<div class="calc">A = '+bin(r.a)+'\n'+(r.op===6?'Shift left: discard '+(r.a>>3)+' (MSB), append 0':'Shift right: discard '+(r.a&1)+' (LSB), prepend 0')+'\n<em>Y = '+bin(r.y)+'</em>\nARITH = 0 → CARRY = 0</div>';
  }else if(r.op===0){detail='<div class="calc">MUX input 000 = B\n<em>Y = '+bin(r.b)+'</em>\nARITH = 0 → CARRY = 0</div>';}
  else{detail='<div class="calc">  '+bin(r.a)+'  (A)\n'+names[r.op]+' '+bin(r.b)+'  (B)\n──────\n  <em>'+bin(r.y)+'</em>\nARITH = 0 → CARRY = 0</div><table class="fa-table"><thead><tr><th>Bit</th><th>A</th><th>B</th><th>'+names[r.op]+'</th></tr></thead><tbody>'+r.rows.map(v=>'<tr><td>'+v.i+'</td><td>'+v.x+'</td><td>'+v.original+'</td><td>'+((r.y>>v.i)&1)+'</td></tr>').join("")+'</tbody></table>';}
  $("aluDetail").innerHTML=detail;
  $("muxInputs").innerHTML=r.choices.map((v,i)=>'<div class="'+(i===r.op?"active":"")+'">'+bin(i,3)+' · '+names[i]+'<b>'+bin(v)+'</b></div>').join("");
  $("muxExplanation").textContent="OP = "+bin(r.op,3)+" selects "+names[r.op]+". SUB = "+r.sub+" · ARITH = "+r.arith+" · carry output = "+r.rawCarry+" AND "+r.arith+" = "+r.carry+".";
  drawAluPaths(r);
  drawGates(r);
}
function drawAluPaths(r){
  const {svg,txt,wire,dot,box,mux}=schematic("aluDiagram");
  const unitNames=["B direct","4 × full adders","4 × full adders","AND gates","OR gates","XOR gates","Shift A left","Shift A right"];
  const units=[{y:31,indices:[0]},{y:72,indices:[1,2]},{y:121,indices:[3]},{y:162,indices:[4]},{y:203,indices:[5]},{y:244,indices:[6]},{y:285,indices:[7]}];
  wire([[85,68],[120,68],[120,306]],true,false,false);
  wire([[85,168],[150,168],[150,52]],true,false,false);
  wire([[150,168],[150,224]],true,false,false);
  box(10,36,75,58,"A",bin(r.a),"4-bit",true);
  box(10,136,75,58,"B",bin(r.b),"4-bit",true);
  for(const unit of units){
    const index=unit.indices[0],mid=unit.y+20,active=unit.indices.includes(r.op);
    if(index!==0){const aPort=index<=5?mid-6:mid;wire([[120,aPort],[180,aPort]],active);dot(120,aPort,active);}
    if(index<=5){const bPort=index===0?mid:mid+6;wire([[150,bPort],[180,bPort]],active);dot(150,bPort,active);}
    box(180,unit.y,160,40,unitNames[index],null,"",active);
    txt(260,unit.y+33,bin(r.choices[index]),"value");
    unit.indices.forEach((i,j)=>{
      const target=41+i*35,output=mid+(unit.indices.length>1?(j?8:-8):0);
      wire([[340,output],[390+i*8,output],[390+i*8,target],[485,target]],i===r.op);
      txt(476,target-4,bin(i,3),"sub","end");
    });
  }
  mux(485,15,100,314,"8:1 MUX","OP = "+bin(r.op,3),true);
  wire([[585,172],[607,172]],true);
  box(607,143,73,58,"Y",bin(r.y),"4-bit",true);
  txt(102,20,"A / B buses","sub");txt(347,65,"SUB "+r.sub,"sub","start");
}
function drawGates(r){
  const v=r.rows[+$("inspectBit").value],{svg,txt,wire,dot,box}=schematic("gateDiagram");
  function gate(x,y,type,value){
    let shape=type==="AND"?"M "+x+" "+y+" h 28 a 30 30 0 0 1 0 60 h -28 z":"M "+x+" "+y+" Q "+(x+30)+" "+y+" "+(x+64)+" "+(y+30)+" Q "+(x+30)+" "+(y+60)+" "+x+" "+(y+60)+" Q "+(x+21)+" "+(y+30)+" "+x+" "+y+" Z";
    svg.append(svgEl("path",{d:shape,class:"component"+(value?" on":"")}));
    if(type==="XOR")svg.append(svgEl("path",{d:"M "+(x-8)+" "+y+" Q "+(x+13)+" "+(y+30)+" "+(x-8)+" "+(y+60),class:"wire"}));
    txt(x+31,y+25,type);txt(x+31,y+43,String(value),"value");
  }
  txt(250,19,"HALF ADDER 1","sub");txt(530,19,"HALF ADDER 2","sub");
  wire([[95,77],[150,77],[150,46],[200,46]],!!v.x); wire([[150,77],[150,162],[200,162]],!!v.x);dot(150,77,!!v.x);
  wire([[95,120],[170,120],[170,74],[200,74]],!!v.y);wire([[170,120],[170,190],[200,190]],!!v.y);dot(170,120,!!v.y);
  wire([[264,60],[305,60],[305,46],[470,46]],!!v.p);wire([[305,60],[305,162],[470,162]],!!v.p);dot(305,60,!!v.p);
  wire([[394,115],[430,115],[430,74],[470,74]],!!v.cin);wire([[430,115],[430,190],[470,190]],!!v.cin);dot(430,115,!!v.cin);
  wire([[258,176],[300,176],[300,236],[655,236],[655,170],[700,170]],!!v.g);
  wire([[528,176],[615,176],[615,142],[700,142]],!!v.h);
  wire([[534,60],[823,60]],!!v.s);wire([[764,156],[823,156]],!!v.carry);
  box(20,48,75,55,"A"+v.i,String(v.x),"",!!v.x);box(20,104,75,55,"B′"+v.i,String(v.y),"",!!v.y);box(319,87,75,55,"Cin",String(v.cin),"",!!v.cin);
  gate(200,30,"XOR",v.p);gate(200,146,"AND",v.g);gate(470,30,"XOR",v.s);gate(470,146,"AND",v.h);gate(700,126,"OR",v.carry);
  box(823,33,100,55,"SUM",String(v.s),"",!!v.s);box(823,129,100,55,"Cout",String(v.carry),"",!!v.carry);
  $("gateValues").innerHTML=["A XOR B′ = "+v.p,"A AND B′ = "+v.g,"(A XOR B′) XOR Cin = "+v.s,"(A XOR B′) AND Cin = "+v.h,"Cout = "+v.g+" OR "+v.h+" = "+v.carry].map(x=>'<span>'+x+'</span>').join("");
}
function drawControl(){
  const s=signals(),d=decode(cpu.ir);
  const next=[+( !(cpu.t0||cpu.t1||cpu.halted) ),cpu.t0,+(cpu.t1&&!d.halt),+(cpu.halted||(cpu.t1&&d.halt))];
  $("timing").innerHTML='<div class="timing-row">'+[["T0",cpu.t0],["T1",cpu.t1],["T2",cpu.t2],["HALTED",cpu.halted]].map(([n,v],i)=>'<div class="timing-card '+(v?"active":"")+'">'+n+'<b>Q = '+v+'</b>D = '+next[i]+'</div>').join("")+'</div><div class="timing-eq">T0.D = NOR(T0, T1, HALTED)<br>T1.D = T0<br>T2.D = T1 AND NOT opcode[3]<br>HALTED.D = HALTED OR (T1 AND opcode[3])<br>EXEC = T2 AND NOT opcode[3]</div>';
  $("decoder").innerHTML=names.slice(0,8).map((n,i)=>'<div class="'+(d.op===i?"active":"")+'">'+bin(i,3)+' · '+n+'<b>'+ +(d.op===i)+'</b></div>').join("");
  $("controlExplanation").textContent="IR opcode "+bin(d.opcode)+": lower three bits drive OP and the decoder. Bit 3 controls HALT. SUB = D2; ARITH = D1 OR D2. "+(d.halt?"HALT is detected during decode.":"The active timing signal selects each register's load MUX.");
}
function renderTransfers(){
  const s=signals(),d=decode(cpu.ir),r=alu(cpu.acc,cpu.b,d.op),source=manual?manualByte:rom[cpu.pc];
  const list=[
    ["PC",cpu.pc,s.exec?(cpu.pc+1)&15:cpu.pc,4,s.exec],
    ["IR",cpu.ir,s.t0?source:cpu.ir,8,s.t0],
    ["B",cpu.b,s.t1?d.operand:cpu.b,4,s.t1],
    ["ACC",cpu.acc,s.exec?r.y:cpu.acc,4,s.exec],
    ["CARRY",cpu.carry,s.exec?r.carry:cpu.carry,1,s.exec]
  ];
  $("transfers").innerHTML='<h3>Register D inputs · next rising edge</h3><div class="transfer-grid">'+list.map(([name,q,d,width,load])=>'<div class="transfer '+(load?"loading":"")+'"><strong>'+name+' <small>'+width+'-bit DFF</small></strong><span>Q '+bin(q,width)+'</span><span class="transfer-arrow">→</span><span>D '+bin(d,width)+'</span><small>MUX '+Number(load)+' · '+(load?"Load":"Hold")+'</small></div>').join("")+'</div><p class="small muted">PC adder: '+bin(cpu.pc)+' + 0001 = '+bin((cpu.pc+1)&15)+' (4-bit sum). EEPROM decimal display: '+bin(cpu.acc)+' → '+displayDigits(cpu.acc).text+' (two BCD nibbles '+bin(displayDigits(cpu.acc).tens)+' '+bin(displayDigits(cpu.acc).ones)+').</p>';
}
function render(){updateState();renderMemory();drawDatapath();drawALU();drawControl();renderTransfers();}
$("opcode").innerHTML=Array.from({length:16},(_,i)=>'<option value="'+i+'">'+(i<9?names[i]:"HALT ("+bin(i)+")")+' · '+bin(i)+'</option>').join("");
$("address").innerHTML=demo.map((_,i)=>'<option value="'+i+'">'+bin(i)+' ('+i+')</option>').join("");
$("run").onclick=run;$("pause").onclick=()=>{pause();render();};$("step").onclick=()=>{pause();step();};$("reset").onclick=reset;
$("speed").oninput=()=>{$("speedValue").textContent=$("speed").value+" ms";if(timer){pause();timer=setInterval(step,+$("speed").value);}};
$("opcode").onchange=renderBuilder;$("operand").oninput=renderBuilder;
$("rawByte").oninput=()=>{const raw=$("rawByte").value;if(/^[01]{8}$/.test(raw)){const byte=parseInt(raw,2);$("opcode").value=byte>>4;$("operand").value=byte&15;renderBuilder();$("inputMessage").textContent="Binary instruction decoded. Write it to ROM or set the manual byte.";}else $("inputMessage").textContent="Enter exactly eight binary digits (0 or 1).";};
$("address").onchange=()=>loadEditor(+$("address").value);
$("rom").onclick=e=>{const row=e.target.closest("[data-address]");if(row)loadEditor(+row.dataset.address);};
$("rom").onkeydown=e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();loadEditor(+e.target.dataset.address);}};
$("write").onclick=()=>{const byte=inputByte();if(byte===null)return;rom[+$("address").value]=byte;$("inputMessage").textContent="Wrote "+bin(byte,8)+" to ROM address "+$("address").value+".";render();};
$("applyManual").onclick=()=>{const byte=inputByte();if(byte===null)return;manualByte=byte;manual=true;$("inputMessage").textContent="Manual instruction set to "+byteLabel(byte)+". It is sampled at each fetch.";render();};
$("romMode").onclick=()=>{manual=false;$("inputMessage").textContent="Fetch reads the ROM at PC.";render();};
$("manualMode").onclick=()=>{manual=true;$("inputMessage").textContent="Fetch reads manual byte "+bin(manualByte,8)+". Use Set manual byte to change it.";render();};
$("loadDemo").onclick=()=>{rom=[...demo];manual=false;loadEditor(0);$("inputMessage").textContent="Original CircuitVerse ROM restored.";render();};
$("inspectBit").onchange=drawALU;
reset();renderBuilder();

// View the source circuit as drawn from its original pin locations and tunnel names.
function showArchive(name){
  if(!CIRCUIT_DATA.subcircuits.includes(name))return;
  $("archiveDiagram").src=name+".svg";
  $("archiveDiagram").alt=name+" in "+CIRCUIT_DATA.file;
  $("archiveFull").href=name+".svg";
  $("archiveTitle").textContent=name;
  for(const button of $("archiveTabs").querySelectorAll("button"))button.classList.toggle("selected",button.dataset.circuit===name);
}
$("archiveTabs").innerHTML=CIRCUIT_DATA.subcircuits.map(name=>'<button type="button" data-circuit="'+name+'">'+name+'</button>').join("");
$("archiveTabs").onclick=e=>{const button=e.target.closest("[data-circuit]");if(button)showArchive(button.dataset.circuit);};
showArchive("Main");
