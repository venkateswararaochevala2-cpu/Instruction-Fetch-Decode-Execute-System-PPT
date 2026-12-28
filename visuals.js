/* Live diagrams are rendered from current CPU state. Solid animated wires mark selected data paths; purple wires carry control. */
let diagramSerial=0;
const diagram=(w,h,content,label)=>('<svg class="live-diagram" viewBox="0 0 '+w+' '+h+'" role="img" aria-label="'+esc(label)+'"><defs><marker id="arrow-gray" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0L10 5L0 10Z" fill="#608196"/></marker><marker id="arrow-active" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0L10 5L0 10Z" fill="#50e4bc"/></marker><marker id="arrow-control" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0L10 5L0 10Z" fill="#bba2ff"/></marker></defs>'+content+'</svg>').replaceAll('arrow-', 'arrow-'+(++diagramSerial)+'-');
const line=(d,on=false,ctrl=false,arrow=true)=>'<path class="net '+(on?'net-on ':'')+(ctrl?'net-control':'')+'" d="'+d+'" '+(arrow?'marker-end="url(#arrow-'+(ctrl?'control':on?'active':'gray')+')"':'')+'/>';
const label=(x,y,text,cls='')=>'<text x="'+x+'" y="'+y+'" class="'+cls+'">'+esc(text)+'</text>';
const block=(x,y,w,h,name,value='',active=false,type='')=>'<rect class="diagram-box '+type+' '+(active?'box-on':'')+'" x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+(type==='terminal'?h/2:8)+'"/>'+label(x+w/2,y+(value===''?h/2+4:20),name,'diagram-label')+(value!==''?label(x+w/2,y+h-10,value,'diagram-value'):'');
const diamond=(x,y,w,h,txt,val,on=false)=>'<path class="diagram-box decision '+(on?'box-on':'')+'" d="M'+x+' '+(y-h/2)+'L'+(x+w/2)+' '+y+' L'+x+' '+(y+h/2)+' L'+(x-w/2)+' '+y+'Z"/>'+label(x,y-4,txt,'diagram-label')+label(x,y+13,val,'diagram-value');
const muxBlock=(x,y,w,h,name,val,on)=>'<path class="diagram-box '+(on?'box-on':'')+'" d="M'+x+' '+y+'L'+(x+w)+' '+(y+10)+'V'+(y+h-10)+'L'+x+' '+(y+h)+'Z"/>'+label(x+w/2,y+h/2-5,name,'diagram-label')+label(x+w/2,y+h/2+13,val,'diagram-value');
function cycleFlow(){
 const s=cpu.signals(),d=decode(cpu.ir),initial=cpu.tick===0;
 return diagram(900,234,
 line('M122 30H145',initial)+line('M283 30H306',initial)+line('M430 30H463',!!s.t0)+line('M589 30H618',!!s.t1)+line('M744 30H804V77',!!s.t1)+
 line('M735 109H610V155',!!s.exec)+line('M804 141V165',!!cpu.halted)+line('M610 207H468V54',!!s.t0&&cpu.tick>1)+
 block(6,8,116,44,'Start','',initial,'terminal')+block(145,8,138,44,'RESET','Registers = 0',initial)+block(306,8,124,44,'Prime T0','Clock 1',initial)+
 block(463,8,126,46,'T0 · Fetch',bin(cpu.ir,8),!!s.t0)+block(618,8,126,44,'T1 · Decode',bin(d.opcode)+' / '+bin(d.operand),!!s.t1)+
 diamond(804,109,138,64,'HALT class?','IR[7] = '+Number(d.halt),!!s.t1||!!cpu.halted)+
 block(506,155,208,52,'T2 · Execute','ACC ← Y · PC + 1',!!s.exec)+block(738,165,132,42,'Stop','HALTED = '+cpu.halted,!!cpu.halted,'terminal')+
 label(664,104,'No · 0','annotation')+label(840,153,'Yes · 1','annotation')+label(530,222,'Repeat until HALT','annotation'),
 'Live flowchart showing the instruction cycle and HALT decision');
}
function systemFlow(){
 const s=cpu.signals(),d=decode(cpu.ir),r=alu(cpu.acc,cpu.b,d.op);
 const section=(x,y,w,h,title)=>'<rect class="system-section" x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="8"/>'+label(x+w/2,y+18,title,'diagram-label');
 const stage=s.t0?'FETCH':s.t1?'DECODE':s.exec?'EXECUTE':s.halted?'HALT':'READY';
 return diagram(900,304,
 section(6,6,220,139,'A · INPUTS')+section(236,6,658,139,'B · FETCH AND DECODE')+
 section(6,155,610,143,'C · EXECUTE AND STORE')+section(626,155,268,143,'D · OUTPUT')+
 block(16,33,200,44,'CLK · AUTO '+Number(auto||!!timer),'MAN '+Number(cpu.manual)+' · RST '+Number(resetHeld),!!s.t0)+
 block(16,85,200,44,'INSTR',bin(cpu.manualByte,8),cpu.manual&&!!s.t0)+
 block(247,33,128,44,'PC',bin(cpu.pc),!!s.exec)+block(247,85,128,44,'IR',bin(cpu.ir,8),!!s.t0)+
 line('M375 107H392V79H409',!!s.t1)+block(409,57,144,44,'Splitter','8 → 4 + 4',!!s.t1)+
 line('M553 70H568V55H581',!!s.t1)+line('M553 90H568V107H581',!!s.t1)+
 block(581,33,128,44,'OPD',bin(d.operand),!!s.t1)+block(581,85,128,44,'OPC',bin(d.opcode),!!s.t1)+
 line('M709 107H719V55H726',!!s.t1)+block(726,33,158,44,'Control unit',stage,!!(s.t0||s.t1||s.exec),'control-box')+
 label(805,100,'T0 · T1 · EXEC · HALT','annotation')+label(805,120,'SUB · ARITH · OP '+bin(s.op,3),'annotation')+
 block(17,183,169,44,'OPD → B register',bin(cpu.b),!!s.t1)+block(17,239,169,44,'ALU_C → CAR',String(cpu.carry),!!s.exec)+
 block(214,183,190,100,'ALU · '+names[d.op],'ALU_Y '+bin(r.y),!!s.exec)+
 label(309,219,'A = ACC · B = B','annotation')+label(309,235,'ALU_C '+r.carry+' · OP '+bin(s.op,3),'annotation')+
 block(431,183,174,44,'ALU_Y → ACC',bin(cpu.acc),!!s.exec)+block(431,239,174,44,'ACC feedback',bin(cpu.acc),!!s.exec)+
 line('M186 205H214',!!s.exec)+line('M404 204H431',!!s.exec)+
 block(637,183,246,44,'ACC → RESULT (binary)',bin(cpu.acc),!!s.exec)+
 block(637,238,120,45,'EEPROM',displayDigits(cpu.acc).text,true)+
 block(767,238,116,45,'LEDs',stage,!!(s.t0||s.t1||s.exec||s.halted))+
 label(760,292,'Carry flag '+cpu.carry,'annotation'),
 'Four sections A inputs, B fetch and decode, C execute and store, and D output');
}
function fetchDiagram(){
 const s=cpu.signals(),pcNext=(cpu.pc+1)&15;
 return diagram(900,245,
 line('M140 54H183',!!s.t0&&!cpu.manual)+line('M140 54H158V152H183',!!s.exec)+line('M313 54H339V52H360',!!s.t0&&!cpu.manual)+line('M313 111H339V77H360',!!s.t0&&cpu.manual)+line('M480 64H515V54H540',!!s.t0)+line('M660 65H715',!!s.t0)+
 line('M785 90V117H515V76H540',!s.t0)+line('M313 152H340V176H360',!!s.exec)+line('M140 54H151V202H360',!s.exec)+line('M480 189H500V231H74V78',!!s.exec)+
 line('M420 17V31',!!cpu.manual,true)+line('M600 17V32',!!s.t0,true)+line('M420 141V156',!!s.exec,true)+
 block(8,30,132,48,'PC register',bin(cpu.pc),!!s.exec)+block(183,30,130,48,'ROM · ROM_DATA',bin(cpu.rom[cpu.pc],8),!!s.t0&&!cpu.manual)+block(183,87,130,48,'INSTR',bin(cpu.manualByte,8),!!s.t0&&cpu.manual)+block(183,139,130,42,'Adder + 1',bin(pcNext),!!s.exec)+
 muxBlock(360,31,120,66,'Source MUX','MAN '+Number(cpu.manual),!!s.t0)+muxBlock(540,32,120,66,'IR MUX','T0 '+s.t0,!!s.t0)+block(715,40,140,50,'IR register',bin(cpu.ir,8),!!s.t0)+
 muxBlock(360,156,120,66,'PC MUX','EXEC '+s.exec,!!s.exec)+label(420,13,'MAN tunnel','annotation')+label(600,13,'T0','annotation')+label(420,135,'EXEC','annotation')+label(659,111,'IR tunnel · hold','annotation')+label(248,195,'PC tunnel','annotation')+label(582,226,'NEXT tunnel → PC','annotation'),
 'Fetch unit: PC, ROM, source selector, instruction register, increment and hold paths');
}
function decodeDiagram(){
 const s=cpu.signals(),d=decode(cpu.ir);
 return diagram(680,220,
 line('M148 105H205',true)+line('M313 91H355V49H407',!!s.t1)+line('M313 119H355V166H407',!!s.t1)+line('M531 49H570',!!s.t1)+line('M531 166H570',!!s.t1)+
 block(10,80,138,50,'IR register',bin(cpu.ir,8),!!s.t1)+block(205,77,108,56,'Splitter','8 → 4 + 4',!!s.t1)+
 block(407,24,124,50,'OPD · operand',bin(d.operand),!!s.t1)+block(570,24,103,50,'B register',bin(cpu.b),!!s.t1)+
 block(407,141,124,50,'OPC · opcode',bin(d.opcode),!!s.t1)+block(570,141,103,50,'Control',d.halt?'HALT':names[d.op],!!s.t1)+
 label(355,36,'IR[3:0]','annotation')+label(355,187,'IR[7:4]','annotation')+label(621,16,'T1 load','annotation'),
 'Eight-bit instruction splitter outputs OPD to the operand register and OPC to control');
}
function executeDiagram(){
 const s=cpu.signals(),d=decode(cpu.ir),r=alu(cpu.acc,cpu.b,d.op);
 return diagram(900,243,
 line('M142 47H178V68H218',!!s.exec)+line('M142 137H178V92H218',!!s.exec)+line('M358 74H393V52H420',!!s.exec)+line('M540 67H610',!!s.exec)+line('M685 91V231H76V161',!!s.exec)+line('M685 91V122H393V81H420',!s.exec)+
 line('M358 92H374V160H420',!!s.exec)+line('M540 177H610',!!s.exec)+line('M685 201V216H393V192H420',!s.exec)+line('M288 18V44',!!s.exec,true)+line('M480 18V35',!!s.exec,true)+line('M480 139V145',!!s.exec,true)+
 block(10,24,132,46,'B register',bin(cpu.b),!!s.exec)+block(10,113,132,48,'ACC · input A',bin(cpu.acc),!!s.exec)+block(218,44,140,58,'ALU · '+names[d.op],bin(r.y),!!s.exec)+
 muxBlock(420,35,120,64,'ACC MUX','EXEC '+s.exec,!!s.exec)+block(610,43,150,48,'ACC register',bin(cpu.acc),!!s.exec)+
 muxBlock(420,145,120,64,'Carry MUX','EXEC '+s.exec,!!s.exec)+block(610,153,150,48,'Carry register',cpu.carry,!!s.exec)+
 label(288,11,'OP '+bin(d.op,3)+' · SUB '+r.sub,'annotation')+label(480,12,'EXEC','annotation')+label(480,137,'EXEC','annotation')+label(381,154,'ALU_C '+r.carry,'annotation')+label(584,117,'Hold old ACC','annotation')+label(578,211,'CAR feedback','annotation')+label(262,226,'ACC tunnel → input A','annotation'),
 'Execution: B and accumulator feed ALU; result and carry MUXs select hold or load on EXEC');
}
function aluMuxDiagram(r){
 const rows=names.slice(0,8),ys=rows.map((_,i)=>9+i*26);
 let wires='',boxes='';
 for(let i=0;i<8;i++){const y=ys[i];wires+=line('M278 '+(y+11)+'H345',i===r.op);boxes+=block(10,y,268,22,bin(i,3)+' · '+rows[i]+'   '+bin(r.choices[i]),'',i===r.op);}
 wires+=line('M478 111H565',true)+line('M380 232V198',true,true);
 return diagram(850,238,wires+boxes+'<path class="diagram-box box-on" d="M345 9L478 72V150L345 215Z"/>'+label(410,105,'8 → 1','diagram-label')+label(410,124,'Result MUX','diagram-label')+block(565,80,270,64,'Y · '+names[r.op],bin(r.y)+'  =  '+r.y,true)+label(461,230,'OP '+bin(r.op,3),'annotation'),'Eight ALU operation inputs, result multiplexer, selected output');
}
function dffDiagram(){
 const d=decode(cpu.ir);
 return diagram(900,158,
 [['T0',cpu.t0,+(!(cpu.t0||cpu.t1||cpu.halted))],['T1',cpu.t1,cpu.t0],['T2',cpu.t2,+(cpu.t1&&!d.halt)],['HALTED',cpu.halted,+(cpu.halted||(cpu.t1&&d.halt))]].map(([n,q,next],i)=>{
  const x=8+i*222;
  return line('M'+(x+8)+' 55H'+(x+31),!!next)+line('M'+(x+184)+' 55H'+(x+205),!!q)+
   line('M'+(x+107)+' 112V86',true,true)+block(x+31,24,153,62,n+' · DFF','Q = '+q,!!q)+
   label(x+13,42,'D '+next,'annotation')+label(x+202,42,'Q '+q,'annotation')+label(x+107,129,'CLK ↑','annotation');
 }).join('')+label(450,150,'Every rising edge copies each D input into Q.','annotation'), 'Four timing flip-flops and their actual next-state D and Q values');
}
function rippleDiagram(r){
 const trend=r.rows;
 return diagram(700,154,trend.map((v,i)=>{let x=40+i*164;return line('M'+(x+50)+' 30V49',!!v.x)+line('M'+(x+88)+' 30V49',!!v.y)+line('M'+(x+66)+' 102V130',!!v.s)+block(x,49,132,53,'FA '+i,'Cout '+v.carry,bit===i)+label(x+50,23,'A '+v.x,'annotation')+label(x+88,23,'B′ '+v.y,'annotation')+label(x+66,146,'Sum '+v.s,'annotation')+(i<3?line('M'+(x+132)+' 76H'+(x+164),!!v.carry):'');}).join('')+line('M7 76H40',!!trend[0].cin)+label(20,64,'Cin '+trend[0].cin,'annotation'),'Four full adders ripple carry from bit zero to bit three');
}
