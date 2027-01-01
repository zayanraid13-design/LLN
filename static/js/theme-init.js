try{var __t=localStorage.getItem('lln-theme');if(!__t)__t='dark';document.documentElement.dataset.theme=__t;}catch(e){document.documentElement.dataset.theme='dark';}
try{var __cb=localStorage.getItem('lln-colorblind');if(['default','deuteranopia','tritanopia','monochrome'].indexOf(__cb)<0)__cb=localStorage.getItem('lln-cb')==='on'?'deuteranopia':'default';document.documentElement.dataset.colorblind=__cb;}catch(e){document.documentElement.dataset.colorblind='default';}
try{var __dys=localStorage.getItem('lln-dyscalculia');document.documentElement.dataset.dyscalculia=__dys==='on'?'on':'off';}catch(e){document.documentElement.dataset.dyscalculia='off';}
try{var __dev=((window.matchMedia&&matchMedia('(pointer: coarse)').matches)||window.innerWidth<768)?'mobile':'desktop';document.documentElement.dataset.device=__dev;}catch(e){document.documentElement.dataset.device='desktop';}
try{var __hc=localStorage.getItem('lln-hc');document.documentElement.dataset.hc=__hc==='on'?'on':'off';}catch(e){document.documentElement.dataset.hc='off';}
try{var __rm=localStorage.getItem('lln-rm');document.documentElement.dataset.rm=(__rm==='on'||__rm==='off')?__rm:'auto';}catch(e){document.documentElement.dataset.rm='auto';}
try{var __kbd=localStorage.getItem('lln-kbd');document.documentElement.dataset.kbd=(__kbd==='show'||__kbd==='hide')?__kbd:'auto';}catch(e){document.documentElement.dataset.kbd='auto';}
try{var __dysl=localStorage.getItem('lln-dyslexia');document.documentElement.dataset.dyslexia=__dysl==='on'?'on':'off';}catch(e){document.documentElement.dataset.dyslexia='off';}
try{var __cur=localStorage.getItem('lln-cursor');document.documentElement.dataset.cursor=(__cur==='0'||__cur==='off'||__cur==='false')?'off':'on';}catch(e){document.documentElement.dataset.cursor='on';}
