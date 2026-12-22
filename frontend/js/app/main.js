// ======================= Inicio =======================
$('#loginArt').insertAdjacentHTML('afterbegin','<div id="loginPic" style="position:absolute;inset:0"></div>');refreshImgs();initImagenes().then(initModulos).then(initPOA);
demoButtons();
// Restaura la sesión si el token guardado sigue vigente (antes: correo en sessionStorage).
ATLAS_AUTH.restaurar().then(u=>{if(u)enter(u);else $('#lEmail').focus()});
