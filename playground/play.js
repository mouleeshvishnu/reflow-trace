const $=id=>document.getElementById(id)
const examples={
 card:{selector:'#trip',fix:'max-width: 100%;',why:'The 360px card extends past the right edge.'},
 text:{selector:'#destination',fix:'overflow-wrap: anywhere;',why:'The title has no spaces where the browser can wrap it.'},
 clip:{selector:'#label',fix:'white-space: normal;',why:'The location is cut short by a single-line label.'}
}
let kind='card',fixed=false,dirty=false,running=false
const view=$('view')
function request(){
 dirty=true
 if(!running && view.contentWindow.measure) void draw()
}
async function draw(){
 running=true
 try {
 while(dirty){
 dirty=false
 const item=examples[kind]
 const width=Number($('width').value)
 const patch=`${item.selector} {\n  ${item.fix}\n}`
 $('measure').textContent=$('rulerText').textContent=width+' px'
 $('width').setAttribute('aria-valuetext',width+' CSS pixels')
 $('css').textContent=patch
 view.width=width
 const {rows,height,label}=await view.contentWindow.measure(kind,fixed?patch:'')
 if(dirty)continue
 const primary=rows.find(r=>r.kind==='clipped'||r.kind==='document')
 const element=rows.find(r=>r.kind!=='document')
 const excess=primary?.pixels??0
 const clip=primary?.kind==='clipped'
 const spill=$('spill')
 const visibleSpill=clip?0:Math.min(68,excess)
 const fit=Math.min(1,($('stage').clientWidth-32)/(width+visibleSpill),($('stage').clientHeight-96)/height)
 view.height=height
 $('art').style.width=width+'px'
 $('art').style.transform=`scale(${fit}) translate(${-(width+visibleSpill)/2}px,-50%)`
 $('scale').textContent=fit<.995?`Preview at ${Math.round(fit*100)}%`:''
 spill.hidden=!primary
 spill.style.left=clip?label.left+'px':'100%'
 spill.style.top=clip?label.top+'px':'0'
 spill.style.width=(clip?label.width:visibleSpill)+'px'
 spill.style.height=(clip?label.height:height)+'px'
 $('amount').textContent=clip?'':('+'+excess+'px')
 $('amount').style.left=visibleSpill<45&&!clip?'-32px':'0'
 $('report').classList.toggle('ok',!primary)
 $('status').textContent=clip?'Clipped text':primary?'Horizontal overflow':'No overflow detected'
 $('why').textContent=primary?item.why:fixed?'The CSS fix keeps the content visible at this width.':'This layout fits. Try a narrower viewport.'
 $('selector').textContent=element?.selector??item.selector
 $('pixels').textContent=excess+' px'
 $('apply').disabled=false
 $('apply').textContent=fixed?'Undo fix':'Apply fix'
 }
 }catch{
 $('status').textContent='Measurement failed'
 $('why').textContent='Reload the page and try again.'
 }finally{running=false}
}
const buttons=[...document.querySelectorAll('[data-case]')]
function select(name){
 kind=name
 fixed=false
 for(const button of buttons)button.setAttribute('aria-pressed',String(button.dataset.case===name))
 request()
}
for (const b of buttons)b.onclick=()=>select(b.dataset.case)
$('width').oninput=request
$('reset').onclick=()=>{$('width').value=320;select('card')}
$('apply').onclick=()=>{fixed=!fixed; request()}
$('copy').onclick=async()=>{
 try{await navigator.clipboard.writeText($('css').textContent);$('copy').textContent='Copied'}
 catch{const r=document.createRange();r.selectNodeContents($('css'));getSelection().removeAllRanges();getSelection().addRange(r);$('copy').textContent='Text selected'}
 setTimeout(()=>{$('copy').textContent='Copy CSS'},1800)
}
view.addEventListener('load',request)
new ResizeObserver(request).observe($('stage'))
request()
