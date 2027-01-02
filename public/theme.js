// Läuft vor dem Stylesheet, damit die Seite nicht erst dunkel aufblitzt.
if (localStorage.getItem('pip-sky') === 'day') document.documentElement.dataset.sky = 'day';
