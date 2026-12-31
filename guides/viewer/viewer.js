// Opens a guide PDF inside the page, with Close, Share and Print.
// Needed because a Home Screen icon shows a PDF full screen with no browser buttons.
(function(){
  var BASE=new URL('viewer/',document.baseURI).href;
  var lib=null, box, pagesEl, noteEl, shareB, printB, closeB, titleEl;
  var token=0, doc=null, file=null, fileUrl='', watcher=null, opener=null;

  function pdfjs(){
    if(!lib)lib=import(BASE+'pdfjs/pdf.min.mjs').then(function(m){m.GlobalWorkerOptions.workerSrc=BASE+'pdfjs/pdf.worker.min.mjs';return m});
    lib.catch(function(){lib=null});
    return lib;
  }
  function build(){
    box=document.createElement('div');
    box.className='gv';box.hidden=true;box.setAttribute('role','dialog');box.setAttribute('aria-modal','true');box.setAttribute('aria-labelledby','gv-title');
    box.innerHTML='<div class="gv-bar"><button type="button" class="gv-x" aria-label="Close guide"><svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><path d="M3 3l14 14M17 3L3 17" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg></button>'+
      '<div class="gv-title" id="gv-title"></div><button type="button" class="gv-share">Share</button><button type="button" class="gv-print">Print</button></div>'+
      '<p class="gv-note" role="status" aria-live="polite" hidden></p><div class="gv-pages" tabindex="0" aria-label="Guide pages"></div>';
    document.body.appendChild(box);
    pagesEl=box.querySelector('.gv-pages');noteEl=box.querySelector('.gv-note');titleEl=box.querySelector('.gv-title');
    shareB=box.querySelector('.gv-share');printB=box.querySelector('.gv-print');closeB=box.querySelector('.gv-x');
    closeB.addEventListener('click',close);
    shareB.addEventListener('click',function(){share('Saved to your downloads. Attach it to an email or text.')});
    printB.addEventListener('click',print);
    box.addEventListener('keydown',function(e){
      if(e.key==='Escape'){close();return}
      if(e.key!=='Tab')return;
      var f=[closeB,shareB,printB,pagesEl].filter(function(x){return !x.disabled}),i=f.indexOf(document.activeElement);
      e.preventDefault();f[(i+(e.shiftKey?f.length-1:1))%f.length].focus();
    });
  }
  function note(t){noteEl.textContent=t||'';noteEl.hidden=!t}
  function canShare(){try{return !!(file&&navigator.canShare&&navigator.canShare({files:[file]}))}catch(e){return false}}
  function touch(){return matchMedia('(pointer: coarse)').matches}

  function share(saved){
    if(!file)return;
    // Only the PDF goes out: a link to a teacher guide would skip the passcode.
    if(canShare()){
      navigator.share({files:[file]}).catch(function(e){if(e.name!=='AbortError')save(saved)});
    }else save(saved);
  }
  function save(text){
    var a=document.createElement('a');a.href=fileUrl;a.download=file.name;document.body.appendChild(a);a.click();a.remove();note(text);
  }
  function print(){
    if(!file)return;
    // Phones and tablets print from the share sheet; computers get the print window.
    if(touch()){
      if(canShare())note('Choose Print in the list. You may need to scroll down to see it.');
      share('Saved to your downloads. Open it there to print.');
      return;
    }
    var old=document.getElementById('gv-frame');if(old)old.remove();
    var f=document.createElement('iframe');f.id='gv-frame';f.title='Print';
    f.style.cssText='position:fixed;right:0;bottom:0;width:1px;height:1px;border:0;opacity:0';
    f.onload=function(){try{f.contentWindow.focus();f.contentWindow.print()}catch(e){save('Saved to your downloads. Open it there to print.')}};
    f.src=fileUrl;document.body.appendChild(f);
  }

  function open(link){
    if(!box)build();
    var t=++token, url=link.href, art=link.closest('.study');
    var kind=link.classList.contains('teacher')?'Teacher guide':link.firstChild.textContent.trim();
    var book=art.querySelector('b').textContent, sub=art.querySelector('i').textContent;
    var name=sub.indexOf(book)===0?sub:book;
    opener=link;
    titleEl.textContent=name;var s=document.createElement('span');s.textContent=kind;titleEl.appendChild(s);
    pagesEl.textContent='';pagesEl.scrollTop=0;shareB.disabled=printB.disabled=true;note('Opening…');
    box.hidden=false;document.body.classList.add('gv-open');
    history.pushState({guide:1},'');
    closeB.focus({preventScroll:true});
    Promise.all([pdfjs(),fetch(url).then(function(r){if(!r.ok)throw new Error(r.status);return r.arrayBuffer()})]).then(function(x){
      if(t!==token)return;
      file=new File([x[1]],(name+' '+kind).replace(/:/g,'.').replace(/–/g,'-')+'.pdf',{type:'application/pdf'});
      fileUrl=URL.createObjectURL(file);
      shareB.disabled=printB.disabled=false;
      return x[0].getDocument({data:x[1].slice(0),isEvalSupported:false}).promise.then(function(d){
        if(t!==token){d.destroy();return}
        doc=d;
        return d.getPage(1).then(function(p){if(t===token){note('');layout(d,p.getViewport({scale:1}),t)}});
      });
    }).catch(function(){
      if(t!==token)return;
      note('This guide didn’t load. Check your connection, then close it and try again.');
    });
  }
  function layout(d,v,t){
    // Draw only the pages near the screen, so long guides don't run a phone out of memory.
    watcher=new IntersectionObserver(function(es){es.forEach(function(e){e.isIntersecting?draw(e.target,d,t):clear(e.target)})},{root:pagesEl,rootMargin:'1200px 0px'});
    for(var i=1;i<=d.numPages;i++){
      var el=document.createElement('div');el.className='gv-page';el.dataset.n=i;el.style.aspectRatio=v.width+' / '+v.height;
      el.setAttribute('role','img');el.setAttribute('aria-label','Page '+i+' of '+d.numPages);
      pagesEl.appendChild(el);watcher.observe(el);
    }
  }
  function draw(el,d,t){
    if(el.firstChild)return;
    var c=document.createElement('canvas');el.appendChild(c);
    d.getPage(+el.dataset.n).then(function(p){
      if(t!==token||c.parentNode!==el)return;
      var v=p.getViewport({scale:1}),s=Math.min(el.clientWidth*Math.max(2,Math.min(3,devicePixelRatio||1)),1800)/v.width;
      v=p.getViewport({scale:s});c.width=Math.round(v.width);c.height=Math.round(v.height);
      el._job=p.render({canvasContext:c.getContext('2d'),viewport:v});
      return el._job.promise.then(function(){
        el.dataset.done='1';
        return p.getTextContent().then(function(x){if(t===token)el.setAttribute('aria-label','Page '+el.dataset.n+': '+x.items.map(function(i){return i.str}).join(' '))});
      });
    }).catch(function(e){if(e&&e.name!=='RenderingCancelledException'&&t===token)note('A page didn’t show. Close the guide and open it again.')});
  }
  function clear(el){
    if(el._job){el._job.cancel();el._job=null}
    var c=el.firstChild;if(c){c.width=c.height=0;c.remove()}
    delete el.dataset.done;
  }
  function shut(){
    if(!box||box.hidden)return;
    token++;
    if(watcher){watcher.disconnect();watcher=null}
    Array.prototype.forEach.call(pagesEl.children,clear);pagesEl.textContent='';
    if(doc){doc.destroy();doc=null}
    var u=fileUrl;file=null;fileUrl='';if(u)setTimeout(function(){URL.revokeObjectURL(u)},60000);
    var f=document.getElementById('gv-frame');if(f)f.remove();
    box.hidden=true;document.body.classList.remove('gv-open');
    if(opener)opener.focus({preventScroll:true});
  }
  function close(){shut();if(history.state&&history.state.guide)history.back()}
  window.addEventListener('popstate',shut);

  document.addEventListener('click',function(e){
    var a=e.target.closest('.study a.btn');
    if(!a||e.defaultPrevented||e.button||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
    if(!window.IntersectionObserver||!window.File)return;
    e.preventDefault();open(a);
  });
})();
