(function(){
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
})();
