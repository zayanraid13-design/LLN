(function(){
  try {
    document.documentElement.classList.add('lln-i18n-pending');
    setTimeout(function(){ document.documentElement.classList.remove('lln-i18n-pending'); }, 2500);
  } catch (e) {}
  try {
    var t = localStorage.getItem('lln-theme');
    if (!t) t = matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
    document.documentElement.dataset.theme = t;
  } catch (e) {
    document.documentElement.dataset.theme = 'dark';
  }
  try {
    var m = localStorage.getItem('lln-colorblind');
    if (['default', 'deuteranopia', 'tritanopia', 'monochrome'].indexOf(m) < 0)
      m = localStorage.getItem('lln-cb') === 'on' ? 'deuteranopia' : 'default';
    document.documentElement.dataset.colorblind = m;
  } catch (e) {
    document.documentElement.dataset.colorblind = 'default';
  }
  try {
    var dys = localStorage.getItem('lln-dyscalculia');
    document.documentElement.dataset.dyscalculia = dys === 'on' ? 'on' : 'off';
  } catch (e) {
    document.documentElement.dataset.dyscalculia = 'off';
  }
  try {
    var dev = ((window.matchMedia && matchMedia('(pointer: coarse)').matches) || window.innerWidth < 768) ? 'mobile' : 'desktop';
    document.documentElement.dataset.device = dev;
  } catch (e) {
    document.documentElement.dataset.device = 'desktop';
  }
  try {
    var hc = localStorage.getItem('lln-hc');
    document.documentElement.dataset.hc = hc === 'on' ? 'on' : 'off';
  } catch (e) {
    document.documentElement.dataset.hc = 'off';
  }
  try {
    var rm = localStorage.getItem('lln-rm');
    document.documentElement.dataset.rm = (rm === 'on' || rm === 'off') ? rm : 'auto';
  } catch (e) {
    document.documentElement.dataset.rm = 'auto';
  }
  try {
    var kbd = localStorage.getItem('lln-kbd');
    document.documentElement.dataset.kbd = (kbd === 'show' || kbd === 'hide') ? kbd : 'auto';
  } catch (e) {
    document.documentElement.dataset.kbd = 'auto';
  }
  try {
    var dysl = localStorage.getItem('lln-dyslexia');
    document.documentElement.dataset.dyslexia = dysl === 'on' ? 'on' : 'off';
  } catch (e) {
    document.documentElement.dataset.dyslexia = 'off';
  }
  try {
    var cur = localStorage.getItem('lln-cursor');
    document.documentElement.dataset.cursor = (cur === '0' || cur === 'off' || cur === 'false') ? 'off' : 'on';
  } catch (e) {
    document.documentElement.dataset.cursor = 'on';
  }
})();
