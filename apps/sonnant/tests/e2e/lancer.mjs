// Tests de bout en bout dans un vrai navigateur : npm run test:e2e
// Le site est compilé avec une clé de licence de test, servi avec ses vrais en-têtes, et un faux Stripe répond aux achats.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { creerCles } from '../../outils/cles.mjs';
import { AUJOURDHUI, DONNEES, REGLAGES } from './donnees.mjs';
import { fauxStripe, servir } from './serveur.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const PORT = 4180;
const URL_SITE = `http://localhost:${PORT}`;
const SORTIE = process.env.SORTIE ?? 'tests/e2e/sortie';
const SEUL = process.argv[2];
rmSync(SORTIE, { recursive: true, force: true });
mkdirSync(SORTIE, { recursive: true });

const cles = await creerCles();
execFileSync('npx', ['vite', 'build', '--outDir', 'dist-e2e', '--emptyOutDir', '--logLevel', 'error'], { stdio: 'inherit', env: { ...process.env, VITE_LICENCE_CLE_PUBLIQUE: cles.publique } });
Object.assign(process.env, { STRIPE_SECRET_KEY: 'sk_test_faux', STRIPE_PRIX_ANNUEL: 'price_annuel', STRIPE_PRIX_MENSUEL: 'price_mensuel', LICENCE_CLE_PRIVEE: cles.privee, LICENCE_CLE_PUBLIQUE: cles.publique, URL: URL_SITE });
const stripe = fauxStripe(URL_SITE);
const heure = new Date(`${AUJOURDHUI}+01:00`);
stripe.fin = Math.floor(heure.getTime() / 1000) + 365 * 86_400;
const arreter = await servir('dist-e2e', PORT);
const navigateur = await chromium.launch();

/** Le texte tel qu'on le lit : espaces insécables ramenées à des espaces simples. */
const net = (t) => t.replace(/[\u00a0\u202f]/g, ' ');

const UA_IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1';

/** `iphone` : 'safari' pour le site ouvert dans Safari, 'installe' pour l'app lancée depuis l'écran d'accueil. */
async function ouvrir({ donnees = null, ancre = '', largeur = 390, hauteur = 844, date = heure, sobre = false, tactile = false, iphone = null } = {}) {
  if (iphone) tactile = true;
  const contexte = await navigateur.newContext({ viewport: { width: largeur, height: hauteur }, locale: 'fr-FR', timezoneId: 'Europe/Paris', acceptDownloads: true, permissions: ['clipboard-read', 'clipboard-write'], serviceWorkers: 'block', reducedMotion: sobre ? 'reduce' : 'no-preference', hasTouch: tactile, isMobile: tactile, ...(iphone && { userAgent: UA_IPHONE }) });
  const page = await contexte.newPage();
  if (iphone === 'installe') await page.addInitScript(() => Object.defineProperty(navigator, 'standalone', { value: true }));
  page.setDefaultTimeout(6000);
  const soucis = [];
  page.on('pageerror', (e) => soucis.push(e.message));
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/Failed to load resource|registration blocked by Playwright/.test(m.text()) && soucis.push(m.text()));
  await page.clock.setFixedTime(date);
  if (donnees) await page.addInitScript((d) => localStorage.getItem('CapacitorStorage.sonnant.donnees') ?? localStorage.setItem('CapacitorStorage.sonnant.donnees', d), JSON.stringify(donnees));
  await page.goto(`${URL_SITE}/${ancre}`);
  await page.locator('h1').first().waitFor({ state: 'attached' });
  const voir = async (texte, ou = 'main') => {
    const t = net(texte);
    try {
      await page.waitForFunction(([s, sel]) => document.querySelector(sel)?.innerText.replace(/[\u00a0\u202f]/g, ' ').includes(s), [t, ou], { timeout: 4000 });
    } catch {
      assert.fail(`« ${t} » absent de ${ou}. Affiché : ${net(await page.locator(ou).first().innerText().catch(() => 'rien')).slice(0, 900)}`);
    }
  };
  const lire = () => page.evaluate(() => JSON.parse(localStorage.getItem('CapacitorStorage.sonnant.donnees') ?? 'null'));
  const appuyer = (nom, role = 'button') => page.getByRole(role, { name: nom, exact: typeof nom === 'string' }).first().click();
  const telecharger = async (nom) => {
    const [t] = await Promise.all([page.waitForEvent('download'), appuyer(nom)]);
    const chemin = `${SORTIE}/${t.suggestedFilename()}`;
    await t.saveAs(chemin);
    return chemin;
  };
  const passerPro = async () => {
    await page.goto(`${URL_SITE}/?achat=cs_test_ok`);
    await voir('Pro est actif sur cet appareil');
  };
  return { page, contexte, voir, lire, appuyer, telecharger, passerPro, soucis, fermer: () => contexte.close() };
}

const vides = { version: 1, factures: [], reglages: REGLAGES };

const scenarios = {
  async 'calcul puis première facture'() {
    const o = await ouvrir();
    await o.voir('1 562,93 €');
    await o.page.getByLabel('Montant TTC').fill('1200');
    await o.page.getByLabel('À payer avant le').fill('2026-11-30');
    await o.voir('1 251,01 €');
    await o.voir('soit 51,01 € de plus que la facture');
    await o.page.getByRole('radio', { name: 'Un particulier' }).check();
    await o.voir('Les intérêts courront après une mise en demeure');
    await o.page.getByRole('radio', { name: 'Un professionnel' }).check();
    await o.appuyer('Suivre cette facture');
    assert.equal(await o.page.getByLabel('Montant TTC').inputValue(), '1200');
    await o.appuyer('Suivre cette facture');
    await o.voir('Indiquez le nom de votre client.');
    await o.page.waitForFunction(() => document.activeElement.name === 'nom');
    await o.page.getByLabel('Client', { exact: true }).fill('Garage Lemoine');
    await o.page.getByLabel('E-mail').fill('pas une adresse');
    await o.appuyer('Suivre cette facture');
    await o.voir('Vérifiez l’adresse');
    await o.page.getByLabel('E-mail').fill('compta@exemple.fr');
    await o.page.getByLabel('Téléphone').fill('06 12 34 56 78');
    await o.appuyer('Suivre cette facture');
    await o.voir('Doit aujourd’hui');
    const d = await o.lire();
    assert.equal(d.factures.length, 1);
    assert.equal(d.factures[0].montant, 120000);
    await o.page.reload();
    await o.voir('1 251,01 €');
    return o;
  },

  async 'rappel envoyé, étape suivante programmée, retrait'() {
    const o = await ouvrir({ donnees: DONNEES, ancre: '#message-f4-rappel' });
    await o.voir('Rappel amical');
    const sms = await o.page.locator('a[href^="sms:"]').getAttribute('href');
    assert.match(sms, /^sms:\+33698765432/);
    assert.doesNotMatch(net(decodeURIComponent(sms)), / 40,00 €/, 'pas d’indemnité pour un particulier');
    await o.appuyer('Copier');
    await o.appuyer('Oui, c’est envoyé');
    await o.voir('Envoyé le 27 décembre 2026');
    assert.equal((await o.lire()).factures[3].actions.length, 1);
    await o.appuyer('Retirer');
    assert.equal((await o.lire()).factures[3].actions.length, 0);
    await o.appuyer('Annuler');
    assert.equal((await o.lire()).factures[3].actions.length, 1);
    return o;
  },

  async 'e-mail pré-rempli et renoncement aux frais'() {
    const o = await ouvrir({ donnees: DONNEES, ancre: '#message-f1-ferme' });
    const lien = () => o.page.locator('a[href^="mailto:"]').getAttribute('href').then((h) => net(decodeURIComponent(h)));
    assert.match(await lien(), /^mailto:compta@exemple\.fr\?subject=.*F-2026-031/);
    assert.match(await lien(), /2 581,50 €/);
    await o.page.getByRole('switch').click();
    assert.match(await lien(), /2 480,00 €/);
    await o.appuyer(/SMS/);
    assert.match(await o.page.locator('a[href*="wa.me"]').getAttribute('href'), /wa\.me\/33612345678/);
    return o;
  },

  async 'paiement partiel, puis solde, puis réouverture'() {
    const o = await ouvrir({ donnees: DONNEES, ancre: '#facture-f1' });
    await o.voir('2 581,50 €');
    await o.appuyer('Il a payé');
    await o.page.getByLabel('Somme reçue').fill('1000');
    await o.appuyer('Noter le paiement');
    await o.voir('1 581,50 €');
    await o.appuyer('Il a payé');
    await o.page.getByRole('button', { name: /^Tout/ }).click();
    await o.appuyer('Noter le paiement');
    await o.voir('Vous avez reçu');
    await o.voir('2 581,50 €');
    await o.appuyer('Rouvrir la facture');
    await o.voir('Les étapes');
    await o.appuyer('Encaissé', 'link');
    await o.voir('Factures réglées 2');
    return o;
  },

  async 'la facture seule est payée, il reste les frais'() {
    const o = await ouvrir({ donnees: DONNEES, ancre: '#facture-f1' });
    await o.appuyer('Il a payé');
    await o.page.getByRole('button', { name: /^La facture seule/ }).click();
    await o.appuyer('Noter le paiement');
    await o.voir('Il reste 101,50 € de frais de retard');
    await o.appuyer('Classer sans réclamer');
    await o.voir('2 480,00 €');
    await o.appuyer('Annuler');
    await o.voir('Il reste 101,50 €');
    return o;
  },

  async 'promesse de paiement : les relances se taisent puis reprennent'() {
    const o = await ouvrir({ donnees: DONNEES, ancre: '#facture-f2' });
    await o.appuyer('Il promet de payer');
    await o.page.getByLabel('Date promise').fill('2027-01-05');
    await o.appuyer('Mettre en pause');
    await o.voir('Relances en pause jusqu’au 5 janvier 2027', '.annonces');
    const d = await o.lire();
    await o.fermer();
    const apres = await ouvrir({ donnees: d, date: new Date('2027-01-06T10:00:00+01:00') });
    await apres.voir('À faire aujourd’hui 4');
    return apres;
  },

  async 'limite gratuite, achat Stripe, lien d’activation'() {
    const o = await ouvrir({ donnees: DONNEES, ancre: '#ajouter' });
    await o.voir('La version gratuite suit 2 factures à la fois');
    await o.voir('39,00 €');
    await o.appuyer('Passer à Pro');
    await o.voir('Pro est actif sur cet appareil');
    assert.equal(new URL(o.page.url()).search, '');
    const demande = stripe.appels.find((a) => a.chemin === '/checkout/sessions');
    assert.equal(demande.corps['line_items[0][price]'], 'price_annuel');
    assert.equal(demande.autorisation, 'Bearer sk_test_faux');
    await o.appuyer('Copier mon lien d’activation');
    await o.voir('Lien copié', '.annonces');
    const lien = await o.page.evaluate(() => navigator.clipboard.readText());
    await o.page.reload();
    await o.voir('Pro est actif sur cet appareil');
    await o.appuyer('Ajouter', 'link');
    await o.voir('Nouvelle facture');
    const autre = await ouvrir({ ancre: lien.slice(URL_SITE.length + 1) });
    await autre.voir('Pro est actif sur cet appareil');
    assert.equal(new URL(autre.page.url()).hash, '#pro');
    assert.deepEqual(autre.soucis, []);
    await autre.fermer();
    const faux = await ouvrir({ ancre: '#activer=abc.def' });
    await faux.voir('Ce lien d’activation n’est pas valable', '.annonces');
    await faux.fermer();
    await o.appuyer('Réglages', 'link');
    await o.appuyer('Gérer');
    await o.page.waitForURL(/portail=ouvert/);
    return o;
  },

  async 'iPhone : l’app installée s’active avec le lien collé'() {
    const achat = await ouvrir({ iphone: 'safari' });
    await achat.passerPro();
    await achat.voir('collez-le dans l’app installée');
    await achat.appuyer('Copier mon lien d’activation');
    await achat.voir('Lien copié', '.annonces');
    const lien = await achat.page.evaluate(() => navigator.clipboard.readText());
    await achat.fermer();
    const o = await ouvrir({ iphone: 'installe', donnees: DONNEES, ancre: '#pro' });
    await o.appuyer('J’ai déjà un lien d’activation');
    await o.page.getByLabel('Lien d’activation').fill('https://exemple.fr/#activer=abc.def');
    await o.appuyer('Activer Pro');
    await o.voir('n’est pas valable', 'dialog');
    await o.page.getByLabel('Lien d’activation').fill(`  ${lien}\n`);
    await o.appuyer('Activer Pro');
    await o.voir('Pro est actif sur cet appareil');
    assert.equal(await o.page.locator('dialog[open]').count(), 0);
    await o.page.reload();
    await o.voir('Pro est actif sur cet appareil');
    return o;
  },

  async 'iPhone : Safari propose d’installer sans perdre ses factures'() {
    const neuf = await ouvrir({ iphone: 'safari' });
    await neuf.appuyer('Installer Sonnant');
    await neuf.voir('Sur l’écran d’accueil', 'dialog');
    assert.equal(await neuf.page.getByRole('button', { name: 'Exporter mes factures' }).count(), 0);
    await neuf.fermer();
    for (const autre of [{ iphone: 'installe' }, { tactile: true }]) {
      const o = await ouvrir({ ...autre, donnees: DONNEES });
      assert.equal(await o.page.getByRole('button', { name: 'Installer Sonnant' }).count(), 0);
      await o.fermer();
    }
    const o = await ouvrir({ iphone: 'safari', donnees: DONNEES });
    await o.voir('Safari peut effacer vos factures');
    await o.appuyer('Installer Sonnant');
    const sauvegarde = JSON.parse(readFileSync(await o.telecharger('Exporter mes factures'), 'utf8'));
    assert.equal(sauvegarde.factures.length, DONNEES.factures.length);
    await o.voir('Importer une sauvegarde', 'dialog');
    return o;
  },

  async 'le site ne promet pas de notification'() {
    const reglees = { ...DONNEES, factures: DONNEES.factures.map((f) => ({ ...f, soldeeLe: f.soldeeLe ?? AUJOURDHUI.slice(0, 10) })) };
    const o = await ouvrir({ donnees: reglees });
    await o.voir('Toutes vos factures sont réglées');
    assert.doesNotMatch(await o.page.locator('main').innerText(), /préviendra/);
    return o;
  },

  async 'mise en demeure, décompte et dossier en PDF'() {
    const o = await ouvrir({ donnees: DONNEES });
    await o.passerPro();
    await o.page.goto(`${URL_SITE}/#demeure-f1`);
    await o.voir('je vous mets en demeure');
    const lettre = await o.telecharger('Créer la lettre en PDF');
    await o.appuyer(/J’ai envoyé la lettre/);
    await o.page.locator('dialog[open]').getByRole('button').last().waitFor();
    await o.page.keyboard.press('Escape');
    await o.page.goto(`${URL_SITE}/#suites-f3`);
    await o.voir('petites créances');
    const dossier = await o.telecharger('Créer le dossier en PDF');
    await o.page.goto(`${URL_SITE}/#facture-f3`);
    await o.appuyer('Plus d’actions');
    const decompte = await o.telecharger(/Envoyer le décompte/);
    for (const f of [lettre, dossier, decompte]) {
      assert.equal(readFileSync(f).subarray(0, 5).toString(), '%PDF-', f);
      console.log(`      ${f}`);
    }
    return o;
  },

  async 'la voie conseillée suit la situation'() {
    const o = await ouvrir({ donnees: DONNEES, ancre: '#suites-f3' });
    await o.voir('Procédure des petites créances');
    await o.page.getByRole('switch').nth(0).click();
    await o.voir('un mois');
    const commercants = await o.page.locator('.voie h2').innerText();
    await o.page.getByRole('switch').nth(1).click();
    const conteste = await o.page.locator('.voie h2').innerText();
    await o.page.getByRole('switch').nth(2).click();
    const collective = await o.page.locator('.voie h2').innerText();
    assert.equal(new Set(['Procédure des petites créances', commercants, conteste, collective]).size, 4, [commercants, conteste, collective].join(' / '));
    return o;
  },

  async 'sauvegarde, tout effacer, import, fichier abîmé'() {
    const o = await ouvrir({ donnees: DONNEES, ancre: '#reglages' });
    const fichier = await o.telecharger('Exporter une sauvegarde');
    await o.appuyer('Tout effacer');
    await o.appuyer('Effacer mes données');
    await o.voir('Votre client paie en retard');
    assert.equal((await o.lire()).factures.length, 0);
    await o.page.goto(`${URL_SITE}/#reglages`);
    await o.page.locator('input[type=file]').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"version":1,"factures":[{"id":"x"}]}') });
    await o.voir('Rien n’a été changé', '.annonces');
    await o.page.locator('input[type=file]').setInputFiles(fichier);
    await o.voir('7 factures importées', '.annonces');
    assert.deepEqual(await o.lire(), DONNEES);
    return o;
  },

  async 'suppression annulable, modification, retour'() {
    const o = await ouvrir({ donnees: DONNEES });
    await o.page.getByRole('link', { name: /Boulangerie Kerjean/ }).first().click();
    await o.voir('905,55 €');
    await o.appuyer('Plus d’actions');
    await o.appuyer('Supprimer la facture');
    await o.voir('Facture supprimée', '.annonces');
    assert.equal((await o.lire()).factures.length, 6);
    await o.appuyer('Annuler');
    assert.deepEqual(await o.lire(), DONNEES);
    await o.page.goto(`${URL_SITE}/#facture-f2`);
    await o.appuyer('Plus d’actions');
    await o.appuyer('Modifier la facture');
    await o.page.getByLabel('Montant TTC').fill('900,50');
    await o.appuyer('Enregistrer');
    await o.voir('900,50 €');
    await o.appuyer('Retour');
    await o.voir('On vous doit');
    return o;
  },

  async 'données abîmées : rien n’est perdu en silence'() {
    const o = await ouvrir();
    await o.page.evaluate(() => localStorage.setItem('CapacitorStorage.sonnant.donnees', '{"version":1,"factures":[{}]}'));
    await o.page.reload();
    await o.page.locator('h1').first().waitFor();
    assert.equal(await o.page.evaluate(() => localStorage.getItem('CapacitorStorage.sonnant.donnees.abimees')), '{"version":1,"factures":[{}]}');
    return o;
  },

  async 'bascule de semestre : le taux change au 1er janvier'() {
    const o = await ouvrir({ donnees: DONNEES, ancre: '#facture-f1', date: new Date('2027-01-31T10:00:00+01:00') });
    await o.page.getByText('Voir le calcul').click();
    await o.voir('12,40 %');
    await o.voir('12,90 %');
    return o;
  },

  async 'aucun débordement, du petit téléphone au grand écran'() {
    const routes = ['', '#facture-f1', '#facture-f3', '#facture-f6', '#message-f1-ferme', '#demeure-f1', '#suites-f3', '#encaisse', '#reglages', '#ajouter', '#modifier-f1', '#pro', '#legal'];
    const tailles = [[320, 568], [390, 844], [820, 1180], [1180, 820], [1440, 900]];
    const trouves = (
      await Promise.all(
        tailles.map(async ([largeur, hauteur]) => {
          const o = await ouvrir({ donnees: DONNEES, largeur, hauteur, sobre: true });
          const liste = [];
          for (const r of routes) {
            await o.page.goto(`${URL_SITE}/${r}`);
            // Une animation d'arrivée peut agrandir un élément un court instant : seul un débordement qui dure est une faute.
            const debords = await o.page.evaluate(async () => {
              const mesurer = () =>
                [...document.querySelectorAll('#app *')]
                  .filter((e) => !e.closest('svg, .rosace, .caisse-rosace, .lu') && e.getClientRects().length)
                  .filter((e) => {
                    const b = e.getBoundingClientRect();
                    return b.right > innerWidth + 0.5 || b.left < -0.5 || (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline' && [...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim()) && !['INPUT', 'TEXTAREA'].includes(e.tagName) && !/retards-nom/.test(e.className));
                  })
                  .map((e) => `${e.tagName}.${e.className}`)
                  .slice(0, 4);
              let liste;
              for (let essai = 0; essai < 12; essai++) {
                await new Promise((ok) => setTimeout(ok, 250));
                liste = mesurer();
                if (liste.length === 0) break;
              }
              return liste;
            });
            if (debords.length) liste.push(`${largeur}px ${r || 'accueil'} : ${debords.join(', ')}`);
          }
          assert.deepEqual(o.soucis, []);
          await o.fermer();
          return liste;
        }),
      )
    ).flat();
    assert.deepEqual(trouves, []);
    const o = await ouvrir({ donnees: vides, largeur: 320, hauteur: 568 });
    assert.equal(await o.page.evaluate(() => document.documentElement.scrollWidth), 320);
    return o;
  },

  async 'la barre d’état du téléphone reste lisible'() {
    const o = await ouvrir({ donnees: DONNEES });
    await o.page.addStyleTag({ content: ':root { --haut: 40px !important; }' });
    const haut = () => o.page.evaluate(() => ({ annonce: document.querySelector('meta[name=theme-color]').content, bandeau: getComputedStyle(document.querySelector('.haut-ecran')).backgroundColor, hauteur: document.querySelector('.haut-ecran').offsetHeight }));
    const attendre = async (couleur, rgb) => {
      await o.page.waitForFunction((c) => document.querySelector('meta[name=theme-color]').content === c, couleur, { timeout: 3000 });
      assert.deepEqual(await haut(), { annonce: couleur, bandeau: rgb, hauteur: 40 });
    };
    await o.page.evaluate(() => scrollTo(0, 1));
    await attendre('#16215b', 'rgb(22, 33, 91)');
    await o.page.evaluate(() => scrollTo(0, 600));
    await attendre('#f6f7fb', 'rgb(246, 247, 251)');
    await o.page.evaluate(() => { location.hash = '#encaisse'; });
    await attendre('#b4e0c5', 'rgb(180, 224, 197)');
    await o.page.evaluate(() => { location.hash = '#reglages'; });
    await attendre('#f6f7fb', 'rgb(246, 247, 251)');
    return o;
  },

  async 'un champ de date vide dit quoi faire sur téléphone'() {
    const o = await ouvrir({ donnees: vides, tactile: true });
    const invite = o.page.locator('.date-vide');
    assert.equal(await invite.isVisible(), true);
    await o.page.getByLabel('À payer avant le').fill('2026-11-30');
    assert.equal(await invite.count(), 0);
    return o;
  },

  async 'cibles tactiles et noms accessibles'() {
    const o = await ouvrir({ donnees: DONNEES });
    const fautes = [];
    for (const r of ['', '#facture-f1', '#message-f1-ferme', '#demeure-f1', '#suites-f3', '#encaisse', '#reglages', '#pro', '#modifier-f1']) {
      await o.page.goto(`${URL_SITE}/${r}`);
      await o.page.waitForTimeout(320);
      fautes.push(
        ...(await o.page.evaluate((route) =>
          [...document.querySelectorAll('button, a, input:not([type=file]), textarea, summary')]
            .filter((e) => e.getClientRects().length && !e.closest('.lu'))
            .flatMap((e) => {
              const b = e.getBoundingClientRect();
              const nom = (e.getAttribute('aria-label') || e.innerText || e.labels?.[0]?.innerText || '').trim();
              const dansTexte = e.matches('.lien, .reglages-pied a, .pro-liens a');
              const mini = dansTexte ? 24 : 44;
              const pb = [];
              if (!nom) pb.push('sans nom');
              if (!e.matches('input[type=radio], input[type=checkbox]') && (b.height < mini - 0.5 || (!dansTexte && b.width < mini - 0.5))) pb.push(`${Math.round(b.width)}x${Math.round(b.height)}`);
              return pb.map((p) => `${route || 'accueil'} ${e.tagName} « ${nom.slice(0, 30)} » ${p}`);
            }), r)),
      );
      const h1 = await o.page.locator('main h1').count();
      if (h1 !== 1) fautes.push(`${r} : ${h1} titres h1`);
    }
    assert.deepEqual(fautes, []);
    return o;
  },

  async 'hors connexion après une première visite'() {
    const contexte = await navigateur.newContext({ locale: 'fr-FR' });
    const page = await contexte.newPage();
    await page.goto(URL_SITE);
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
    await contexte.setOffline(true);
    await page.reload();
    await page.getByRole('heading', { name: /Votre client paie en retard/ }).waitFor({ timeout: 5000 });
    return { soucis: [], fermer: () => contexte.close() };
  },

  async 'abonnement résilié : Pro se referme, une panne ne coupe rien'() {
    const o = await ouvrir({ donnees: DONNEES });
    await o.passerPro();
    const jeton = await o.page.evaluate(() => localStorage.getItem('CapacitorStorage.sonnant.licence'));
    await o.fermer();
    const dans4jours = new Date(heure.getTime() + 4 * 86_400_000);
    const reprendre = async (preparer) => {
      const p = await ouvrir({ donnees: DONNEES, date: dans4jours });
      await p.page.evaluate((j) => localStorage.setItem('CapacitorStorage.sonnant.licence', j), jeton);
      await preparer(p);
      await p.page.goto(`${URL_SITE}/?r=1#pro`);
      return p;
    };
    const panne = await reprendre((p) => p.page.route('**/api/licence', (r) => r.fulfill({ status: 502, body: '{}' })));
    await panne.page.waitForTimeout(400);
    await panne.voir('Pro est actif sur cet appareil');
    await panne.fermer();
    const resilie = await reprendre((p) => p.page.route('**/api/licence', (r) => r.fulfill({ status: 402, contentType: 'application/json', body: '{"erreur":"Aucun abonnement actif."}' })));
    await resilie.voir('Récupérez une seule indemnité');
    await resilie.page.waitForFunction(() => localStorage.getItem('CapacitorStorage.sonnant.licence') === null);
    await resilie.voir('Récupérez une seule indemnité');
    return resilie;
  },
};

const resultats = await Promise.all(
  Object.entries(scenarios)
    .filter(([nom]) => !SEUL || nom.includes(SEUL))
    .map(async ([nom, jouer]) => {
      try {
        const o = await jouer();
        assert.deepEqual(o.soucis, [], 'erreurs dans la console');
        await o.fermer();
        console.log(`  ok  ${nom}`);
        return true;
      } catch (e) {
        console.error(`ÉCHEC ${nom}\n      ${e.message.slice(0, 1500)}`);
        return false;
      }
    }),
);
await navigateur.close();
await arreter();
const rates = resultats.filter((r) => !r).length;
console.log(`\n${resultats.length - rates} scénarios réussis sur ${resultats.length}`);
process.exit(rates ? 1 : 0);
