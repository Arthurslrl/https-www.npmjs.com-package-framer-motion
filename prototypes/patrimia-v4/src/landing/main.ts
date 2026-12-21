/* Page publique : le seul script de la page, tout le reste est du HTML.

   L'application vivait à la racine du site, ses écrans étaient des ancres (/#clients,
   /#client-c16, et plus anciennement /#/clients/c16). Elle est maintenant sous /app/ :
   un ancien lien y est envoyé, avec son ancre. */
const APP = /^#(\/.*|(aujourdhui|clients|patrimoine|conformite|insights)|client-.+)$/;

function forward() {
  if (APP.test(location.hash)) location.replace("./app/" + location.hash);
}
forward();
addEventListener("hashchange", forward);
