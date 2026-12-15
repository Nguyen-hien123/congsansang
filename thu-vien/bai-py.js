/* Cổng sẵn sàng · Bài 26–32: trình chạy Python mô phỏng (pyi.js) + giao diện chung (core.js). Dùng chung cho các trang baiNN.html, máy chỉ tải một lần. Sinh bởi _congcu/build.py */
/* ---------- Máy chạy Python thu nhỏ (dùng cho mô phỏng từng bước) ----------
   Đọc một đoạn mã Python (tập con: biến, số, xâu, danh sách, if/elif/else, while, for, def/return, global,
   các hàm và lệnh thường dùng trong SGK Tin học 10) rồi chạy, ghi lại từng bước để mô phỏng. */
const PY=(()=>{
class F{constructor(v){this.v=v}}            // số thực (float)
class Tup{constructor(a){this.a=a}}          // bộ (tuple)
class Fn{constructor(d){this.d=d}}           // hàm tự định nghĩa
class Bi{constructor(n){this.n=n}}           // hàm có sẵn
class Cls{constructor(n){this.n=n}}          // kết quả type()
class PyErr{constructor(t,m,line){this.t=t;this.m=m;this.line=line}}
class Limit{}
const fF=v=>{if(Object.is(v,-0))return '-0.0';if(!isFinite(v))return v>0?'inf':v<0?'-inf':'nan';const a=Math.abs(v);if(a!==0&&(a<1e-4||a>=1e16))return v.toExponential().replace(/e([+-])(\d)$/,'e$10$2');return Number.isInteger(v)?v.toFixed(1):String(v)};
const qs=s=>{const q=s.includes("'")&&!s.includes('"')?'"':"'";return q+s.replace(/\\/g,'\\\\').replace(/\n/g,'\\n').replace(/\t/g,'\\t').split(q).join('\\'+q)+q};
function repr(x){
  if(x===null||x===undefined)return 'None';if(x===true)return 'True';if(x===false)return 'False';
  if(typeof x==='number')return String(x);if(x instanceof F)return fF(x.v);if(typeof x==='string')return qs(x);
  if(Array.isArray(x))return '['+x.map(repr).join(', ')+']';
  if(x&&x.range)return x.txt;if(x instanceof Tup)return '('+x.a.map(repr).join(', ')+(x.a.length===1?',':'')+')';
  if(x instanceof Fn)return `<function ${x.d.name}>`;if(x instanceof Bi)return `<built-in function ${x.n}>`;if(x instanceof Cls)return `<class '${x.n}'>`;
  return String(x)}
const str=x=>typeof x==='string'?x:repr(x);
const tn=x=>x===null||x===undefined?'NoneType':typeof x==='boolean'?'bool':typeof x==='number'?'int':x instanceof F?'float':typeof x==='string'?'str':Array.isArray(x)?'list':x instanceof Tup?'tuple':x instanceof Fn?'function':x instanceof Bi?'builtin_function_or_method':x instanceof Cls?'type':'object';
const isNum=x=>typeof x==='number'||typeof x==='boolean'||x instanceof F;
const nv=x=>x instanceof F?x.v:+x;
const isInt=x=>typeof x==='number'||typeof x==='boolean';
const mk=(v,fl)=>fl?new F(v):v;
function truthy(x){if(x===null||x===undefined)return false;if(typeof x==='boolean')return x;if(typeof x==='number')return x!==0;if(x instanceof F)return x.v!==0;if(typeof x==='string')return x.length>0;if(Array.isArray(x))return x.length>0;if(x instanceof Tup)return x.a.length>0;return true}
function eq(a,b){if(isNum(a)&&isNum(b))return nv(a)===nv(b);if(typeof a==='string'&&typeof b==='string')return a===b;
  if(Array.isArray(a)&&Array.isArray(b))return a.length===b.length&&a.every((x,i)=>eq(x,b[i]));
  if(a instanceof Tup&&b instanceof Tup)return eq(a.a,b.a);if(a instanceof Cls&&b instanceof Cls)return a.n===b.n;return a===b||(a==null&&b==null)}
function deep(x){return Array.isArray(x)?x.map(deep):x instanceof Tup?new Tup(x.a.map(deep)):x}

/* ---------- Tách từ ---------- */
const KW=new Set(['def','return','if','elif','else','while','for','in','not','and','or','True','False','None','global','pass','break','continue','del','is']);
function tokenize(src){
  const lines=src.split('\n'),toks=[],ind=[0];let depth=0,open=[];
  const err=(m,l,c,t='SyntaxError')=>{const e=new PyErr(t,m,l);e.col=c;throw e};
  const aft=pv=>{const f=toks.find(t=>t.l===pv.l&&t.t!=='DED'&&t.t!=='IND');const k=f&&f.v;return `expected an indented block after ${k==='def'?'function definition':`'${k}' statement`} on line ${pv.l+1}`};
  for(let li=0;li<lines.length;li++){
    const L=lines[li];let i=0;
    if(depth===0){
      if(/^\s*(#.*)?$/.test(L))continue;
      let w=0;while(L[i]===' '||L[i]==='\t'){w+=L[i]==='\t'?4:1;i++}
      if(w>ind[ind.length-1]){
        const pv=toks.length?toks[toks.length-1]:null;
        ind.push(w);toks.push({t:'IND',l:li,c:i,bad:!pv||!pv.afterColon})}
      else{
        const pv=toks.length?toks[toks.length-1]:null;
        if(pv&&pv.afterColon)err(aft(pv),li,i,'IndentationError');
        while(w<ind[ind.length-1]){ind.pop();toks.push({t:'DED',l:li,c:i})}
        if(w!==ind[ind.length-1])err('unindent does not match any outer indentation level',li,i,'IndentationError')}
    }
    while(i<L.length){
      const c=L[i];
      if(c===' '||c==='\t'){i++;continue}
      if(c==='#')break;
      const st=i;
      if(c==='"'||c==="'"){
        let j=i+1,s='';while(j<L.length&&L[j]!==c){if(L[j]==='\\'&&j+1<L.length){const n=L[j+1];s+=n==='n'?'\n':n==='t'?'\t':n;j+=2}else s+=L[j++]}
        if(j>=L.length)err('unterminated string literal (detected at line '+(li+1)+')',li,i);
        toks.push({t:'STR',v:s.normalize('NFC'),l:li,c:st,e:j+1});i=j+1;continue}
      let m;
      if((m=/^(\d+\.\d*|\.\d+|\d+)([eE][+-]?\d+)?/.exec(L.slice(i)))){const s=m[0];toks.push({t:'NUM',v:/[.eE]/.test(s)?new F(parseFloat(s)):parseInt(s,10),l:li,c:st,e:i+s.length});i+=s.length;continue}
      if((m=/^[A-Za-z_\u00C0-\u1EF9][A-Za-z0-9_\u00C0-\u1EF9]*/.exec(L.slice(i)))){const s=m[0];toks.push({t:KW.has(s)?'KW':'NAME',v:s,l:li,c:st,e:i+s.length});i+=s.length;continue}
      if((m=/^(\*\*=|\/\/=|\*\*|\/\/|==|!=|<=|>=|\+=|-=|\*=|\/=|%=|[-+*\/%<>=()\[\],:.])/.exec(L.slice(i)))){const s=m[0];
        if('([' .includes(s)){depth++;open.push({s,l:li,c:i})}
        if(')]'.includes(s)){depth--;const o=open.pop();if(!o||(o.s==='('&&s!==')')||(o.s==='['&&s!==']'))err(o?`closing parenthesis '${s}' does not match opening parenthesis '${o.s}'`:`unmatched '${s}'`,li,i)}
        toks.push({t:'OP',v:s,l:li,c:st,e:i+s.length});i+=s.length;continue}
      err('invalid character',li,i)}
    if(depth===0){const last=toks[toks.length-1];if(last&&last.l===li&&last.t!=='NL'){toks.push({t:'NL',l:li,c:L.length});
      if(last.t==='OP'&&last.v===':'){toks[toks.length-1].afterColon=true}}}
  }
  if(depth>0){const o=open[open.length-1];err(`'${o.s}' was never closed`,o.l,o.c)}
  const pv=toks[toks.length-1];if(pv&&pv.afterColon)err(`expected an indented block after line ${pv.l+1}`,pv.l+1,0,'IndentationError');
  while(ind.length>1){ind.pop();toks.push({t:'DED',l:lines.length,c:0})}
  toks.push({t:'EOF',l:lines.length,c:0});
  return toks}

/* ---------- Phân tích cú pháp ---------- */
function parse(src){
  const lines=src.split('\n'),T=tokenize(src);let p=0;
  const pk=(k=0)=>T[p+k],nx=()=>T[p++];
  const is=(t,v)=>{const k=pk();return k.t===t&&(v===undefined||k.v===v)};
  const err=(m,k=pk(),t='SyntaxError')=>{const e=new PyErr(t,m,k.l);e.col=k.c;throw e};
  const want=(t,v,m)=>{if(!is(t,v))err(m||(v===':'?"expected ':'":'invalid syntax'));return nx()};
  const txt=(a,b)=>a.l===b.l?lines[a.l].slice(a.c,_nn(b.e,()=>(b.c))):lines[a.l].slice(a.c).trim()+' …';
  function block(){want('NL',undefined,"expected ':'");if(!is('IND'))err('expected an indented block',pk(),'IndentationError');nx();const b=[];while(!is('DED')&&!is('EOF'))b.push(stmt());if(is('DED'))nx();return b}
  function stmt(){
    const k=pk(),l=k.l;if(k.t==='IND')err('unexpected indent',k,'IndentationError');
    if(is('KW','def')){nx();const name=want('NAME').v;want('OP','(');const ps=[];
      while(!is('OP',')')){const n=want('NAME').v;let d;if(is('OP','=')){nx();d=expr()}ps.push({n,d});if(!is('OP',')'))want('OP',',')}
      nx();want('OP',':');return{k:'def',l,name,ps,body:block()}}
    if(is('KW','if')){nx();const test=expr();want('OP',':');const body=block();let orelse=null;
      if(is('KW','elif')){const s=stmt2if();orelse=[s]}else if(is('KW','else')){const el=nx().l;want('OP',':');orelse=block();orelse.el=el}
      return{k:'if',l,test,body,orelse}}
    if(is('KW','while')){nx();const test=expr();want('OP',':');return{k:'while',l,test,body:block()}}
    if(is('KW','for')){nx();const tg=target();want('KW','in');const it=expr();want('OP',':');return{k:'for',l,tg,it,body:block()}}
    const s=simple();if(!is('NL')&&!is('EOF'))err('invalid syntax');if(is('NL'))nx();return s}
  function stmt2if(){const k=nx(),l=k.l;const test=expr();want('OP',':');const body=block();let orelse=null;
    if(is('KW','elif'))orelse=[stmt2if()];else if(is('KW','else')){const el=nx().l;want('OP',':');orelse=block();orelse.el=el}
    return{k:'if',l,test,body,orelse,elif:1}}
  function target(){const a=[postfix()];while(is('OP',',')){nx();a.push(postfix())}return a.length>1?{k:'tuple',items:a}:a[0]}
  function simple(){
    const k=pk(),l=k.l;
    if(is('KW','return')){nx();return{k:'return',l,v:is('NL')?null:exprList()}}
    if(is('KW','global')){nx();const ns=[want('NAME').v];while(is('OP',',')){nx();ns.push(want('NAME').v)}return{k:'global',l,ns}}
    if(is('KW','pass')){nx();return{k:'pass',l}}
    if(is('KW','break')){nx();return{k:'break',l}}
    if(is('KW','continue')){nx();return{k:'continue',l}}
    if(is('KW','del')){nx();return{k:'del',l,tg:postfix()}}
    const e=exprList();
    if(is('OP','=')){nx();const v=exprList();if(is('OP','='))err('invalid syntax');return{k:'assign',l,tg:e,v}}
    if(pk().t==='OP'&&/^(\+|-|\*|\/|\/\/|%|\*\*)=$/.test(pk().v)){const op=nx().v.slice(0,-1);return{k:'aug',l,tg:e,op,v:expr()}}
    return{k:'expr',l,e}}
  function exprList(){const s=pk(),a=[expr()];if(!is('OP',','))return a[0];while(is('OP',',')){nx();if(is('NL')||is('OP','='))break;a.push(expr())}return{k:'tuple',items:a,src:txt(s,T[p-1])}}
  function W(fn){return()=>{const s=pk(),e=fn();if(!e.src)e.src=txt(s,T[p-1]);return e}}
  const expr=W(()=>{let a=andE();while(is('KW','or')){nx();a={k:'bool',op:'or',a,b:andE()}}return a});
  const andE=W(()=>{let a=notE();while(is('KW','and')){nx();a={k:'bool',op:'and',a,b:notE()}}return a});
  const notE=W(()=>{if(is('KW','not')){nx();return{k:'not',a:notE()}}return cmp()});
  const cmp=W(()=>{const a=arith();const ops=[],rs=[];
    for(;;){let op=null;const k=pk();
      if(k.t==='OP'&&['==','!=','<','>','<=','>='].includes(k.v)){nx();op=k.v}
      else if(is('KW','in')){nx();op='in'}
      else if(is('KW','not')&&pk(1).t==='KW'&&pk(1).v==='in'){nx();nx();op='not in'}
      else if(is('KW','is')){nx();if(is('KW','not')){nx();op='is not'}else op='is'}
      else if(k.t==='OP'&&k.v==='='&&pk(1).t!=='OP'&&false){}
      if(!op)break;ops.push(op);rs.push(arith())}
    return ops.length?{k:'cmp',a,ops,rs}:a});
  const arith=W(()=>{let a=term();while(pk().t==='OP'&&(pk().v==='+'||pk().v==='-')){const op=nx().v;a={k:'bin',op,a,b:term()}}return a});
  const term=W(()=>{let a=unary();while(pk().t==='OP'&&['*','/','//','%'].includes(pk().v)){const op=nx().v;a={k:'bin',op,a,b:unary()}}return a});
  const unary=W(()=>{if(pk().t==='OP'&&(pk().v==='-'||pk().v==='+')){const op=nx().v;return{k:'un',op,a:unary()}}return power()});
  const power=W(()=>{const a=postfix();if(is('OP','**')){nx();return{k:'bin',op:'**',a,b:unary()}}return a});
  const postfix=W(()=>{let a=atom();
    for(;;){
      if(is('OP','(')){nx();const args=[],kw={};while(!is('OP',')')){if(pk().t==='NAME'&&pk(1).t==='OP'&&pk(1).v==='='){const n=nx().v;nx();kw[n]=expr()}else args.push(expr());if(!is('OP',')'))want('OP',',')}nx();a={k:'call',f:a,args,kw}}
      else if(is('OP','[')){nx();let lo=null,hi=null,isS=false;if(!is('OP',':'))lo=expr();if(is('OP',':')){isS=true;nx();if(!is('OP',']'))hi=expr()}want('OP',']');a=isS?{k:'slice',a,lo,hi}:{k:'idx',a,i:lo}}
      else if(is('OP','.')){nx();a={k:'attr',a,n:want('NAME').v}}
      else break}
    return a});
  function atom(){const k=pk();
    if(k.t==='NUM'){nx();return{k:'lit',v:k.v}}
    if(k.t==='STR'){nx();let v=k.v;while(pk().t==='STR')v+=nx().v;return{k:'lit',v}}
    if(k.t==='NAME'){nx();return{k:'name',n:k.v}}
    if(k.t==='KW'&&['True','False','None'].includes(k.v)){nx();return{k:'lit',v:k.v==='True'?true:k.v==='False'?false:null}}
    if(is('OP','(')){nx();if(is('OP',')')){nx();return{k:'tuple',items:[]}}const e=expr();if(is('OP',',')){const it=[e];while(is('OP',',')){nx();if(is('OP',')'))break;it.push(expr())}want('OP',')');return{k:'tuple',items:it}}want('OP',')');return{k:'paren',e}}
    if(is('OP','[')){nx();const it=[];while(!is('OP',']')){it.push(expr());if(!is('OP',']'))want('OP',',')}nx();return{k:'list',items:it}}
    err('invalid syntax')}
  const body=[];while(!is('EOF')){if(is('NL')){nx();continue}body.push(stmt())}
  return body}

/* ---------- Chạy ---------- */
const EXPL={ZeroDivisionError:'phép chia (hoặc chia lấy phần nguyên, lấy dư) cho 0',NameError:'dùng một tên (biến hoặc hàm) chưa được định nghĩa',TypeError:'kiểu dữ liệu không phù hợp với phép toán hoặc lệnh',ValueError:'giá trị không chuyển đổi được, ví dụ int("abc")',IndexError:'chỉ số vượt ra ngoài phạm vi của danh sách hoặc xâu',UnboundLocalError:'biến cục bộ của hàm được dùng trước khi được gán giá trị',AttributeError:'kiểu dữ liệu này không có lệnh (phương thức) đó',SyntaxError:'câu lệnh viết sai quy tắc (cú pháp) của Python',IndentationError:'thụt lề không đúng quy tắc'};
function run(src,o={}){
  // o.inp: danh sách xâu dữ liệu nhập; o.bp: dòng (đếm từ 0) đặt điểm dừng; o.tr: [[biểu thức, tiêu đề],...]; o.trLine: dòng ghi bảng; o.note: {dòng: chú thích}; o.max
  const lines=src.split('\n'),steps=[],rows=[],inp=(o.inp||[]).slice();let out='',tree;
  const MAX=o.max||2500;
  const G={name:'<module>',v:{},glob:new Set(),loc:null,ret:undefined,call:''};const FR=[G];let ch=null,lastBpStep=-1;
  const top=()=>FR[FR.length-1];
  const snap=()=>FR.map(f=>({name:f.name,call:f.call,v:Object.fromEntries(Object.entries(f.v).map(([k,x])=>[k,deep(x)])),ret:f.ret,hasRet:f.hasRet}));
  const trv=()=>{const r={};for(const [e] of o.tr||[]){try{r[e]=repr(evalSrc(e))}catch(x){r[e]=''}}return r};
  function evalSrc(s){const t=parse(s)[0];return ev(t.e)}
  let lastRow=null;
  function rec(line,msg,x={}){
    if(steps.length>=MAX)throw new Limit();
    if(o.note&&o.note[line]&&!x.err&&!x.bp)msg+=' '+o.note[line];
    steps.push({line,msg,fr:snap(),out,ch,err:x.err||null,bp:!!x.bp,rows:null,ret:x.ret,end:false});
    if(o.tr&&!x.bp&&!x.err&&(o.trLine==null?true:o.trLine===line)&&o.bp==null){const r=trv(),k=JSON.stringify(r);if(o.trLine!=null||k!==lastRow){if(o.trLine!=null||Object.values(r).some(v=>v!=='')){rows.push(r);lastRow=k}}}
    steps[steps.length-1].rows=rows.length;ch=null}
  const E=(t,m)=>{const x=new PyErr(t,m,cur);x.snap=snap();x.out=out;throw x};
  let cur=0;
  // tra cứu biến
  function look(n){const f=top();
    if(f!==G&&!f.glob.has(n)&&f.loc.has(n)){if(n in f.v)return f.v[n];E('UnboundLocalError',`cannot access local variable '${n}' where it is not associated with a value`)}
    if(n in G.v)return G.v[n];if(BI.has(n))return new Bi(n);E('NameError',`name '${n}' is not defined`)}
  function setv(n,x){const f=top();if(f!==G&&f.glob.has(n)){G.v[n]=x;ch=[0,n]}else{f.v[n]=x;ch=[FR.length-1,n]}}
  const BI=new Set(['print','input','len','int','float','str','abs','range','list','sum','max','min','round','sorted','type','bool','chr','ord','divmod']);
  function idx(a,i,isSet){
    const kind=Array.isArray(a)?'list':typeof a==='string'?'string':a instanceof Tup?'tuple':null;
    if(!kind)E('TypeError',`'${tn(a)}' object is not subscriptable`);
    if(!isInt(i))E('TypeError',kind==='string'?`string indices must be integers, not '${tn(i)}'`:`${kind} indices must be integers or slices, not ${tn(i)}`);
    const L=kind==='string'?[...a].length:kind==='tuple'?a.a.length:a.length;let j=+i;if(j<0)j+=L;
    if(j<0||j>=L)E('IndexError',`${kind} ${isSet?'assignment ':''}index out of range`);return j}
  function bin(op,a,b){
    if(op==='+'){if(isNum(a)&&isNum(b))return mk(nv(a)+nv(b),a instanceof F||b instanceof F);
      if(typeof a==='string'&&typeof b==='string')return a+b;if(Array.isArray(a)&&Array.isArray(b))return a.concat(b);
      if(typeof a==='string')E('TypeError',`can only concatenate str (not "${tn(b)}") to str`);if(Array.isArray(a))E('TypeError',`can only concatenate list (not "${tn(b)}") to list`);
      E('TypeError',`unsupported operand type(s) for +: '${tn(a)}' and '${tn(b)}'`)}
    if(op==='*'){const rep=(s,n)=>{if(!isInt(n))E('TypeError',`can't multiply sequence by non-int of type '${tn(n)}'`);return typeof s==='string'?s.repeat(Math.max(0,+n)):[].concat(...Array(Math.max(0,+n)).fill(s))};
      if((typeof a==='string'||Array.isArray(a))&&isNum(b))return rep(a,b);if((typeof b==='string'||Array.isArray(b))&&isNum(a))return rep(b,a)}
    if(!isNum(a)||!isNum(b)){if(['<','>','<=','>='].includes(op))E('TypeError',`'${op}' not supported between instances of '${tn(a)}' and '${tn(b)}'`);E('TypeError',`unsupported operand type(s) for ${op}: '${tn(a)}' and '${tn(b)}'`)}
    const x=nv(a),y=nv(b),fl=a instanceof F||b instanceof F;
    switch(op){
      case '-':return mk(x-y,fl);case '*':return mk(x*y,fl);
      case '/':if(y===0)E('ZeroDivisionError','division by zero');return new F(x/y);
      case '//':if(y===0)E('ZeroDivisionError',fl?'float floor division by zero':'integer division or modulo by zero');return mk(Math.floor(x/y),fl);
      case '%':if(y===0)E('ZeroDivisionError',fl?'float modulo':'integer modulo by zero');return mk(((x%y)+y)%y,fl);
      case '**':return mk(Math.pow(x,y),fl||y<0)}}
  function compare(op,a,b){
    switch(op){case '==':return eq(a,b);case '!=':return !eq(a,b);
      case 'in':case 'not in':{let r;if(typeof b==='string'){if(typeof a!=='string')E('TypeError',`'in <string>' requires string as left operand, not ${tn(a)}`);r=b.includes(a)}else if(Array.isArray(b))r=b.some(x=>eq(x,a));else if(b instanceof Tup)r=b.a.some(x=>eq(x,a));else if(b&&b.range)r=b.range.some(x=>eq(x,a));else E('TypeError',`argument of type '${tn(b)}' is not iterable`);return op==='in'?r:!r}
      case 'is':return a===b||(a==null&&b==null);case 'is not':return !(a===b||(a==null&&b==null))}
    let x=a,y=b;if(isNum(a)&&isNum(b)){x=nv(a);y=nv(b)}else if(!(typeof a==='string'&&typeof b==='string')){
      if(Array.isArray(a)&&Array.isArray(b)){let i=0;while(i<a.length&&i<b.length&&eq(a[i],b[i]))i++;if(i<a.length&&i<b.length)return compare(op,a[i],b[i]);x=a.length;y=b.length}
      else E('TypeError',`'${op}' not supported between instances of '${tn(a)}' and '${tn(b)}'`)}
    return op==='<'?x<y:op==='>'?x>y:op==='<='?x<=y:x>=y}
  const iter=(x)=>{if(Array.isArray(x))return x;if(typeof x==='string')return [...x];if(x instanceof Tup)return x.a;if(x&&x.range)return x.range;E('TypeError',`'${tn(x)}' object is not iterable`)};
  const toInt=(x,who='range')=>{if(!isInt(x))E('TypeError',`'${tn(x)}' object cannot be interpreted as an integer`);return +x};
  function callBi(n,args,kw){
    const A=args;
    switch(n){
      case 'print':{const sep=kw.sep!==undefined?kw.sep:' ',end=kw.end!==undefined?kw.end:'\n';out+=A.map(str).join(sep)+end;return null}
      case 'input':{const pr=A.length?str(A[0]):'';if(!inp.length)E('EOFError','EOF when reading a line');const v=String(inp.shift()).normalize('NFC');out+=pr+v+'\n';lastInput=v;return v}
      case 'len':{const x=A[0];if(typeof x==='string')return [...x].length;if(Array.isArray(x))return x.length;if(x instanceof Tup)return x.a.length;if(x&&x.range)return x.range.length;E('TypeError',`object of type '${tn(x)}' has no len()`)}
      case 'int':{const x=A[0];if(isInt(x))return +x;if(x instanceof F)return Math.trunc(x.v);if(typeof x==='string'){const s=x.trim().replace(/_/g,'');if(/^[+-]?\d+$/.test(s))return parseInt(s,10);E('ValueError',`invalid literal for int() with base 10: ${qs(x)}`)}E('TypeError',`int() argument must be a string, a bytes-like object or a real number, not '${tn(x)}'`)}
      case 'float':{const x=A[0];if(isNum(x))return new F(nv(x));if(typeof x==='string'){const s=x.trim();if(/^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/.test(s))return new F(parseFloat(s));E('ValueError',`could not convert string to float: ${qs(x)}`)}E('TypeError',`float() argument must be a string or a real number, not '${tn(x)}'`)}
      case 'str':return A.length?str(A[0]):'';
      case 'bool':return truthy(A[0]);
      case 'abs':{const x=A[0];if(!isNum(x))E('TypeError',`bad operand type for abs(): '${tn(x)}'`);return mk(Math.abs(nv(x)),x instanceof F)}
      case 'range':{const a=A.map(x=>toInt(x));let [s,e,st]=a.length===1?[0,a[0],1]:[a[0],a[1],_nn(a[2],()=>(1))];if(st===0)E('ValueError','range() arg 3 must not be zero');const r=[];if(st>0)for(let i=s;i<e;i+=st)r.push(i);else for(let i=s;i>e;i+=st)r.push(i);
        return {range:r,txt:'range('+a.join(', ')+')'}}
      case 'list':return A.length?iter(A[0]).slice():[];
      case 'sum':{let t=0,fl=false;for(const x of iter(A[0])){if(!isNum(x))E('TypeError',`unsupported operand type(s) for +: 'int' and '${tn(x)}'`);t+=nv(x);fl=fl||x instanceof F}return mk(t,fl)}
      case 'max':case 'min':{const xs=A.length===1?iter(A[0]):A;if(!xs.length)E('ValueError',`${n}() iterable argument is empty`);let b=xs[0];for(const x of xs.slice(1))if(compare(n==='max'?'>':'<',x,b))b=x;return b}
      case 'round':{const x=nv(A[0]),d=A.length>1?+A[1]:0;if(A.length<2){const r=Math.round(x),f=Math.floor(x);return (x-f===0.5)?(f%2===0?f:f+1):r}const m=Math.pow(10,d);return new F(Math.round(x*m)/m)}
      case 'sorted':{const a=iter(A[0]).slice();a.sort((x,y)=>compare('<',x,y)?-1:compare('<',y,x)?1:0);if(kw.reverse&&truthy(kw.reverse))a.reverse();return a}
      case 'type':return new Cls(tn(A[0]));
      case 'chr':return String.fromCodePoint(toInt(A[0]));
      case 'ord':return A[0].codePointAt(0);
      case 'divmod':return new Tup([bin('//',A[0],A[1]),bin('%',A[0],A[1])])}}
  function method(o,n,A){
    if(typeof o==='string'){const s=o;switch(n){
      case 'upper':return s.toUpperCase();case 'lower':return s.toLowerCase();
      case 'title':return s.toLowerCase().replace(/(^|[^\p{L}])(\p{L})/gu,(m,a,b)=>a+b.toUpperCase());
      case 'capitalize':return s.charAt(0).toUpperCase()+s.slice(1).toLowerCase();
      case 'strip':return s.trim();
      case 'split':{const sep=A.length&&A[0]!=null?A[0]:null;if(sep==null)return s.split(/\s+/).filter(x=>x);if(sep==='')E('ValueError','empty separator');return s.split(sep)}
      case 'join':{const a=iter(A[0]);a.forEach((x,i)=>{if(typeof x!=='string')E('TypeError',`sequence item ${i}: expected str instance, ${tn(x)} found`)});return a.join(s)}
      case 'find':{const S=[...s],T=[...A[0]];for(let j=A.length>1?+A[1]:0;j+T.length<=S.length;j++)if(T.every((c,k)=>S[j+k]===c))return j;return -1}
      case 'replace':return s.split(A[0]).join(A[1]);
      case 'count':return s.split(A[0]).length-1;
      case 'isdigit':return /^\d+$/.test(s);case 'isalpha':return /^\p{L}+$/u.test(s);
      case 'startswith':return s.startsWith(A[0]);case 'endswith':return s.endsWith(A[0])}}
    if(Array.isArray(o)){const a=o;switch(n){
      case 'append':a.push(A[0]);return null;
      case 'insert':{let i=+A[0];if(i<0)i=Math.max(0,a.length+i);a.splice(Math.min(i,a.length),0,A[1]);return null}
      case 'pop':{if(!a.length)E('IndexError','pop from empty list');let i=A.length?+A[0]:a.length-1;if(i<0)i+=a.length;if(i<0||i>=a.length)E('IndexError','pop index out of range');return a.splice(i,1)[0]}
      case 'remove':{const i=a.findIndex(x=>eq(x,A[0]));if(i<0)E('ValueError','list.remove(x): x not in list');a.splice(i,1);return null}
      case 'index':{const i=a.findIndex(x=>eq(x,A[0]));if(i<0)E('ValueError',`${repr(A[0])} is not in list`);return i}
      case 'count':return a.filter(x=>eq(x,A[0])).length;
      case 'sort':a.sort((x,y)=>compare('<',x,y)?-1:compare('<',y,x)?1:0);return null;
      case 'reverse':a.reverse();return null;case 'clear':a.length=0;return null;case 'copy':return a.slice();
      case 'extend':a.push(...iter(A[0]));return null}}
    E('AttributeError',`'${tn(o)}' object has no attribute '${n}'`)}
  let lastInput=null,lastCall=null;
  function ev(e){
    switch(e.k){
      case 'lit':return e.v;
      case 'paren':return ev(e.e);
      case 'name':return look(e.n);
      case 'list':return e.items.map(ev);
      case 'tuple':return new Tup(e.items.map(ev));
      case 'un':{const a=ev(e.a);if(!isNum(a))E('TypeError',`bad operand type for unary ${e.op}: '${tn(a)}'`);return e.op==='-'?mk(-nv(a),a instanceof F):a}
      case 'not':return !truthy(ev(e.a));
      case 'bool':{const a=ev(e.a);if(e.op==='and')return truthy(a)?ev(e.b):a;return truthy(a)?a:ev(e.b)}
      case 'bin':return bin(e.op,ev(e.a),ev(e.b));
      case 'cmp':{let a=ev(e.a);for(let i=0;i<e.ops.length;i++){const b=ev(e.rs[i]);if(!compare(e.ops[i],a,b))return false;a=b}return true}
      case 'idx':{const a=ev(e.a),i=ev(e.i),j=idx(a,i);return typeof a==='string'?[...a][j]:a instanceof Tup?a.a[j]:a[j]}
      case 'slice':{const a=ev(e.a);const L=typeof a==='string'?[...a].length:a.length;const fix=(v,d)=>{if(v==null)return d;let x=toInt(ev(v));if(x<0)x+=L;return Math.max(0,Math.min(L,x))};const lo=fix(e.lo,0),hi=fix(e.hi,L);
        return typeof a==='string'?[...a].slice(lo,hi).join(''):Array.isArray(a)?a.slice(lo,Math.max(lo,hi)):E('TypeError',`'${tn(a)}' object is not subscriptable`)}
      case 'attr':{return {bound:ev(e.a),n:e.n}}
      case 'call':{
        const A=e.args.map(ev),kw={};for(const k in e.kw)kw[k]=ev(e.kw[k]);
        if(e.f.k==='attr'){const o=ev(e.f.a);return method(o,e.f.n,A)}
        const f=ev(e.f);
        if(f instanceof Bi)return callBi(f.n,A,kw);
        if(f instanceof Fn)return callFn(f,A,e);
        E('TypeError',`'${tn(f)}' object is not callable`)}}
    throw new Error('expr '+e.k)}
  function locals(body,acc=new Set(),gl=new Set()){
    for(const s of body){
      if(s.k==='global')s.ns.forEach(n=>gl.add(n));
      const addT=t=>{if(t.k==='name')acc.add(t.n);else if(t.k==='tuple')t.items.forEach(addT)};
      if(s.k==='assign'||s.k==='aug')addT(s.tg);if(s.k==='for')addT(s.tg);if(s.k==='def')acc.add(s.name);
      if(s.body)locals(s.body,acc,gl);if(s.orelse)locals(s.orelse,acc,gl)}
    return [acc,gl]}
  let depth=0;
  function callFn(f,A,ce){
    const d=f.d,ps=d.ps,name=d.name;
    if(A.length>ps.length)E('TypeError',`${name}() takes ${ps.length} positional argument${ps.length===1?'':'s'} but ${A.length} ${A.length===1?'was':'were'} given`);
    const miss=ps.slice(A.length).filter(p=>!p.d).map(p=>`'${p.n}'`);
    if(miss.length)E('TypeError',`${name}() missing ${miss.length} required positional argument${miss.length>1?'s':''}: ${miss.length===1?miss[0]:miss.length===2?miss.join(' and '):miss.slice(0,-1).join(', ')+', and '+miss[miss.length-1]}`);
    if(++depth>60)E('RecursionError','maximum recursion depth exceeded');
    const [loc,gl]=locals(d.body);ps.forEach(p=>loc.add(p.n));
    const fr={name,v:{},glob:gl,loc,call:`${name}(${A.map(repr).join(', ')})`};
    ps.forEach((p,i)=>{fr.v[p.n]=i<A.length?A[i]:f.defs[i]});
    const saved=cur;FR.push(fr);ch=[FR.length-1,ps.length?ps[0].n:null];cur=d.l;
    rec(d.l,ps.length?`Gọi hàm ${fr.call}: máy nhảy vào thân hàm ${name}, tạo một khung bộ nhớ riêng. ${ps.map((p,i)=>`Tham số ${p.n} nhận đối số ${repr(fr.v[p.n])}`).join('; ')}.`:`Gọi hàm ${name}(): máy nhảy vào thân hàm ${name} (hàm không có tham số).`);
    let r=null;
    try{block(d.body)}catch(x){if(x&&x.ret){r=x.v}else{if(x instanceof PyErr&&!x.stack2){x.stack2=[]}if(x instanceof PyErr)x.stack2.push({name,line:cur});FR.pop();cur=saved;depth--;throw x}}
    if(r===null&&!fr.retDone){fr.ret=null;fr.hasRet=1;rec(d.l,`Hết thân hàm ${name}, không gặp lệnh return nên hàm trả về None (không có giá trị). Máy quay lại nơi gọi hàm.`,{ret:1})}
    FR.pop();cur=saved;depth--;lastCall={name,v:r};return r}
  function lastLine(b){const s=b[b.length-1];if(s.body){const o=s.orelse;return lastLine(o&&o.length?o:s.body)}return s.l}
  function assignT(t,v){
    if(t.k==='name'){setv(t.n,v);return}
    if(t.k==='tuple'){const xs=iter(v);if(xs.length!==t.items.length)E('ValueError',xs.length<t.items.length?`not enough values to unpack (expected ${t.items.length}, got ${xs.length})`:`too many values to unpack (expected ${t.items.length})`);t.items.forEach((x,i)=>assignT(x,xs[i]));return}
    if(t.k==='idx'){const a=ev(t.a),i=ev(t.i);if(typeof a==='string')E('TypeError',"'str' object does not support item assignment");if(a instanceof Tup)E('TypeError',"'tuple' object does not support item assignment");if(!Array.isArray(a))E('TypeError',`'${tn(a)}' object does not support item assignment`);a[idx(a,i,1)]=v;
      if(t.a.k==='name'){const f=top();ch=(f!==G&&f.loc.has(t.a.n)&&!f.glob.has(t.a.n))?[FR.length-1,t.a.n]:[0,t.a.n]}return}
    E('SyntaxError','cannot assign to expression')}
  const vs=v=>repr(v);
  const isCall=(e,n)=>e&&e.k==='call'&&e.f.k==='name'&&(!n||e.f.n===n);
  const userCall=e=>isCall(e)&&(()=>{try{return look(e.f.n) instanceof Fn}catch(x){return false}})();
  function bpHit(s){if(o.bp!=null&&s.l===o.bp&&s.k!=='def'){rec(s.l,`⏸ Điểm dừng ở dòng ${s.l+1}: máy tạm dừng TRƯỚC khi chạy dòng này để em xem giá trị các biến.`,{bp:1});if(o.tr){rows.push(trv());steps[steps.length-1].rows=rows.length}}}
  function exec(s){
    cur=s.l;
    if(s.k!=='while'&&s.k!=='for')bpHit(s);
    switch(s.k){
      case 'def':{const fn=new Fn(s);fn.defs=s.ps.map(p=>p.d?ev(p.d):undefined);setv(s.name,fn);rec(s.l,`Định nghĩa hàm ${s.name}(${s.ps.map(p=>p.n).join(', ')}). Máy chỉ ghi nhớ hàm, CHƯA chạy các lệnh trong thân hàm.`);return}
      case 'expr':{lastInput=null;lastCall=null;const v=ev(s.e);
        let m;if(isCall(s.e,'print')){const t=out.split('\n');m=`In ra màn hình: ${_nn(t[t.length-2],()=>(''))}`;if(s.e.kw.end)m=`In ra màn hình (không xuống dòng vì end=${repr(ev(s.e.kw.end))}).`}
        else if(userCall(s.e))m=`Đã chạy xong lời gọi ${s.e.src}${v!==null?`, giá trị trả về ${vs(v)} không được dùng đến`:''}.`;
        else if(s.e.k==='call'&&s.e.f.k==='attr')m=`Thực hiện ${s.e.src}${s.e.f.a.k==='name'&&Array.isArray(safe(s.e.f.a))?`: ${s.e.f.a.n} = ${vs(safe(s.e.f.a))}`:''}.`;
        else m=`Tính ${s.e.src} = ${vs(v)}.`;
        if(s.e.k==='call'&&s.e.f.k==='attr'&&s.e.f.a.k==='name'){const n=s.e.f.a.n,f=top();ch=(f!==G&&f.loc.has(n)&&!f.glob.has(n))?[FR.length-1,n]:[0,n]}
        rec(s.l,m);return}
      case 'assign':{lastInput=null;lastCall=null;const v=ev(s.v);assignT(s.tg,v);
        const tg=s.tg.k==='tuple'?s.tg.items.map(t=>t.src||t.n).join(', '):(s.tg.src||s.tg.n);
        let m;
        if(lastInput!==null&&isCall(s.v,'input'))m=`Em nhập ${lastInput} rồi Enter. input() luôn trả về XÂU: ${tg} = ${vs(v)}.`;
        else if(lastInput!==null&&s.v.k==='call'&&s.v.args[0]&&isCall(s.v.args[0],'input'))m=`Em nhập ${lastInput}; ${s.v.f.n}() đổi xâu ${qs(lastInput)} thành số: ${tg} = ${vs(v)}.`;
        else if(userCall(s.v))m=`Hàm ${s.v.f.n} trả về ${vs(v)}; gán cho ${tg}.`;
        else if(s.tg.k==='tuple'){m=`Gán đồng thời: ${s.tg.items.map(t=>`${t.src||t.n} = ${vs(ev(t))}`).join(', ')}.`}
        else if(s.v.k==='lit'||s.v.k==='list'&&s.v.items.every(x=>x.k==='lit'))m=`Gán ${tg} = ${vs(v)}.`;
        else m=`Tính ${s.v.src} được ${vs(v)}; gán cho ${tg}.`;
        rec(s.l,m);return}
      case 'aug':{const old=ev(s.tg),v=bin(s.op,old,ev(s.v));assignT(s.tg,v);rec(s.l,`${s.tg.src} ${s.op}= ${s.v.src}: ${vs(old)} ${s.op} ${s.v.k==='lit'?vs(ev(s.v)):s.v.src} = ${vs(v)}.`);return}
      case 'if':{const t=truthy(ev(s.test));
        rec(s.l,`Điều kiện ${s.test.src} → ${t?'True (đúng)':'False (sai)'}: ${t?'thực hiện các lệnh trong khối'+(s.elif?' elif':' if')+'.':s.orelse?(s.orelse[0]&&s.orelse[0].elif?'bỏ qua khối này, xét tiếp elif.':'bỏ qua khối này, chuyển sang khối else.'):'bỏ qua các lệnh trong khối.'}`);
        if(t)block(s.body);else if(s.orelse)block(s.orelse);return}
      case 'while':{let n=0;for(;;){bpHit(s);const t=truthy(ev(s.test));rec(s.l,`Điều kiện lặp ${s.test.src} → ${t?'True: thực hiện thân vòng lặp'+(n?` (lần ${n+1})`:' (lần 1)')+'.':'False: thoát khỏi vòng lặp while.'}`);if(!t)break;n++;
        try{block(s.body)}catch(x){if(x==='BRK')break;if(x==='CNT')continue;throw x}}return}
      case 'for':{bpHit(s);const it=ev(s.it),xs=iter(it).slice(),nm=s.tg.src||s.tg.n,isS=typeof it==='string';
        if(!xs.length){rec(s.l,`${s.it.src} không có phần tử nào nên vòng lặp không chạy lần nào.`);return}
        let i=0;for(const x of xs){if(i)bpHit(s);assignT(s.tg,x);rec(s.l,`for ${nm} in ${s.it.src}: ${nm} nhận ${isS?'kí tự':it&&it.range?'giá trị':'phần tử'} ${vs(x)}${i===0?' (lần lặp đầu tiên)':` (lần lặp thứ ${i+1})`}.`);i++;
          try{block(s.body)}catch(x){if(x==='BRK')break;if(x==='CNT')continue;throw x}}
        bpHit(s);rec(s.l,`Đã duyệt hết ${s.it.src}: thoát khỏi vòng lặp for.`);return}
      case 'return':{const v=s.v?ev(s.v):null,f=top();f.ret=v;f.hasRet=1;f.retDone=1;
        rec(s.l,`return ${s.v?s.v.src:''}: hàm ${f.name} kết thúc NGAY, trả về ${vs(v)} cho nơi gọi hàm. Khung bộ nhớ của hàm sẽ bị xoá.`,{ret:1});
        throw {ret:1,v}}
      case 'global':{s.ns.forEach(n=>top().glob.add(n));rec(s.l,`global ${s.ns.join(', ')}: từ đây, ${s.ns.join(', ')} trong hàm là biến của CHƯƠNG TRÌNH CHÍNH (biến toàn cục).`);return}
      case 'pass':rec(s.l,'pass: lệnh rỗng, không làm gì.');return;
      case 'break':rec(s.l,'break: thoát ngay khỏi vòng lặp.');throw 'BRK';
      case 'continue':rec(s.l,'continue: bỏ qua phần còn lại, sang lần lặp tiếp theo.');throw 'CNT';
      case 'del':{const t=s.tg;if(t.k==='idx'){const a=ev(t.a),i=idx(a,ev(t.i));if(!Array.isArray(a))E('TypeError',`'${tn(a)}' object doesn't support item deletion`);a.splice(i,1);if(t.a.k==='name')ch=[FR.length-1,t.a.n];rec(s.l,`Xoá phần tử ${t.src}.`)}else if(t.k==='name'){look(t.n);delete top().v[t.n];rec(s.l,`Xoá biến ${t.n}.`)}return}}}
  function safe(e){try{return ev(e)}catch(x){return undefined}}
  function block(b){for(const s of b)exec(s)}
  let result='ok';
  try{tree=parse(src)}catch(x){
    if(!(x instanceof PyErr))throw x;
    const L=_nn(lines[x.line],()=>(''));const caret=' '.repeat(4+Math.max(0,(_nn(x.col,()=>(0)))-(L.length-L.trimStart().length)))+'^';
    const err=`  File "main.py", line ${x.line+1}\n    ${L.trim()}\n${caret}\n${x.t}: ${x.m}`;
    steps.push({line:x.line,msg:`⚠ Lỗi cú pháp (${x.t}) ở dòng ${x.line+1}: ${EXPL[x.t]}. Python kiểm tra cú pháp TRƯỚC khi chạy nên chưa lệnh nào được thực hiện.`,fr:snap(),out:'',ch:null,err,rows:0,end:false});
    steps.push({line:-1,msg:'Chương trình không chạy được vì lỗi cú pháp. Hãy sửa dòng bị báo lỗi rồi chạy lại.',fr:snap(),out:'',ch:null,err,rows:0,end:true});
    return {steps,rows,result:'syntax',etype:x.t}}
  let etype=null;
  try{block(tree)}catch(x){
    if(x instanceof Limit){result='limit';steps.push({line:-1,msg:'Chương trình chạy quá nhiều bước, máy dừng mô phỏng.',fr:snap(),out,ch:null,err:null,rows:rows.length,end:true});return {steps,rows,result}}
    if(x==='BRK'||x==='CNT')throw x;
    if(!(x instanceof PyErr))throw x;
    result='error';etype=x.t;
    // Traceback
    const st=x.stack2||[];let tbs='Traceback (most recent call last):\n';
    // dòng gọi ở chương trình chính = dòng của lệnh đang chạy ở mức ngoài cùng (cur sau khi các hàm đã thoát)
    // đơn giản: chỉ hiện khung ngoài cùng và khung xảy ra lỗi
    const showF=[{n:'<module>',l:cur}];if(st.length)showF.push({n:st[0].name,l:x.line});
    for(const f of showF)tbs+=`  File "main.py", line ${f.l+1}, in ${f.n}\n    ${(lines[f.l]||'').trim()}\n`;
    tbs+=`${x.t}: ${x.m}`;
    const showLine=x.line;
    steps.push({line:showLine,msg:`⚠ Lỗi ngoại lệ ${x.t} ở dòng ${showLine+1}: ${EXPL[x.t]||'lệnh không thực hiện được'}. Chương trình dừng ngay tại đây.`,out,ch:null,err:tbs,rows:rows.length,end:false,fr:x.snap||snap()});
    steps.push({line:-1,msg:'Chương trình dừng giữa chừng vì lỗi ngoại lệ. Đọc thông báo lỗi (dòng cuối cho biết mã lỗi) để tìm và sửa.',fr:snap(),out,ch:null,err:tbs,rows:rows.length,end:true});
    return {steps,rows,result,etype,out}}
  steps.push({line:-1,msg:'Chương trình kết thúc.',fr:snap(),out,ch:null,err:null,rows:rows.length,end:true});
  return {steps,rows,result,out}}
return {run,repr,str,parse,F,Tup,tn,fF};
})();

const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function hl(src){
  const re=/('[^']*'|"[^"]*")|(#.*$)|\b(def|return|global|for|in|if|elif|else|while|not|and|or|True|False|None|del|break|continue|pass|is)\b|\b(range|print|len|append|int|float|str|input|find|split|join|abs|sum|max|min|round|type|list|sorted|upper|lower|title|isdigit|insert|pop|sort|replace|divmod)\b|\b(\d+\.?\d*)\b/g;
  let o='',last=0,m;
  while((m=re.exec(src))){o+=esc(src.slice(last,m.index));const t=esc(m[0]);
    o+=m[1]?`<span class="st">${t}</span>`:m[2]?`<span class="cm">${t}</span>`:m[3]?`<span class="kw">${t}</span>`:m[4]?`<span class="fn">${t}</span>`:`<span class="nu">${t}</span>`;last=re.lastIndex}
  return o+esc(src.slice(last));
}
const codeHTML=(lines,on=-1,o={})=>(typeof lines==='string'?lines.split('\n'):lines).map((l,i)=>`<span class="ln${i===on?' on':''}${i===o.bp?' bp':''}${o.err===i?' er':''}" data-n="${i+1}">${hl(l)||' '}</span>`).join('');
const rp=PY.repr, NFC=s=>String(s).normalize('NFC');
function cells(a,o={}){
  if(!a.length)return '<span class="lempty">[] — danh sách rỗng</span>';
  return a.map((x,i)=>{const t=rp(x);return `<div class="cell${t.length>3?' s':''}${o.chg===i?' chg':''}" data-i="${i}">${esc(t)}<small>${i}</small></div>`}).join('');
}
const BOT='<svg class="bot" viewBox="0 0 48 54" aria-hidden="true"><use href="#py"/></svg>';
function placeBotIn(row){const b=row.querySelector('.bot'),c=row.querySelector('.cell.hi');if(!b)return;b.style.display=c?'':'none';if(c)b.style.left=(c.offsetLeft+c.offsetWidth/2-23)+'px'}

/* ---------- Tabs ---------- */
const TABS=$$('#tabs button');
function show(id){
  if(!TABS.some(b=>b.dataset.t===id))id=TABS[0].dataset.t;
  TABS.forEach(b=>b.setAttribute('aria-selected',b.dataset.t===id));
  $$('main>section').forEach(s=>s.hidden=s.id!==id);
}
TABS.forEach(b=>b.onclick=()=>{history.replaceState(null,'','#'+b.dataset.t);show(b.dataset.t)});
addEventListener('hashchange',()=>show(location.hash.slice(1)));

/* ---------- Thẻ dự đoán: đọc mã, chọn đáp án, máy chạy thật để kiểm chứng ---------- */
function predict(el,items,o={}){
  el.innerHTML=items.map((x,i)=>`<div class="card pc" id="${el.id}-${i}"><p class="pq"><span class="qn">${i+1}</span>${x.q}</p><pre class="code">${codeHTML(x.code)}</pre>
   <div class="ans">${x.o.map((t,j)=>`<button class="btn" data-j="${j}">${esc(t)}</button>`).join('')}</div><div class="pf"></div></div>`).join('');
  items.forEach((x,i)=>{const box=$(`#${el.id}-${i}`);
    box.querySelectorAll('.ans button').forEach(b=>b.onclick=()=>{
      const j=+b.dataset.j,ok=j===x.a;box.querySelectorAll('.ans button').forEach(c=>c.classList.remove('okb','nob'));b.classList.add(ok?'okb':'nob');
      const r=PY.run([].concat(x.code).join('\n'),{inp:x.inp||[]}),last=r.steps[r.steps.length-1];
      const er=r.steps.find(s=>s.err&&!s.end);
      box.querySelector('pre.code').innerHTML=codeHTML(x.code,-1,{err:er?er.line:undefined});
      box.querySelector('.pf').innerHTML=`<div class="fb ${ok?'ok':'no'}">${ok?'Chính xác! ':'Chưa đúng. '}${x.e}</div>`+(ok||o.alwaysRun?`<p class="lbl" style="margin:10px 0 4px">Máy chạy thật cho kết quả:</p><div class="out${last.err?' e':''}">${esc((last.out||'').replace(/\n$/,'')+(last.err?((last.out?'\n':'')+last.err):''))}</div>`:'');
      if(o.onAns)o.onAns(i,ok)})})
}

/* ---------- Mô phỏng: máy chạy chương trình Python từng bước ---------- */
const LV={1:'Mức 1 · Nhận biết',2:'Mức 2 · Thông hiểu',3:'Mức 3 · Vận dụng',4:'Mức 4 · Vận dụng cao',0:'Thử thêm (ngoài SGK)'};
let P=null,shown={},steps=[],cur=0,auto=null,RES=null;
const codeOf=(p,n)=>typeof p.code==='function'?p.code(n):p.code;
function build(){
  const n=+$('#smN').value,src=codeOf(P,n);
  RES=PY.run(src,{inp:P.inp?P.inp(n):[],bp:P.bp,tr:P.tr,trLine:P.trLine,note:P.note});steps=RES.steps;cur=0;render();
}
function frameHTML(f,i,s,last){
  const isG=i===0,vs=Object.entries(f.v),fns=vs.filter(([k,x])=>x instanceof Object&&x.d),vv=vs.filter(([k,x])=>!(x instanceof Object&&x.d)&&!(x&&x.n&&x.constructor&&x.constructor.name==='Bi'));
  const ch=s.ch&&s.ch[0]===i?s.ch[1]:null;
  const lists=vv.filter(([k,x])=>Array.isArray(x)),sc=vv.filter(([k,x])=>!Array.isArray(x));
  return `<div class="frm${isG?' g':' f'}${last&&!isG?' top':''}">
   <div class="fh">${isG?'Chương trình chính <small>biến toàn cục</small>':`Hàm ${esc(f.call)} <small>biến cục bộ · chỉ tồn tại khi hàm đang chạy</small>`}</div>
   <div class="vars">${sc.map(([k,x])=>`<div class="var${k===ch?' chg':''}"><b>${esc(k)}</b><span>${esc(rp(x))}</span></div>`).join('')||(lists.length?'':'<span class="mute">(chưa có biến nào)</span>')}</div>
   ${lists.map(([k,a])=>`<p class="lname">${esc(k)} <span class="mute">len = ${a.length}</span></p><div class="lrow nob${k===ch?' chgl':''}">${cells(a)}</div>`).join('')}
   ${isG&&fns.length?`<p class="fns">Hàm đã định nghĩa: ${fns.map(([k,x])=>`<code>${esc(k)}(${x.d.ps.map(p=>p.n).join(', ')})</code>`).join(' ')}</p>`:''}
   ${f.hasRet?`<div class="ret">↩ trả về <b>${esc(rp(f.ret))}</b></div>`:''}</div>`;
}
function render(){
  const s=steps[cur],n=+$('#smN').value;
  $('#smCode').innerHTML=codeHTML(codeOf(P,n),s.line,{bp:P.bp,err:s.err?(s.end&&cur>0?steps[cur-1].line:s.line):undefined});
  const hide=P.hide&&!shown[P.id];$('#smCover').hidden=!hide;$('#smCode').hidden=hide;
  const on=$('#smCode .ln.on');if(on&&!hide){const pre=$('#smCode');const t=on.offsetTop-pre.clientHeight/2;if(pre.scrollHeight>pre.clientHeight)pre.scrollTop=t}
  $('#smMsg').textContent=s.msg;$('#smMsg').classList.toggle('em',!!s.err);$('#smMsg').classList.toggle('bpm',!!s.bp);
  $('#smStep').textContent=`Bước ${cur+1}/${steps.length}`;
  $('#frames').innerHTML=s.fr.map((f,i)=>frameHTML(f,i,s,i===s.fr.length-1)).join('');
  const o=$('#out');o.textContent=(s.out||'').replace(/\n$/,'')+(s.err?((s.out?'\n':'')+s.err):'');o.classList.toggle('e',!!s.err);o.scrollTop=1e6;
  const trc=$('#trCard');trc.hidden=!P.tr;
  if(P.tr){const rows=RES.rows.slice(0,s.rows);
    $('#trLbl').textContent=P.bp!=null?`Bảng theo dõi giá trị các biến mỗi lần dừng ở điểm dừng (dòng ${P.bp+1})`:P.trLine!=null?`Bảng theo dõi (ghi sau mỗi lần chạy dòng ${P.trLine+1})`:'Bảng theo dõi giá trị các biến';
    $('#trace').innerHTML=`<thead><tr><th>#</th>${P.tr.map(t=>`<th>${esc(t[1])}</th>`).join('')}</tr></thead><tbody>`+
     (rows.length?rows.map((r,j)=>`<tr class="${j===rows.length-1&&!s.end?'now':''}"><td>${j+1}</td>${P.tr.map(([k])=>`<td>${esc(_nn(r[k],()=>('')))}</td>`).join('')}</tr>`).join(''):`<tr><td colspan="${P.tr.length+1}" style="text-align:center;color:var(--mute)">Chưa có dòng nào</td></tr>`)+'</tbody>';
    const scr=$('#trace').parentElement,tr=$('#trace tr.now');if(tr)scr.scrollTop=tr.offsetTop-scr.clientHeight/2}
  $('#smPrev').disabled=cur===0;$('#smNext').disabled=cur===steps.length-1;$('#smBp').hidden=P.bp==null;$('#smBp').disabled=cur===steps.length-1;
  if(cur===steps.length-1)stopAuto();
}
function stopAuto(){clearInterval(auto);auto=null;$('#smAuto').textContent='▶ Tự chạy'}
let go=d=>{cur=Math.max(0,Math.min(steps.length-1,cur+d));render()};
function initSim(first){
  $('#smNext').onclick=()=>go(1);$('#smPrev').onclick=()=>go(-1);
  $('#smReset').onclick=()=>{stopAuto();cur=0;render()};
  $('#smBp').onclick=()=>{let j=cur+1;while(j<steps.length-1&&!steps[j].bp)j++;go(j-cur)};
  $('#smAuto').onclick=()=>{if(auto){stopAuto();return}if(cur===steps.length-1)cur=0;$('#smAuto').textContent='⏸ Tạm dừng';
    auto=setInterval(()=>go(1),[0,1600,1100,750,450,150][+$('#smSp').value])};
  $('#smSp').oninput=()=>{$('#smSpv').textContent=$('#smSp').value;if(auto){stopAuto();$('#smAuto').click()}};
  $('#smN').oninput=()=>{const v=+$('#smN').value;$('#smNv').textContent=P.nv?P.nv(v):v;$('#smInp').innerHTML=inpTxt(v);stopAuto();build()};
  $('#levels').innerHTML=[1,2,3,4,0].filter(l=>PROGS.some(p=>p.lv===l)).map(l=>`<div class="lv"><b class="l${l}">${LV[l]}</b><div class="progs">${PROGS.filter(p=>p.lv===l).map(p=>`<button data-p="${p.id}" aria-pressed="false">${esc(p.name)}<small>${esc(p.src)}</small></button>`).join('')}</div></div>`).join('');
  $$('#levels button').forEach(b=>b.onclick=()=>pick(b.dataset.p));
  $('#smShow').onclick=()=>{shown[P.id]=1;render()};
  addEventListener('keydown',e=>{if($('#mo-phong').hidden||/INPUT|SELECT|TEXTAREA/.test(e.target.tagName))return;
    if(e.key==='ArrowRight'){go(1);e.preventDefault()}if(e.key==='ArrowLeft'){go(-1);e.preventDefault()}});
  pick(first||PROGS[0].id);
}
function inpTxt(n){if(!P.inp)return '';const a=P.inp(n);return a.length?`Dữ liệu em nhập (máy gõ sẵn): ${a.map(x=>`<code>${esc(x)}</code>`).join(' rồi ')}`:''}
function pick(id,n){P=PROGS.find(p=>p.id===id)||P;const s=$('#smN');
  $('#smNw').hidden=!P.nl;if(P.nl){s.min=P.min;s.max=P.max;s.value=_nn(n,()=>(P.n));$('#smNv').textContent=P.nv?P.nv(+s.value):s.value;$('#smNl').textContent=P.nl}
  $('#smInp').innerHTML=inpTxt(+s.value);$('#smInp').hidden=!P.inp;
  $('#smTask').style.borderColor=getComputedStyle(document.querySelector('.l'+P.lv)).backgroundColor;
  $('#smTask').innerHTML=`<span class="tag l${P.lv}">${LV[P.lv]}</span><span class="src">${P.lv?'SGK Tin học 10 KNTT · ':''}${esc(P.src)}</span><p>${P.task}</p>`;
  $$('#levels button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.p===P.id));stopAuto();build()}

/* ---------- Khởi động: chuỗi câu hỏi của robot Py ---------- */
function stepQuiz(id,Q,fin){
  const R=$('#'+id);let i=0,log=[];
  R.innerHTML=`<p class="lbl" style="margin:0" data-r="no"></p><p class="sit" data-r="q"></p><pre class="code" data-r="c" hidden></pre><div class="ans" data-r="a"></div><div class="msg" data-r="m" aria-live="polite">Chọn một đáp án.</div><div><p class="lbl">Các lệnh đã chạy</p><pre class="code log" data-r="log"></pre></div><div class="row"><button class="btn" data-r="re">Làm lại từ đầu</button></div>`;
  const g=k=>R.querySelector(`[data-r=${k}]`);
  function draw(){
    const done=i>=Q.length,q=Q[i];
    g('no').textContent=done?'Hoàn thành!':`Câu ${i+1}/${Q.length}`;
    g('q').innerHTML=done?(fin||'Em đã trả lời hết các câu hỏi.'):q.q;
    g('c').hidden=done||!q.code;if(!done&&q.code)g('c').innerHTML=codeHTML(q.code);
    g('a').innerHTML=done?'':q.o.map(o=>`<button class="btn" data-o="${esc(o)}">${esc(o)}</button>`).join('');
    R.querySelectorAll('[data-r=a] button').forEach(b=>b.onclick=()=>pickA(b.dataset.o));
    g('log').innerHTML=log.length?codeHTML(log,log.length-1):'<span class="ln" data-n=" ">  # (chưa có lệnh nào)</span>';g('log').scrollTop=1e6}
  function pickA(o){const q=Q[i];
    if(o!==q.a){g('m').innerHTML=`<span class="err">Chưa đúng.</span> ${q.h||'Thử lại nhé.'}`;return}
    if(q.c)log.push(...[].concat(q.c));i++;g('m').innerHTML='Chính xác! '+q.m;draw()}
  g('re').onclick=()=>{i=0;log=[];g('m').textContent='Chọn một đáp án.';draw()};draw()}

