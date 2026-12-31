/* One backup file for everything the study site keeps on a device:
   lesson answers ("genesis-lesson-03"), adult study notes ("note:...") and the memory app ("byheart1").
   A new study is included by itself if it saves under a name like one of the first two.
   Restoring only adds: an answer that is already on the device is never replaced. */
(function(){
  var MEM='byheart1', INFO='site-backup', LESSON=/^[a-z0-9-]+-lesson-\d+$/, NOTE=/^note:.{1,100}$/, FIELD=/^(name|[a-z]\d+)$/, DAY=864e5;
  function get(k){try{return JSON.parse(localStorage.getItem(k)||'null')}catch(e){return null}}
  function put(k,v){localStorage.setItem(k,typeof v==='string'?v:JSON.stringify(v))}
  function obj(x){return x&&typeof x==='object'&&!Array.isArray(x)?x:{}}
  function str(x,n){return typeof x==='string'&&x.length>0&&x.length<=n}
  function full(x){return typeof x==='string'&&x.trim()!==''}
  function keys(){var l=[];for(var i=0;i<localStorage.length;i++)l.push(localStorage.key(i));return l}
  // a lesson as saved, keeping only answers that have something in them
  function lesson(d){var o={};d=obj(d);Object.keys(d).forEach(function(f){if(FIELD.test(f)&&full(d[f])&&d[f].length<=50000)o[f]=d[f]});if(d.done===true)o.done=true;if(d.at>0)o.at=+d.at;return o}
  function answers(o){return Object.keys(o).filter(function(f){return /\d$/.test(f)}).length}
  function studies(){
    var o={};keys().forEach(function(k){
      if(LESSON.test(k)){var l=lesson(get(k));if(Object.keys(l).some(function(f){return f!=='at'}))o[k]=l}
      else if(NOTE.test(k)){var t=localStorage.getItem(k);if(full(t))o[k]=t}
    });return o;
  }
  function bare(v){return v.vs?Object.assign({id:v.id,ref:v.ref,book:v.book,c:v.c,v:v.v,vs:v.vs},v.g==='k'?{g:'k'}:{}):{id:v.id,ref:v.ref,t:v.t,mine:1}}
  // My Arsenal: practice days (local day numbers), reviews passed, and the date each coin was earned
  function days(a,b){return (Array.isArray(a)?a:[]).concat(b||[]).filter(function(d,i,l){return Number.isInteger(d)&&d>20000&&l.indexOf(d)===i}).sort(function(x,y){return x-y})}
  function tally(s,verses,said){
    var n=0,les={};Object.keys(s).forEach(function(k){if(typeof s[k]==='string'){n++;les[k.split(':').slice(0,2).join(':')]=1}else{n+=answers(s[k]);les[k]=1}});
    return {answers:n,lessons:Object.keys(les).length,verses:verses.length,completed:verses.filter(function(v){return said[v.id]}).length};
  }
  function make(){
    var m=obj(get(MEM));
    return JSON.stringify({app:'daggers-of-truth',version:2,site:'study',made:Date.now(),done:obj(m.done),said:obj(m.said),days:days(m.days),sharp:obj(m.sharp),earned:obj(m.earned),
      verses:(m.mine||[]).map(function(v,i){var b=bare(v);b.at=v.at||i+1;return b}),studies:studies()});
  }
  function count(){var m=obj(get(MEM));return tally(studies(),m.mine||[],obj(m.said))}
  function words(c){ // "12 answers from 3 lessons and 35 memory verses"
    var a=[];if(c.lessons)a.push(c.answers?c.answers+(c.answers===1?' answer':' answers')+' from '+c.lessons+(c.lessons===1?' lesson':' lessons'):c.lessons+(c.lessons===1?' lesson':' lessons'));
    if(c.verses)a.push(c.verses+(c.verses===1?' memory verse':' memory verses')+(c.completed?' ('+c.completed+' completed)':''));return a.join(' and ');
  }
  function read(text){ // null unless it is one of ours; keeps only what the site understands. Files from the memory app alone work too.
    var b;try{b=JSON.parse(text)}catch(e){return null}
    if(!b||b.app!=='daggers-of-truth'||!Array.isArray(b.verses))return null;
    var id=function(x){return str(x,80)&&/^[a-z0-9-]+$/i.test(x)}, num=function(x){return Number.isInteger(x)&&x>0&&x<200}, now=Date.now(), r={verses:[],done:{},said:{},sharp:{},earned:{},days:[],studies:{}}, n=new Date(now);
    r.days=days(b.days).filter(function(d){return d<=Math.round(Date.UTC(n.getFullYear(),n.getMonth(),n.getDate())/DAY)});
    r.verses=b.verses.filter(function(v){return v&&id(v.id)&&!/-(all|parts|p\d+)$/.test(v.id)&&str(v.ref,120)&&(v.vs?Array.isArray(v.vs)&&v.vs.length&&v.vs.every(function(x){return str(x,2000)})&&str(v.book,40)&&num(v.c)&&num(v.v):str(v.t,60000))}).map(bare);
    Object.keys(obj(b.done)).forEach(function(k){if(id(k)&&Array.isArray(b.done[k]))r.done[k]=b.done[k].filter(function(n,i,l){return Number.isInteger(n)&&n>=0&&n<6&&l.indexOf(n)===i})});
    Object.keys(obj(b.said)).forEach(function(k){if(id(k)&&b.said[k]>0)r.said[k]=Math.min(+b.said[k],now)});
    Object.keys(obj(b.sharp)).forEach(function(k){if(id(k)&&num(b.sharp[k]))r.sharp[k]=b.sharp[k]});
    Object.keys(obj(b.earned)).forEach(function(k){var t=b.earned[k];if(/^(d|s|ch-|bk-|long|sharp)[\d-]*$/.test(k)&&t>0&&t<=now)r.earned[k]=+t});
    Object.keys(obj(b.studies)).forEach(function(k){var v=b.studies[k];if(LESSON.test(k)){var l=lesson(v);if(Object.keys(l).length)r.studies[k]=l}else if(NOTE.test(k)&&full(v)&&v.length<=50000)r.studies[k]=v});
    return r;
  }
  function restore(b){
    var res=tally(b.studies,b.verses,b.said), now=Date.now(); res.added=0;res.kept=0;
    Object.keys(b.studies).forEach(function(k){
      var v=b.studies[k];
      if(typeof v==='string'){var h=localStorage.getItem(k);if(!full(h)){put(k,v);res.added++}else if(h!==v)res.kept++;return}
      var d=obj(get(k)),ch=false;
      Object.keys(v).forEach(function(f){
        if(f==='at')return; if(f==='done'){if(!d.done){d.done=true;ch=true}return}
        if(!full(d[f])){d[f]=v[f];ch=true;if(f!=='name')res.added++}else if(d[f]!==v[f]&&f!=='name')res.kept++});
      if(ch){d.at=d.at||v.at||now;put(k,d)}
    });
    if(b.verses.length||b.days.length){
      var m=Object.assign({done:{},said:{},sharp:{},earned:{},days:[],cleared:{},gone:{},mine:[],last:null,draft:{}},obj(get(MEM))), have={};m.mine.forEach(function(v){have[v.id]=v});
      var all=Object.keys(Object.assign({},b.done,b.said));
      b.verses.forEach(function(v,i){
        var h=have[v.id], ids=[v.id].concat(all.filter(function(k){return k!==v.id&&k.replace(/-p\d+$/,'')===v.id}));
        if(h&&!h.vs&&h.t!==v.t){res.kept++;return} // an added verse whose words differ here
        if(!h){res.added++;m.mine.push(Object.assign(v,{at:now+i}));ids.forEach(function(id){delete m.done[id];delete m.said[id];m.cleared[id]=now})}
        ids.forEach(function(id){var d=(m.done[id]||[]).concat(b.done[id]||[]).filter(function(n,i,l){return l.indexOf(n)===i}),t=Math.max(m.said[id]||0,b.said[id]||0);if(d.length)m.done[id]=d;if(t)m.said[id]=t;
          var s=Math.max(m.sharp[id]||0,b.sharp[id]||0);if(s)m.sharp[id]=s});
      });
      m.days=days(m.days,b.days);Object.keys(b.earned).forEach(function(k){m.earned[k]=m.earned[k]?Math.min(m.earned[k],b.earned[k]):b.earned[k]});
      if(!m.began)m.began=now;put(MEM,m);
    }
    return res;
  }
  function apple(){return /iP(hone|ad|od)/.test(navigator.userAgent)||(/Mac/.test(navigator.userAgent)&&navigator.maxTouchPoints>1)}
  function save(name,text){ // 'shared', 'saved' or '' when the person backed out
    var f=new File([text],name,{type:'application/json'});
    var link=function(){var a=document.createElement('a');a.href=URL.createObjectURL(f);a.download=name;document.body.append(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(a.href)},60000);return 'saved'};
    if(apple()&&navigator.canShare&&navigator.canShare({files:[f]}))return navigator.share({files:[f]}).then(function(){return 'shared'},function(e){return e&&e.name==='AbortError'?'':link()});
    return Promise.resolve(link());
  }
  function fileName(){var d=new Date(),p=function(n){return String(n).padStart(2,'0')};return 'bible-studies-backup-'+d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate())+'.json'}
  function last(){return Math.max(obj(get(INFO)).at||0,obj(get(MEM)).backed||0)}
  function done(at){put(INFO,{at:at});var m=get(MEM);if(m){m.backed=at;put(MEM,m)}}
  function when(t){var d=new Date(t),n=new Date(),k=Math.round((Date.UTC(n.getFullYear(),n.getMonth(),n.getDate())-Date.UTC(d.getFullYear(),d.getMonth(),d.getDate()))/DAY);return k<1?'today':k===1?'yesterday':k+' days ago'}
  // wires the button, the file field and the two message lines; both pages that offer a backup use this
  function wire(el,after){
    var show=function(){var c=words(count());el.has.textContent=c?'This will save '+c+'.':'Nothing to back up on this device yet.';el.button.disabled=!c;var l=last();el.saved.textContent=l?'Last backup: '+when(l)+'.':c?'No backup yet.':''};
    show();
    el.button.onclick=function(){
      var at=Date.now();save(fileName(),make()).then(function(x){if(!x){el.saved.textContent='No backup was saved.';return}done(at);if(after)after();el.saved.textContent=x==='shared'?'Done. Check that the file is where you chose to save it.':'Backup saved. Look for it in your downloads.'})
        .catch(function(){el.saved.textContent='The backup could not be saved. Please try again.'})};
    el.file.onchange=function(){
      var f=el.file.files[0];if(!f)return;
      f.text().then(function(t){
        el.file.value='';var b=f.size<3e7?read(t):null;if(!b){el.restored.textContent='That isn’t a backup from this site. Nothing was changed.';return}
        var r=restore(b),w=words(r);if(after)after();show();
        el.restored.textContent=!w?'That backup is empty. Nothing was changed.':'Restored '+w+'. '+(r.added?r.added+(r.added===1?' was':' were')+' new here.':'You already had them all.')+(r.kept?' '+r.kept+(r.kept===1?' was':' were')+' different on this device, so what you have here was kept.':'');
      }).catch(function(){el.restored.textContent='The file could not be restored. Please try again.'})};
  }
  window.SiteBackup={make:make,count:count,words:words,read:read,restore:restore,last:last,when:when,wire:wire};
})();
